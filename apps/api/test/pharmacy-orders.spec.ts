import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PharmacyService } from '../src/modules/pharmacy/pharmacy.service';
import { OrdersService } from '../src/modules/orders/orders.service';
import { CryptoService } from '../src/common/crypto.service';
import { ResponseCacheService } from '../src/common/cache.service';
import type { AuthenticatedUser } from '@pamch/shared-types';

describe('Pharmacy & Orders Compliance Guards', () => {
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const crypto = new CryptoService();

  const pharmacist: AuthenticatedUser = {
    id: 'pharm-1',
    email: 'p@pamch.local',
    phone: null,
    fullName: 'Pharmacist',
    roles: ['PHARMACIST'],
    mfaEnabled: true,
  };
  const patient: AuthenticatedUser = {
    id: 'pat-1',
    email: null,
    phone: '+919876543210',
    fullName: 'Patient',
    roles: ['PATIENT'],
    mfaEnabled: false,
  };

  it('blocks switching off requiresPrescription on Schedule E(1) products', async () => {
    const prisma = {
      product: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'prod-e1',
          isScheduleE1: true,
          requiresPrescription: true,
        }),
      },
    };
    const svc = new PharmacyService(prisma as any, audit as any, new ResponseCacheService());
    await expect(
      svc.pharmacistApproveProduct(
        'prod-e1',
        { copyApproved: true, requiresPrescription: false },
        pharmacist,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects prohibited cure/guarantee claims (Drugs & Magic Remedies Act)', async () => {
    const svc = new PharmacyService({} as any, audit as any, new ResponseCacheService());
    await expect(
      svc.createProduct(
        {
          categoryId: 'cat-1',
          sku: 'SKU1',
          slug: 'bad-claim',
          nameEn: 'Herbal Miracle Cure',
          ingredients: 'Herbs',
          form: 'Churna',
          packSize: '100g',
          manufacturer: 'PAMCH',
          manufacturingLicenceNo: 'LIC-1',
          mrpPaise: 10000,
          sellingPricePaise: 9000,
          directions: '100% cure for diabetes',
          isScheduleE1: false,
        },
        pharmacist,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks order creation while PHARMACY_STORE_LIVE launch switch is OFF', async () => {
    const prisma = {
      siteSetting: {
        findUnique: jest.fn().mockResolvedValue({ key: 'PHARMACY_STORE_LIVE', value: 'false' }),
      },
    };
    const pharmacySvc = new PharmacyService(prisma as any, audit as any, new ResponseCacheService());
    const orderSvc = new OrdersService(prisma as any, crypto, audit as any, pharmacySvc);
    await expect(
      orderSvc.createOrder(patient, {
        shippingAddress: 'Hanumangarh Road',
        city: 'Sri Ganganagar',
        state: 'Rajasthan',
        pincode: '335037',
        paymentMethod: 'RAZORPAY',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('ignores duplicate Razorpay webhooks idempotently and rejects invalid signatures', async () => {
    const secret = 'rzp_webhook_secret_placeholder';
    const body = { orderId: 'o1', paymentId: 'p1', amountPaise: 5000, event: 'payment.captured' };
    const raw = JSON.stringify(body);
    const sig = require('crypto').createHmac('sha256', secret).update(raw).digest('hex');

    const prisma = {
      payment: { findUnique: jest.fn().mockResolvedValue({ id: 'existing-pay' }) },
    };
    const orderSvc = new OrdersService(prisma as any, crypto, audit as any, {} as any);

    await expect(
      orderSvc.handleRazorpayWebhook(raw, 'invalid_sig', 'evt_1', body),
    ).rejects.toThrow(BadRequestException);

    const dup = await orderSvc.handleRazorpayWebhook(raw, sig, 'evt_1', body);
    expect(dup.idempotent).toBe(true);
    expect(dup.processed).toBe(false);
  });

  it('prevents reusing a prescription beyond its prescribed quantity', async () => {
    const prisma = {
      siteSetting: {
        findUnique: jest.fn().mockResolvedValue({ key: 'PHARMACY_STORE_LIVE', value: 'true' }),
      },
      patientProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'pat-p1' }) },
      cart: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'cart-1',
          items: [
            {
              productId: 'prod-1',
              quantity: 2,
              product: {
                nameEn: 'Churna',
                requiresPrescription: true,
                isScheduleE1: false,
                sellingPricePaise: 10000,
                gstBasisPoints: 500,
              },
            },
          ],
        }),
      },
      prescription: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'rx-1',
          patientId: 'pat-p1',
          items: [{ productId: 'prod-1', prescribedQty: 2, dispensedQty: 1 }],
        }),
      },
    };
    const pharmacySvc = new PharmacyService(prisma as any, audit as any, new ResponseCacheService());
    const orderSvc = new OrdersService(prisma as any, crypto, audit as any, pharmacySvc);
    await expect(
      orderSvc.createOrder(patient, {
        shippingAddress: 'Hanumangarh Road',
        city: 'Sri Ganganagar',
        state: 'Rajasthan',
        pincode: '335037',
        paymentMethod: 'RAZORPAY',
        prescriptionId: 'rx-1',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
