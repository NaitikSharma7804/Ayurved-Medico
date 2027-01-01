import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { CryptoService } from '../../common/crypto.service';
import { AuditService } from '../../common/audit.service';
import { PharmacyService } from '../pharmacy/pharmacy.service';
import { isOrderTransitionAllowed, MockShippingProvider } from '../../common/providers';
import {
  isControlledTestingMode,
  isPaymentSimulationAllowed,
  isRealFulfilmentAllowed,
  isShippingSimulationAllowed,
} from '../../common/controlled-mode';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly pharmacy: PharmacyService,
  ) {}

  /**
   * Creates an order from the customer's cart.
   * Enforces:
   *  - PHARMACY_STORE_LIVE launch switch (must be ON)
   *  - Prescription requirement (default true, Schedule E(1) mandatory)
   *  - Prescription reuse quantity limits
   *  - Server-side integer paise total calculation
   */
  async createOrder(
    user: AuthenticatedUser,
    input: {
      shippingAddress: string;
      city: string;
      state: string;
      pincode: string;
      paymentMethod: 'RAZORPAY' | 'COD';
      prescriptionId?: string | null;
      uploadedPrescriptionKey?: string | null;
      couponCode?: string | null;
    },
  ) {
    const storeLive = await this.pharmacy.isStoreLive();
    if (!storeLive) {
      throw new ForbiddenException(
        'Pharmacy store launch switch is OFF until pharmacy licences are verified.',
      );
    }

    const controlledMode = isControlledTestingMode();
    if (
      controlledMode &&
      !isPaymentSimulationAllowed() &&
      !isShippingSimulationAllowed()
    ) {
      throw new ForbiddenException(
        'Order creation is blocked while CONTROLLED_TESTING_MODE has both payment and shipping simulation disabled.',
      );
    }
    if (!controlledMode && !isRealFulfilmentAllowed() && !isPaymentSimulationAllowed()) {
      throw new ForbiddenException(
        'Real order fulfilment is disabled until commercial and regulatory approvals are complete.',
      );
    }

    if (input.paymentMethod === 'COD') {
      const codFlag = await this.prisma.siteSetting.findUnique({ where: { key: 'COD_ENABLED' } });
      if (codFlag?.value !== 'true') {
        throw new BadRequestException('Cash on delivery is currently disabled.');
      }
    }

    const patient = await this.prisma.patientProfile.findUnique({ where: { userId: user.id } });
    if (!patient) throw new BadRequestException('Patient profile not found');

    const cart = await this.prisma.cart.findUnique({
      where: { patientId: patient.id },
      include: { items: { include: { product: true } } },
    });
    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Cart is empty');
    }

    const needsRx = cart.items.some(
      (i) => i.product.requiresPrescription || i.product.isScheduleE1,
    );
    if (needsRx && !input.prescriptionId && !input.uploadedPrescriptionKey) {
      throw new BadRequestException(
        'A linked e-prescription or uploaded prescription is required for items in your cart.',
      );
    }

    // Check prescription ownership & remaining quantity limits
    if (input.prescriptionId) {
      const rx = await this.prisma.prescription.findUnique({
        where: { id: input.prescriptionId },
        include: { items: true },
      });
      if (!rx || rx.patientId !== patient.id) {
        throw new ForbiddenException('Prescription not found or does not belong to you.');
      }
      for (const item of cart.items) {
        if (!item.product.requiresPrescription && !item.product.isScheduleE1) continue;
        const rxItem = rx.items.find((ri) => ri.productId === item.productId);
        if (!rxItem) {
          throw new BadRequestException(
            `Product ${item.product.nameEn} is not listed on the linked prescription.`,
          );
        }
        if (rxItem.dispensedQty + item.quantity > rxItem.prescribedQty) {
          throw new BadRequestException(
            `Prescription quantity limit exceeded for ${item.product.nameEn} (remaining: ${rxItem.prescribedQty - rxItem.dispensedQty}).`,
          );
        }
      }
    }

    // Compute totals strictly server-side in integer paise
    let subtotalPaise = 0;
    let taxPaise = 0;
    for (const item of cart.items) {
      const lineSub = item.product.sellingPricePaise * item.quantity;
      const lineTax = Math.round((lineSub * item.product.gstBasisPoints) / 10000);
      subtotalPaise += lineSub;
      taxPaise += lineTax;
    }

    const orderNumber = `PAMCH-ORD-${Date.now()}`;
    const totalPaise = subtotalPaise + taxPaise;

    const order = await this.prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          orderNumber,
          patientId: patient.id,
          prescriptionId: input.prescriptionId ?? null,
          uploadedPrescriptionKey: input.uploadedPrescriptionKey ?? null,
          status: needsRx ? 'PENDING_RX_REVIEW' : 'AWAITING_PAYMENT',
          paymentMethod: input.paymentMethod,
          subtotalPaise,
          taxPaise,
          shippingPaise: 0,
          totalPaise,
          shippingAddress: input.shippingAddress,
          city: input.city,
          state: input.state,
          pincode: input.pincode,
          items: {
            create: cart.items.map((i) => ({
              productId: i.productId,
              productName: i.product.nameEn,
              quantity: i.quantity,
              unitPricePaise: i.product.sellingPricePaise,
              gstBasisPoints: i.product.gstBasisPoints,
              hsnCode: i.product.hsnCode,
              lineTotalPaise: i.product.sellingPricePaise * i.quantity,
            })),
          },
        },
        include: { items: true },
      });
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return created;
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'ORDER_CREATED',
      resourceType: 'Order',
      resourceId: order.id,
      metadata: { orderNumber, totalPaise, needsRx },
    });
    await this.notifySafe(
      user.id,
      `Order ${orderNumber} Received`,
      controlledMode
        ? 'SIMULATED TEST ORDER — no real payment or medicine dispatch will occur.'
        : needsRx
          ? 'Your order is awaiting pharmacist prescription review.'
          : 'Your order has been received. Complete payment to proceed.',
    );
    return {
      ...order,
      simulated: controlledMode,
      controlledTestingMode: controlledMode,
    };
  }

  async listScoped(user: AuthenticatedUser) {
    const orderInclude = {
      items: {
        select: {
          id: true,
          productId: true,
          productName: true,
          quantity: true,
          unitPricePaise: true,
          gstBasisPoints: true,
          hsnCode: true,
          lineTotalPaise: true,
        },
      },
      shipments: {
        select: {
          id: true,
          courierName: true,
          trackingNumber: true,
          status: true,
        },
      },
      refunds: {
        select: {
          id: true,
          amountPaise: true,
          reason: true,
          status: true,
          createdAt: true,
        },
      },
      payments: {
        select: {
          id: true,
          provider: true,
          providerPaymentId: true,
          status: true,
          amountPaise: true,
          createdAt: true,
        },
      },
    };
    if (user.roles.some((r) => ['PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN'].includes(r))) {
      return this.prisma.order.findMany({
        include: orderInclude,
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    }
    const patient = await this.prisma.patientProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    if (!patient) return [];
    return this.prisma.order.findMany({
      where: { patientId: patient.id },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  /**
   * Pharmacist approves or rejects prescription.
   * Rejecting a prepaid order automatically creates a Refund record.
   */
  async verifyOrderRx(
    orderId: string,
    decision: { approved: boolean; note?: string },
    pharmacist: AuthenticatedUser,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true },
    });
    if (!order) throw new NotFoundException('Order not found');

    const result = await this.prisma.$transaction(async (tx) => {
      if (decision.approved) {
        return tx.order.update({
          where: { id: orderId },
          data: {
            status: 'RX_APPROVED',
            rxReviewedByUserId: pharmacist.id,
            rxReviewNote: decision.note ?? null,
          },
        });
      }
      const rejected = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'RX_REJECTED',
          rxReviewedByUserId: pharmacist.id,
          rxReviewNote: decision.note ?? 'Prescription could not be verified',
        },
      });
      const captured = order.payments.find((p) => p.status === 'CAPTURED');
      if (captured) {
        await tx.refund.create({
          data: {
            orderId: order.id,
            amountPaise: captured.amountPaise,
            reason: 'Automatic refund: prescription rejected by pharmacist',
            status: 'INITIATED',
          },
        });
      }
      return rejected;
    });

    await this.audit.log({
      actorUserId: pharmacist.id,
      actorRoles: pharmacist.roles,
      action: decision.approved ? 'ORDER_RX_APPROVED' : 'ORDER_RX_REJECTED_AUTO_REFUND',
      resourceType: 'Order',
      resourceId: orderId,
    });
    await this.notifyPatientOfOrder(
      order.patientId,
      decision.approved ? `Prescription Approved — ${order.orderNumber}` : `Prescription Rejected — ${order.orderNumber}`,
      decision.approved
        ? 'Our pharmacist has approved your prescription. Packing will begin shortly.'
        : decision.note || 'Your prescription could not be verified. Prepaid refunds are initiated automatically.',
    );
    return result;
  }

  /**
   * First-Expiry-First-Out (FEFO) batch allocation inside a DB transaction.
   * Skips recalled and expired batches, records immutable InventoryMovement ledger.
   */
  async allocateFefoBatches(orderId: string, actor: AuthenticatedUser) {
    const allocated = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (!['PAID', 'RX_APPROVED'].includes(order.status)) {
        throw new BadRequestException('Order must be PAID or RX_APPROVED before batch allocation');
      }

      for (const item of order.items) {
        const batch = await tx.batch.findFirst({
          where: {
            productId: item.productId,
            isRecalled: false,
            expiryDate: { gt: new Date() },
            availableQty: { gte: item.quantity },
          },
          orderBy: { expiryDate: 'asc' },
        });
        if (!batch) {
          throw new BadRequestException(
            `Insufficient unexpired, non-recalled batch stock for ${item.productName}`,
          );
        }
        const dec = await tx.batch.updateMany({
          where: {
            id: batch.id,
            isRecalled: false,
            expiryDate: { gt: new Date() },
            availableQty: { gte: item.quantity },
          },
          data: { availableQty: { decrement: item.quantity } },
        });
        if (dec.count === 0) {
          throw new BadRequestException(
            `Concurrent stock conflict for ${item.productName}. Please retry batch allocation.`,
          );
        }
        await tx.orderItem.update({
          where: { id: item.id },
          data: { batchId: batch.id },
        });
        await tx.inventoryMovement.create({
          data: {
            batchId: batch.id,
            type: 'ALLOCATED_FEFO',
            quantity: -item.quantity,
            referenceId: order.id,
            reason: `Allocated to order ${order.orderNumber}`,
            actorUserId: actor.id,
          },
        });

        // Update prescription dispensed quantity to prevent reuse
        if (order.prescriptionId) {
          await tx.prescriptionItem.updateMany({
            where: { prescriptionId: order.prescriptionId, productId: item.productId },
            data: { dispensedQty: { increment: item.quantity } },
          });
        }
      }

      return tx.order.update({
        where: { id: orderId },
        data: { status: 'BATCH_ALLOCATED', invoiceNumber: `INV-${order.orderNumber}` },
        include: { items: true },
      });
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'ORDER_FEFO_ALLOCATED',
      resourceType: 'Order',
      resourceId: orderId,
    });
    return allocated;
  }

  async updateOrderStatus(
    orderId: string,
    input: {
      status:
        | 'PENDING_RX_REVIEW'
        | 'RX_APPROVED'
        | 'RX_REJECTED'
        | 'AWAITING_PAYMENT'
        | 'PAID'
        | 'BATCH_ALLOCATED'
        | 'PACKED'
        | 'SHIPPED'
        | 'DELIVERED'
        | 'CANCELLED'
        | 'REFUNDED';
      courierName?: string;
      trackingNumber?: string;
    },
    actor: AuthenticatedUser,
  ) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');
    if (!isOrderTransitionAllowed(order.status, input.status)) {
      throw new BadRequestException(
        `Invalid order status transition: ${order.status} → ${input.status}`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: input.status },
      });
      if (input.status === 'SHIPPED' && (input.trackingNumber || input.courierName)) {
        const simOnly = isShippingSimulationAllowed() || isControlledTestingMode();
        if (!simOnly && !isRealFulfilmentAllowed()) {
          throw new ForbiddenException(
            'Real shipping is disabled until courier onboarding and regulatory approval are complete.',
          );
        }
        const rawTracking = input.trackingNumber?.trim();
        const trackingNumber = simOnly
          ? rawTracking?.startsWith('MOCK-')
            ? rawTracking
            : `MOCK-${(rawTracking || this.crypto.randomToken(4)).toUpperCase()}`
          : rawTracking || `SHP-${Date.now()}-${this.crypto.randomToken(3).toUpperCase()}`;
        const courierName = simOnly
          ? `${(input.courierName?.trim() || 'Mock Courier').replace(/\s*\(SIMULATED\)$/i, '')} (SIMULATED)`
          : input.courierName?.trim() || 'PAMCH Courier';
        await tx.shipment.upsert({
          where: { trackingNumber },
          update: {
            courierName,
            status: 'IN_TRANSIT',
          },
          create: {
            orderId,
            courierName,
            trackingNumber,
            status: 'IN_TRANSIT',
          },
        });
      }
      return nextOrder;
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'ORDER_STATUS_UPDATED',
      resourceType: 'Order',
      resourceId: orderId,
      metadata: {
        status: input.status,
        courierName: input.courierName || null,
        trackingNumber: input.trackingNumber || null,
        simulated: isControlledTestingMode() || isShippingSimulationAllowed(),
      },
    });
    if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(input.status)) {
      await this.notifyPatientOfOrder(
        order.patientId,
        `Order ${order.orderNumber} — ${input.status}`,
        input.status === 'SHIPPED'
          ? 'Your order has been marked dispatched (simulated in testing mode).'
          : input.status === 'DELIVERED'
            ? 'Your order has been marked delivered.'
            : 'Your order status has been updated to cancelled.',
      );
    }
    return updated;
  }

  async cancelOrder(orderId: string, reason: string, actor: AuthenticatedUser) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { patient: { select: { userId: true } }, items: true, payments: true },
    });
    if (!order) throw new NotFoundException('Order not found');

    const isStaff = actor.roles.some((r) =>
      ['PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN'].includes(r),
    );
    if (!isStaff && order.patient.userId !== actor.id) {
      throw new ForbiddenException('You can only cancel your own order.');
    }
    if (!isOrderTransitionAllowed(order.status, 'CANCELLED')) {
      throw new BadRequestException(
        `Order in status ${order.status} cannot be cancelled.`,
      );
    }

    const cancelled = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: orderId },
        data: { status: 'CANCELLED' },
      });

      for (const item of order.items) {
        if (!item.batchId) continue;
        await tx.batch.update({
          where: { id: item.batchId },
          data: { availableQty: { increment: item.quantity } },
        });
        await tx.inventoryMovement.create({
          data: {
            batchId: item.batchId,
            type: 'RETURNED',
            quantity: item.quantity,
            referenceId: order.id,
            reason: `Restored on cancel of ${order.orderNumber}: ${reason}`,
            actorUserId: actor.id,
          },
        });
        if (order.prescriptionId) {
          await tx.prescriptionItem.updateMany({
            where: {
              prescriptionId: order.prescriptionId,
              productId: item.productId,
              dispensedQty: { gte: item.quantity },
            },
            data: { dispensedQty: { decrement: item.quantity } },
          });
        }
      }

      const captured = order.payments.find((p) => p.status === 'CAPTURED');
      if (captured) {
        await tx.refund.create({
          data: {
            orderId: order.id,
            amountPaise: captured.amountPaise,
            reason: `Cancellation refund: ${reason}`,
            status: 'INITIATED',
          },
        });
      }
      return updated;
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'ORDER_CANCELLED',
      resourceType: 'Order',
      resourceId: orderId,
      metadata: { reason },
    });
    return cancelled;
  }

  async createShipment(orderId: string, courierName: string, actor: AuthenticatedUser) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { shipments: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    if (!order) throw new NotFoundException('Order not found');

    const simAllowed = isShippingSimulationAllowed();
    const realAllowed = isRealFulfilmentAllowed();
    if (!simAllowed) {
      if (!realAllowed) {
        throw new ForbiddenException(
          'Live shipping provider is not configured and simulated shipping is disabled.',
        );
      }
      if (!actor.roles.some((r) => ['STORE_MANAGER', 'SUPER_ADMIN'].includes(r))) {
        throw new ForbiddenException(
          'PHARMACIST role may only create simulated shipments; real courier booking requires STORE_MANAGER or SUPER_ADMIN.',
        );
      }
      throw new ForbiddenException(
        'Real courier booking adapter is not yet enabled. Use controlled testing mode for simulated dispatch.',
      );
    }

    // Idempotency: return existing simulated shipment instead of duplicating rows
    const existingShipment = order.shipments?.[0];
    if (existingShipment) {
      return {
        ...existingShipment,
        idempotent: true,
        simulated: existingShipment.trackingNumber.startsWith('MOCK-'),
        labelNote: existingShipment.trackingNumber.startsWith('MOCK-')
          ? 'SIMULATED SHIPMENT — NOT FOR REAL DISPATCH'
          : 'EXISTING SHIPMENT RECORD',
      };
    }

    if (!['PAID', 'RX_APPROVED', 'BATCH_ALLOCATED', 'PACKED'].includes(order.status)) {
      throw new BadRequestException(
        `Order in status ${order.status} is not ready for shipment creation.`,
      );
    }

    const mockResult = await new MockShippingProvider().createShipment({
      orderNumber: order.orderNumber,
      pincode: order.pincode,
      courierName,
    });
    const shipment = await this.prisma.$transaction([
      this.prisma.shipment.create({
        data: {
          orderId,
          courierName: mockResult.courierName,
          trackingNumber: mockResult.trackingNumber,
          status: 'LABEL_CREATED',
        },
      }),
      this.prisma.order.update({ where: { id: orderId }, data: { status: 'SHIPPED' } }),
    ]);
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'ORDER_SHIPPED_MOCK',
      resourceType: 'Order',
      resourceId: orderId,
      metadata: { trackingNumber: mockResult.trackingNumber, simulated: true },
    });
    await this.notifyPatientOfOrder(
      order.patientId,
      `Order Dispatched (SIMULATED) — ${order.orderNumber}`,
      `Simulated tracking: ${mockResult.trackingNumber}. No real courier pickup occurs in testing mode.`,
    );
    return {
      ...shipment[0],
      idempotent: false,
      simulated: mockResult.simulated,
      labelNote: mockResult.labelNote,
    };
  }

  /**
   * Idempotent Razorpay webhook handler verified with HMAC-SHA256.
   */
  async handleRazorpayWebhook(
    rawBody: string,
    signature: string,
    eventId: string,
    payload: { orderId: string; paymentId: string; amountPaise: number; event: string },
  ) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'rzp_webhook_secret_placeholder';
    if (!isControlledTestingMode() && secret === 'rzp_webhook_secret_placeholder') {
      throw new BadRequestException('Razorpay webhook secret is not configured.');
    }
    if (!signature || !this.crypto.verifyHmacSha256(rawBody, signature, secret)) {
      throw new BadRequestException('Invalid webhook signature');
    }

    const existing = await this.prisma.payment.findUnique({ where: { webhookEventId: eventId } });
    if (existing) {
      return { idempotent: true, processed: false, message: 'Duplicate webhook safely ignored' };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          orderId: payload.orderId,
          provider: 'RAZORPAY',
          providerPaymentId: payload.paymentId,
          webhookEventId: eventId,
          amountPaise: payload.amountPaise,
          status: payload.event === 'payment.captured' ? 'CAPTURED' : 'FAILED',
        },
      });
      if (payload.event === 'payment.captured') {
        await tx.order.update({
          where: { id: payload.orderId },
          data: { status: 'PAID' },
        });
      }
    });

    return { idempotent: false, processed: true };
  }

  /**
   * Creates a Razorpay Test/Live order server-side in integer paise.
   * Calls Razorpay REST API when real rzp_test_/rzp_live_ keys are configured;
   * uses an explicit non-production test simulator when keys are still placeholders.
   */
  async createRazorpayOrder(orderId: string, user: AuthenticatedUser) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { patient: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.patient.userId !== user.id) {
      throw new ForbiddenException('You can only pay for your own order');
    }

    const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || 'rzp_test_secret_placeholder';
    const isPlaceholder =
      !keyId || keyId === 'rzp_test_placeholder' || keySecret === 'rzp_test_secret_placeholder';
    const forceSimulator = isControlledTestingMode() || !isRealFulfilmentAllowed();

    let providerOrderId: string;
    let mode: 'razorpay_checkout' | 'sandbox_simulator' = 'razorpay_checkout';

    if (isPlaceholder || forceSimulator) {
      if (!isPaymentSimulationAllowed()) {
        throw new BadRequestException(
          'Payment provider is not configured and simulated payments are disabled.',
        );
      }
      mode = 'sandbox_simulator';
      providerOrderId = `order_test_${this.crypto.randomToken(10)}`;
    } else {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: order.totalPaise,
          currency: 'INR',
          receipt: order.orderNumber,
          notes: { internalOrderId: order.id },
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new BadRequestException(`Razorpay order creation failed: ${text.slice(0, 200)}`);
      }
      const data = (await res.json()) as { id: string };
      providerOrderId = data.id;
    }

    await this.prisma.payment.create({
      data: {
        orderId: order.id,
        provider: 'RAZORPAY',
        providerOrderId,
        amountPaise: order.totalPaise,
        status: 'PENDING',
        rawMetaJson: { mode },
      },
    });

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'RAZORPAY_ORDER_CREATED',
      resourceType: 'Order',
      resourceId: order.id,
      metadata: { mode, amountPaise: order.totalPaise },
    });

    return {
      mode,
      keyId: isPlaceholder ? 'rzp_test_placeholder' : keyId,
      razorpayOrderId: providerOrderId,
      amountPaise: order.totalPaise,
      currency: 'INR',
      orderNumber: order.orderNumber,
      customerName: user.fullName,
      customerPhone: user.phone ?? undefined,
      customerEmail: user.email ?? undefined,
    };
  }

  /**
   * Verifies Razorpay Checkout signature server-side (HMAC-SHA256) and marks order PAID.
   */
  async verifyRazorpayPayment(
    orderId: string,
    user: AuthenticatedUser,
    input: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature?: string;
    },
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { patient: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.patient.userId !== user.id) {
      throw new ForbiddenException('You can only verify payment for your own order');
    }

    const payment = await this.prisma.payment.findUnique({
      where: { providerOrderId: input.razorpayOrderId },
    });
    if (!payment || payment.orderId !== order.id) {
      throw new BadRequestException('Payment order record not found');
    }

    const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || 'rzp_test_secret_placeholder';
    const isPlaceholder =
      !keyId || keyId === 'rzp_test_placeholder' || keySecret === 'rzp_test_secret_placeholder';
    const forceSimulator = isControlledTestingMode() || !isRealFulfilmentAllowed();

    if (isPlaceholder || forceSimulator) {
      if (!isPaymentSimulationAllowed()) {
        throw new BadRequestException('Simulated payment verification is disabled.');
      }
    } else {
      const expectedBody = `${input.razorpayOrderId}|${input.razorpayPaymentId}`;
      if (
        !input.razorpaySignature ||
        !this.crypto.verifyHmacSha256(expectedBody, input.razorpaySignature, keySecret)
      ) {
        await this.prisma.payment.update({
          where: { id: payment.id },
          data: { status: 'FAILED' },
        });
        throw new BadRequestException('Razorpay payment signature verification failed');
      }
    }

    await this.prisma.$transaction([
      this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          providerPaymentId: input.razorpayPaymentId,
          status: 'CAPTURED',
        },
      }),
      this.prisma.order.update({
        where: { id: order.id },
        data: { status: 'PAID' },
      }),
    ]);

    await this.audit.log({
      actorUserId: user.id,
      actorRoles: user.roles,
      action: 'RAZORPAY_PAYMENT_VERIFIED',
      resourceType: 'Order',
      resourceId: order.id,
      metadata: { providerPaymentId: input.razorpayPaymentId },
    });

    return {
      verified: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      paymentId: input.razorpayPaymentId,
      amountPaise: order.totalPaise,
      status: 'PAID',
    };
  }

  private async notifySafe(userId: string, title: string, body: string) {
    try {
      await this.prisma.notification?.create?.({
        data: { userId, channel: 'IN_APP', title: title.slice(0, 120), body: body.slice(0, 400) },
      });
    } catch {
      // Secondary notification failure must never abort core transaction.
    }
  }

  private async notifyPatientOfOrder(patientId: string, title: string, body: string) {
    try {
      const p = await this.prisma.patientProfile?.findUnique?.({
        where: { id: patientId },
        select: { userId: true },
      });
      if (p?.userId) await this.notifySafe(p.userId, title, body);
    } catch {
      // Ignore secondary errors.
    }
  }
}
