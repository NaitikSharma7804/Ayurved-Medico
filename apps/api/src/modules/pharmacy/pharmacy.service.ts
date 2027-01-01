import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { findProhibitedCureClaims } from '@pamch/schemas';
import type { AdverseSeverity } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { ResponseCacheService } from '../../common/cache.service';
import { getControlledModeFlags } from '../../common/controlled-mode';

const PHARMACY_CACHE_PREFIX = 'pharmacy:';

@Injectable()
export class PharmacyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: ResponseCacheService,
  ) {}

  invalidateCache() {
    this.cache.delByPrefix(PHARMACY_CACHE_PREFIX);
  }

  async isStoreLive(): Promise<boolean> {
    const cacheKey = `${PHARMACY_CACHE_PREFIX}store-live`;
    const cached = this.cache.get<boolean>(cacheKey);
    if (cached !== undefined) return cached;
    const setting = await this.prisma.siteSetting.findUnique({
      where: { key: 'PHARMACY_STORE_LIVE' },
      select: { value: true },
    });
    const live = setting?.value === 'true';
    this.cache.set(cacheKey, live, 30);
    return live;
  }

  async getStoreStatus() {
    const cacheKey = `${PHARMACY_CACHE_PREFIX}status`;
    const cached = this.cache.get<{
      pharmacyStoreLive: boolean;
      codEnabled: boolean;
      controlledTestingMode: boolean;
      notice: string | null;
    }>(cacheKey);
    if (cached) return cached;

    const [live, cod] = await Promise.all([
      this.isStoreLive(),
      this.prisma.siteSetting.findUnique({
        where: { key: 'COD_ENABLED' },
        select: { value: true },
      }),
    ]);
    const flags = getControlledModeFlags();
    const controlledTestingMode =
      flags.controlledTestingMode ||
      !flags.realFulfilment ||
      !process.env.RAZORPAY_KEY_ID ||
      process.env.RAZORPAY_KEY_ID === 'rzp_test_placeholder';

    const result = {
      pharmacyStoreLive: live,
      codEnabled: cod?.value === 'true',
      controlledTestingMode,
      controls: flags,
      notice: !live
        ? 'Online pharmacy ordering is OFF until pharmacy & manufacturing licences are entered and verified.'
        : controlledTestingMode
          ? 'CONTROLLED TESTING MODE — Orders, payments, and shipments are simulated only. No real money or dispatch occurs.'
          : null,
    };
    this.cache.set(cacheKey, result, 30);
    return result;
  }

  async listCatalogue() {
    const cacheKey = `${PHARMACY_CACHE_PREFIX}catalogue`;
    const cached = this.cache.get<{ storeLive: boolean; products: unknown[] }>(cacheKey);
    if (cached) return cached;

    const [live, products] = await Promise.all([
      this.isStoreLive(),
      this.prisma.product.findMany({
        where: {
          isPublished: true,
          copyApprovedByPharmacist: true,
          deletedAt: null,
        },
        include: {
          category: { select: { slug: true, nameEn: true, nameHi: true } },
          batches: {
            where: { isRecalled: false, expiryDate: { gt: new Date() }, availableQty: { gt: 0 } },
            select: { batchNumber: true, expiryDate: true, availableQty: true },
            orderBy: { expiryDate: 'asc' },
            take: 1,
          },
        },
        orderBy: { nameEn: 'asc' },
      }),
    ]);
    const result = { storeLive: live, products };
    this.cache.set(cacheKey, result, 30);
    return result;
  }

  async getProductBySlug(slug: string) {
    const cacheKey = `${PHARMACY_CACHE_PREFIX}slug:${slug}`;
    const cached = this.cache.get<unknown>(cacheKey);
    if (cached) return cached;

    const product = await this.prisma.product.findFirst({
      where: { slug, deletedAt: null },
      include: {
        category: true,
        batches: {
          where: { isRecalled: false, expiryDate: { gt: new Date() }, availableQty: { gt: 0 } },
          select: { batchNumber: true, expiryDate: true, availableQty: true },
          orderBy: { expiryDate: 'asc' },
        },
      },
    });
    if (!product || !product.isPublished || !product.copyApprovedByPharmacist) {
      throw new NotFoundException('Product not found or awaiting pharmacist approval');
    }
    this.cache.set(cacheKey, product, 30);
    return product;
  }

  async createProduct(
    input: {
      categoryId: string;
      sku: string;
      slug: string;
      nameEn: string;
      nameHi?: string;
      ingredients: string;
      form: string;
      packSize: string;
      manufacturer: string;
      manufacturingLicenceNo: string;
      mrpPaise: number;
      sellingPricePaise: number;
      hsnCode?: string;
      gstBasisPoints?: number;
      directions: string;
      cautions?: string;
      contraindications?: string;
      isScheduleE1: boolean;
      requiresPrescription?: boolean;
    },
    actor: AuthenticatedUser,
  ) {
    const prohibited = findProhibitedCureClaims(
      `${input.nameEn} ${input.directions} ${input.cautions || ''}`,
    );
    if (prohibited.length > 0) {
      throw new BadRequestException(
        `Prohibited cure/guarantee claim detected (Drugs & Magic Remedies Act): ${prohibited.join(', ')}`,
      );
    }

    // Safety invariant: requiresPrescription ALWAYS defaults true; Schedule E(1) can NEVER be false
    const requiresPrescription = input.isScheduleE1
      ? true
      : (input.requiresPrescription ?? true);

    const product = await this.prisma.product.create({
      data: {
        categoryId: input.categoryId,
        sku: input.sku,
        slug: input.slug,
        nameEn: input.nameEn,
        nameHi: input.nameHi,
        ingredients: input.ingredients,
        form: input.form,
        packSize: input.packSize,
        manufacturer: input.manufacturer,
        manufacturingLicenceNo: input.manufacturingLicenceNo,
        mrpPaise: input.mrpPaise,
        sellingPricePaise: input.sellingPricePaise,
        hsnCode: input.hsnCode,
        gstBasisPoints: input.gstBasisPoints ?? 0,
        directions: input.directions,
        cautions: input.cautions,
        contraindications: input.contraindications,
        isScheduleE1: input.isScheduleE1,
        requiresPrescription,
        copyApprovedByPharmacist: false,
        isPublished: false,
      },
    });
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'PRODUCT_CREATED',
      resourceType: 'Product',
      resourceId: product.id,
    });
    this.invalidateCache();
    return product;
  }

  /**
   * Pharmacist approves copy & optionally toggles requiresPrescription (BLOCKED for Schedule E(1)).
   */
  async pharmacistApproveProduct(
    productId: string,
    input: { copyApproved: boolean; requiresPrescription?: boolean; publish?: boolean },
    actor: AuthenticatedUser,
  ) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Product not found');

    if (product.isScheduleE1 && input.requiresPrescription === false) {
      throw new ForbiddenException(
        'Schedule E(1) products can never have requiresPrescription switched off.',
      );
    }

    const updated = await this.prisma.product.update({
      where: { id: productId },
      data: {
        copyApprovedByPharmacist: input.copyApproved,
        requiresPrescription: product.isScheduleE1
          ? true
          : (input.requiresPrescription ?? product.requiresPrescription),
        isPublished: input.copyApproved ? (input.publish ?? product.isPublished) : false,
        approvedByUserId: input.copyApproved ? actor.id : null,
        approvedAt: input.copyApproved ? new Date() : null,
      },
    });
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'PRODUCT_PHARMACIST_REVIEWED',
      resourceType: 'Product',
      resourceId: productId,
      metadata: {
        copyApproved: updated.copyApprovedByPharmacist,
        requiresPrescription: updated.requiresPrescription,
      },
    });
    this.invalidateCache();
    return updated;
  }

  async addBatch(
    productId: string,
    input: { batchNumber: string; expiryDate: string; receivedQty: number; lowStockLimit?: number },
    actor: AuthenticatedUser,
  ) {
    const batch = await this.prisma.$transaction(async (tx) => {
      const created = await tx.batch.create({
        data: {
          productId,
          batchNumber: input.batchNumber,
          expiryDate: new Date(input.expiryDate),
          receivedQty: input.receivedQty,
          availableQty: input.receivedQty,
          lowStockLimit: input.lowStockLimit ?? 10,
        },
      });
      await tx.inventoryMovement.create({
        data: {
          batchId: created.id,
          type: 'RECEIVED',
          quantity: input.receivedQty,
          reason: 'Initial batch intake',
          actorUserId: actor.id,
        },
      });
      return created;
    });
    this.invalidateCache();
    return batch;
  }

  async recallBatch(batchId: string, reason: string, actor: AuthenticatedUser) {
    const batch = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.batch.update({
        where: { id: batchId },
        data: { isRecalled: true, recallReason: reason },
      });
      await tx.inventoryMovement.create({
        data: {
          batchId,
          type: 'RECALLED',
          quantity: -updated.availableQty,
          reason,
          actorUserId: actor.id,
        },
      });
      return updated;
    });
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'BATCH_RECALLED',
      resourceType: 'Batch',
      resourceId: batchId,
      metadata: { reason },
    });
    this.invalidateCache();
    return batch;
  }

  async getAlerts() {
    const now = new Date();
    const soon = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
    const [expiringSoon, lowStock] = await Promise.all([
      this.prisma.batch.findMany({
        where: { isRecalled: false, availableQty: { gt: 0 }, expiryDate: { lte: soon, gt: now } },
        include: { product: { select: { nameEn: true, sku: true } } },
        orderBy: { expiryDate: 'asc' },
      }),
      this.prisma.batch.findMany({
        where: { isRecalled: false, availableQty: { lte: 10 } },
        include: { product: { select: { nameEn: true, sku: true } } },
      }),
    ]);
    return { expiringSoon, lowStock };
  }

  async getCart(userId: string) {
    const patient = await this.prisma.patientProfile.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    return this.prisma.cart.upsert({
      where: { patientId: patient.id },
      update: {},
      create: { patientId: patient.id },
      include: { items: { include: { product: true } } },
    });
  }

  async upsertCartItem(userId: string, productId: string, quantity: number) {
    const cart = await this.getCart(userId);
    if (quantity <= 0) {
      await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, productId } });
      return this.getCart(userId);
    }
    await this.prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      update: { quantity },
      create: { cartId: cart.id, productId, quantity },
    });
    return this.getCart(userId);
  }

  checkPincode(pincode: string) {
    return this.prisma.pincodeServiceability.findUnique({ where: { pincode } });
  }

  submitAdverseEvent(input: {
    productId?: string | null;
    productName: string;
    batchNo?: string;
    reactionSummary: string;
    severity: AdverseSeverity;
    reporterContact?: string;
  }) {
    return this.prisma.adverseEvent.create({
      data: {
        productId: input.productId ?? null,
        productName: input.productName,
        batchNo: input.batchNo ?? null,
        reactionSummary: input.reactionSummary,
        severity: input.severity,
        reporterContact: input.reporterContact ?? null,
      },
      select: { id: true, status: true, severity: true, createdAt: true },
    });
  }

  listAdverseEvents() {
    return this.prisma.adverseEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  }

  async getPharmacistDashboardStats() {
    const now = new Date();
    const soon = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    const startOfToday = new Date(now);
    startOfToday.setUTCHours(0, 0, 0, 0);

    const [
      products,
      expiringBatches,
      pendingRxOrders,
      awaitingPacking,
      dispatchedToday,
      deliveredOrders,
    ] = await Promise.all([
      this.prisma.product.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          isPublished: true,
          batches: {
            where: { isRecalled: false, expiryDate: { gt: now } },
            select: { availableQty: true, lowStockLimit: true },
          },
        },
      }),
      this.prisma.batch.count({
        where: { isRecalled: false, availableQty: { gt: 0 }, expiryDate: { gt: now, lte: soon } },
      }),
      this.prisma.order.count({ where: { status: 'PENDING_RX_REVIEW' } }),
      this.prisma.order.count({ where: { status: { in: ['RX_APPROVED', 'PAID', 'BATCH_ALLOCATED'] } } }),
      this.prisma.order.count({ where: { status: 'SHIPPED', updatedAt: { gte: startOfToday } } }),
      this.prisma.order.count({ where: { status: 'DELIVERED' } }),
    ]);

    let availableProducts = 0;
    let outOfStock = 0;
    let lowStock = 0;
    for (const p of products) {
      const totalAvail = p.batches.reduce((s, b) => s + b.availableQty, 0);
      const minLimit = p.batches.reduce((m, b) => Math.max(m, b.lowStockLimit), 10);
      if (totalAvail <= 0) outOfStock++;
      else {
        availableProducts++;
        if (totalAvail <= minLimit) lowStock++;
      }
    }

    return {
      totalMedicines: products.length,
      availableProducts,
      outOfStock,
      lowStock,
      expiringBatches,
      pendingRxOrders,
      awaitingPacking,
      dispatchedToday,
      deliveredOrders,
    };
  }

  async listInventory() {
    const [categories, products, recentMovements] = await Promise.all([
      this.prisma.category.findMany({ orderBy: { nameEn: 'asc' } }),
      this.prisma.product.findMany({
        where: { deletedAt: null },
        include: {
          category: { select: { id: true, slug: true, nameEn: true, nameHi: true } },
          batches: { orderBy: { expiryDate: 'asc' } },
        },
        orderBy: { nameEn: 'asc' },
      }),
      this.prisma.inventoryMovement.findMany({
        include: {
          batch: {
            select: {
              batchNumber: true,
              product: { select: { nameEn: true, sku: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);
    return { categories, products, recentMovements };
  }

  async adjustBatchStock(
    batchId: string,
    input: { deltaQty: number; reason: string },
    actor: AuthenticatedUser,
  ) {
    if (!Number.isInteger(input.deltaQty) || input.deltaQty === 0) {
      throw new BadRequestException('Adjustment quantity must be a non-zero integer.');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const batch = await tx.batch.findUnique({ where: { id: batchId } });
      if (!batch) throw new NotFoundException('Batch not found');
      if (batch.isRecalled && input.deltaQty > 0) {
        throw new BadRequestException('Cannot add stock to a recalled batch.');
      }
      if (input.deltaQty < 0) {
        const dec = await tx.batch.updateMany({
          where: { id: batchId, availableQty: { gte: Math.abs(input.deltaQty) } },
          data: { availableQty: { decrement: Math.abs(input.deltaQty) } },
        });
        if (!dec.count) {
          throw new BadRequestException('Insufficient available stock — negative inventory blocked.');
        }
      } else {
        await tx.batch.update({
          where: { id: batchId },
          data: { availableQty: { increment: input.deltaQty } },
        });
      }
      await tx.inventoryMovement.create({
        data: {
          batchId,
          type: 'ADJUSTMENT',
          quantity: input.deltaQty,
          reason: input.reason.trim().slice(0, 300) || 'Manual stock adjustment',
          actorUserId: actor.id,
        },
      });
      return tx.batch.findUniqueOrThrow({ where: { id: batchId } });
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'BATCH_STOCK_ADJUSTED',
      resourceType: 'Batch',
      resourceId: batchId,
      metadata: { deltaQty: input.deltaQty, reason: input.reason },
    });
    this.invalidateCache();
    return updated;
  }

  async updateProduct(
    productId: string,
    input: {
      nameEn?: string;
      nameHi?: string;
      sellingPricePaise?: number;
      mrpPaise?: number;
      isPublished?: boolean;
      directions?: string;
      cautions?: string;
    },
    actor: AuthenticatedUser,
  ) {
    const existing = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!existing) throw new NotFoundException('Product not found');
    const textToScan = `${input.nameEn ?? existing.nameEn} ${input.directions ?? existing.directions} ${input.cautions ?? existing.cautions ?? ''}`;
    const prohibited = findProhibitedCureClaims(textToScan);
    if (prohibited.length > 0) {
      throw new BadRequestException(
        `Prohibited cure/guarantee claim detected (Drugs & Magic Remedies Act): ${prohibited.join(', ')}`,
      );
    }
    const updated = await this.prisma.product.update({
      where: { id: productId },
      data: {
        ...(input.nameEn !== undefined ? { nameEn: input.nameEn.trim() } : {}),
        ...(input.nameHi !== undefined ? { nameHi: input.nameHi.trim() || null } : {}),
        ...(input.sellingPricePaise !== undefined ? { sellingPricePaise: input.sellingPricePaise } : {}),
        ...(input.mrpPaise !== undefined ? { mrpPaise: input.mrpPaise } : {}),
        ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
        ...(input.directions !== undefined ? { directions: input.directions.trim() } : {}),
        ...(input.cautions !== undefined ? { cautions: input.cautions.trim() || null } : {}),
      },
    });
    await this.audit.log({
      actorUserId: actor.id,
      actorRoles: actor.roles,
      action: 'PRODUCT_UPDATED',
      resourceType: 'Product',
      resourceId: productId,
    });
    this.invalidateCache();
    return updated;
  }
}
