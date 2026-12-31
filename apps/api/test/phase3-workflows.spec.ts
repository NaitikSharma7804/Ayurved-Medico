import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '@pamch/shared-types';
import {
  isOrderTransitionAllowed,
  MockPaymentProvider,
  MockShippingProvider,
} from '../src/common/providers';
import { CryptoService } from '../src/common/crypto.service';
import { ResponseCacheService } from '../src/common/cache.service';
import { OrdersService } from '../src/modules/orders/orders.service';
import { PharmacyService } from '../src/modules/pharmacy/pharmacy.service';
import { ConsultationsService } from '../src/modules/consultations/consultations.service';

describe('Phase 3 Complete Workflows', () => {
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const crypto = new CryptoService();

  const patient: AuthenticatedUser = {
    id: 'user-pat-1',
    email: null,
    phone: '+919999999999',
    fullName: 'Test Patient',
    roles: ['PATIENT'],
    mfaEnabled: false,
  };
  const otherPatient: AuthenticatedUser = {
    id: 'user-pat-2',
    email: null,
    phone: '+918888888888',
    fullName: 'Other Patient',
    roles: ['PATIENT'],
    mfaEnabled: false,
  };
  const pharmacist: AuthenticatedUser = {
    id: 'user-pharm-1',
    email: 'pharm@pamch.local',
    phone: null,
    fullName: 'Test Pharmacist',
    roles: ['PHARMACIST'],
    mfaEnabled: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Order transitions & mock providers', () => {
    it('allows valid transitions and blocks invalid state jumps', () => {
      expect(isOrderTransitionAllowed('PENDING_RX_REVIEW', 'RX_APPROVED')).toBe(true);
      expect(isOrderTransitionAllowed('PAID', 'BATCH_ALLOCATED')).toBe(true);
      expect(isOrderTransitionAllowed('PACKED', 'SHIPPED')).toBe(true);
      expect(isOrderTransitionAllowed('SHIPPED', 'DELIVERED')).toBe(true);
      expect(isOrderTransitionAllowed('PAID', 'CANCELLED')).toBe(true);
      expect(isOrderTransitionAllowed('DELIVERED', 'PENDING_RX_REVIEW')).toBe(false);
      expect(isOrderTransitionAllowed('REFUNDED', 'PAID')).toBe(false);
      expect(isOrderTransitionAllowed('SHIPPED', 'CANCELLED')).toBe(false);
    });

    it('returns clearly labelled simulated responses from Mock providers', async () => {
      const pay = await new MockPaymentProvider().createOrder({
        orderNumber: 'PAMCH-ORD-1',
        amountPaise: 15000,
      });
      expect(pay.provider).toBe('MOCK');
      expect(pay.simulated).toBe(true);
      expect(pay.providerOrderId).toContain('mock_ord_');

      const ship = await new MockShippingProvider().createShipment({
        orderNumber: 'PAMCH-ORD-1',
        pincode: '335037',
      });
      expect(ship.provider).toBe('MOCK');
      expect(ship.simulated).toBe(true);
      expect(ship.trackingNumber).toMatch(/^MOCK-/);
      expect(ship.labelNote).toContain('SIMULATED');
    });
  });

  describe('OrdersService.cancelOrder & atomic FEFO', () => {
    it('blocks IDOR cancellation by a different patient', async () => {
      const prisma = {
        order: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'ord-1',
            orderNumber: 'PAMCH-ORD-1',
            status: 'PAID',
            patient: { userId: patient.id },
            items: [],
            payments: [],
          }),
        },
      };
      const svc = new OrdersService(prisma as any, crypto, audit as any, {} as any);
      await expect(svc.cancelOrder('ord-1', 'not mine', otherPatient)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('blocks cancelling a SHIPPED order', async () => {
      const prisma = {
        order: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'ord-1',
            orderNumber: 'PAMCH-ORD-1',
            status: 'SHIPPED',
            patient: { userId: patient.id },
            items: [],
            payments: [],
          }),
        },
      };
      const svc = new OrdersService(prisma as any, crypto, audit as any, {} as any);
      await expect(svc.cancelOrder('ord-1', 'too late', patient)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('restores batch stock, logs RETURNED movement, decrements dispensedQty, and creates refund', async () => {
      const tx = {
        order: { update: jest.fn().mockResolvedValue({ id: 'ord-1', status: 'CANCELLED' }) },
        batch: { update: jest.fn().mockResolvedValue({}) },
        inventoryMovement: { create: jest.fn().mockResolvedValue({}) },
        prescriptionItem: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        refund: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma = {
        order: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'ord-1',
            orderNumber: 'PAMCH-ORD-1',
            status: 'BATCH_ALLOCATED',
            prescriptionId: 'rx-1',
            patient: { userId: patient.id },
            items: [{ productId: 'prod-1', batchId: 'batch-1', quantity: 2 }],
            payments: [{ status: 'CAPTURED', amountPaise: 24000 }],
          }),
        },
        $transaction: jest.fn(async (cb: any) => cb(tx)),
      };
      const svc = new OrdersService(prisma as any, crypto, audit as any, {} as any);
      const res = await svc.cancelOrder('ord-1', 'Changed mind', patient);

      expect(res.status).toBe('CANCELLED');
      expect(tx.batch.update).toHaveBeenCalledWith({
        where: { id: 'batch-1' },
        data: { availableQty: { increment: 2 } },
      });
      expect(tx.inventoryMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ batchId: 'batch-1', type: 'RETURNED', quantity: 2 }),
        }),
      );
      expect(tx.prescriptionItem.updateMany).toHaveBeenCalledWith({
        where: { prescriptionId: 'rx-1', productId: 'prod-1', dispensedQty: { gte: 2 } },
        data: { dispensedQty: { decrement: 2 } },
      });
      expect(tx.refund.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ orderId: 'ord-1', amountPaise: 24000, status: 'INITIATED' }),
        }),
      );
    });

    it('detects concurrent FEFO stock depletion when atomic updateMany updates 0 rows', async () => {
      const tx = {
        order: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'ord-1',
            orderNumber: 'PAMCH-ORD-1',
            status: 'PAID',
            items: [{ id: 'oi-1', productId: 'prod-1', productName: 'Triphala', quantity: 5 }],
          }),
        },
        batch: {
          findFirst: jest.fn().mockResolvedValue({ id: 'b-1', availableQty: 5 }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      const prisma = { $transaction: jest.fn(async (cb: any) => cb(tx)) };
      const svc = new OrdersService(prisma as any, crypto, audit as any, {} as any);
      await expect(svc.allocateFefoBatches('ord-1', pharmacist)).rejects.toThrow(
        /Concurrent stock conflict/,
      );
    });
  });

  describe('PharmacyService.adjustBatchStock', () => {
    it('blocks negative inventory adjustments atomically', async () => {
      const tx = {
        batch: {
          findUnique: jest.fn().mockResolvedValue({ id: 'b-1', availableQty: 2, isRecalled: false }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      const prisma = { $transaction: jest.fn(async (cb: any) => cb(tx)) };
      const svc = new PharmacyService(prisma as any, audit as any, new ResponseCacheService());
      await expect(
        svc.adjustBatchStock('b-1', { deltaQty: -5, reason: 'shrinkage' }, pharmacist),
      ).rejects.toThrow(/negative inventory blocked/);
    });

    it('blocks adding stock to a recalled batch', async () => {
      const tx = {
        batch: {
          findUnique: jest.fn().mockResolvedValue({ id: 'b-1', availableQty: 0, isRecalled: true }),
        },
      };
      const prisma = { $transaction: jest.fn(async (cb: any) => cb(tx)) };
      const svc = new PharmacyService(prisma as any, audit as any, new ResponseCacheService());
      await expect(
        svc.adjustBatchStock('b-1', { deltaQty: 10, reason: 'restock' }, pharmacist),
      ).rejects.toThrow(/recalled batch/);
    });
  });

  describe('ConsultationsService.getPrescriptionOrderPreview', () => {
    it('blocks access if prescription does not belong to patient', async () => {
      const prisma = {
        patientProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'pat-2' }) },
        prescription: { findUnique: jest.fn().mockResolvedValue({ id: 'rx-1', patientId: 'pat-1', items: [] }) },
      };
      const svc = new ConsultationsService(prisma as any, crypto, audit as any);
      await expect(svc.getPrescriptionOrderPreview('rx-1', otherPatient)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('classifies MATCHED, OUT_OF_STOCK, AMBIGUOUS, UNAVAILABLE, and ALREADY_DISPENSED without auto-substitution', async () => {
      const prisma = {
        patientProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'pat-1' }) },
        prescription: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'rx-1',
            rxNumber: 'PAMCH-RX-2026-TEST',
            patientId: 'pat-1',
            issuedAt: new Date(),
            doctor: { registrationNo: 'REG-1', qualification: 'BAMS', user: { fullName: 'Dr. Test' } },
            items: [
              { id: 'i1', productId: 'p1', medicineName: 'Triphala Churna', dosage: '3g', prescribedQty: 3, dispensedQty: 1 },
              { id: 'i2', productId: 'p2', medicineName: 'Ashwagandha Churna', dosage: '3g', prescribedQty: 2, dispensedQty: 0 },
              { id: 'i3', productId: null, medicineName: 'Chyawanprash', dosage: '10g', prescribedQty: 1, dispensedQty: 0 },
              { id: 'i4', productId: null, medicineName: 'Unknown Custom Ras', dosage: '1 tab', prescribedQty: 1, dispensedQty: 0 },
              { id: 'i5', productId: 'p1', medicineName: 'Triphala Churna', dosage: '3g', prescribedQty: 2, dispensedQty: 2 },
            ],
          }),
        },
        product: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'p1', nameEn: 'Triphala Churna', nameHi: null, batches: [{ availableQty: 5 }] },
            { id: 'p2', nameEn: 'Ashwagandha Churna', nameHi: null, batches: [] },
            { id: 'p3a', nameEn: 'Chyawanprash', nameHi: null, batches: [{ availableQty: 4 }] },
            { id: 'p3b', nameEn: 'Chyawanprash', nameHi: null, batches: [{ availableQty: 2 }] },
          ]),
        },
      };
      const svc = new ConsultationsService(prisma as any, crypto, audit as any);
      const preview = await svc.getPrescriptionOrderPreview('rx-1', patient);

      expect(preview.matches.find((m) => m.prescriptionItemId === 'i1')).toMatchObject({
        status: 'MATCHED',
        remainingQty: 2,
        suggestedQty: 2,
      });
      expect(preview.matches.find((m) => m.prescriptionItemId === 'i2')).toMatchObject({
        status: 'OUT_OF_STOCK',
        product: expect.objectContaining({ id: 'p2' }),
      });
      expect(preview.matches.find((m) => m.prescriptionItemId === 'i3')).toMatchObject({
        status: 'AMBIGUOUS',
        product: null,
      });
      expect(preview.matches.find((m) => m.prescriptionItemId === 'i4')).toMatchObject({
        status: 'UNAVAILABLE',
        product: null,
      });
      expect(preview.matches.find((m) => m.prescriptionItemId === 'i5')).toMatchObject({
        status: 'ALREADY_DISPENSED',
        remainingQty: 0,
      });
    });
  });
});
