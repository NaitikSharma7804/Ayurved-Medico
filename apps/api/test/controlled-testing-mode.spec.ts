import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { AuthGuard } from '../src/common/guards';
import { CryptoService } from '../src/common/crypto.service';
import {
  getControlledModeFlags,
  isControlledTestingMode,
  isExternalNotificationsAllowed,
  isPaymentSimulationAllowed,
  isRealFulfilmentAllowed,
  isShippingSimulationAllowed,
} from '../src/common/controlled-mode';
import { OrdersService } from '../src/modules/orders/orders.service';

describe('Controlled Testing Mode & Public Auth Linking Regressions', () => {
  const prevEnv = { ...process.env };
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const crypto = new CryptoService();
  const patient: AuthenticatedUser = {
    id: 'pat-u1',
    email: null,
    phone: '+919999999999',
    fullName: 'Test Patient',
    roles: ['PATIENT'],
    mfaEnabled: false,
  };

  afterEach(() => {
    process.env = { ...prevEnv };
    jest.clearAllMocks();
  });

  it('attaches req.user on @Public routes when a valid access token is present, and stays public otherwise', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(true) } as unknown as Reflector;
    const jwt = {
      verifyAsync: jest.fn().mockResolvedValue({
        sub: 'pat-u1',
        email: null,
        phone: '+919999999999',
        fullName: 'Test Patient',
        roles: ['PATIENT'],
        mfaEnabled: false,
      }),
    } as unknown as JwtService;
    const guard = new AuthGuard(reflector, jwt);

    const reqWithCookie: any = { headers: {}, cookies: { pamch_access: 'valid-token' } };
    const ctx1 = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => reqWithCookie }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(ctx1)).resolves.toBe(true);
    expect(reqWithCookie.user?.id).toBe('pat-u1');

    const reqAnon: any = { headers: {}, cookies: {} };
    const ctx2 = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => reqAnon }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(ctx2)).resolves.toBe(true);
    expect(reqAnon.user).toBeUndefined();
  });

  it('allows sandbox_simulator on NODE_ENV=production only when NEXT_PUBLIC_FIREBASE_TEST_ONLY=true', async () => {
    process.env.NODE_ENV = 'production';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_placeholder';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_placeholder';
    process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY = 'true';

    const prisma = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ord-1',
          orderNumber: 'PAMCH-ORD-1',
          totalPaise: 19900,
          patient: { userId: 'pat-u1' },
        }),
      },
      payment: { create: jest.fn().mockResolvedValue({}) },
    };
    const svc = new OrdersService(prisma as any, crypto, audit as any, {} as any);
    const res = await svc.createRazorpayOrder('ord-1', patient);
    expect(res.mode).toBe('sandbox_simulator');
    expect(res.razorpayOrderId).toMatch(/^order_test_/);

    process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY = 'false';
    await expect(svc.createRazorpayOrder('ord-1', patient)).rejects.toThrow(BadRequestException);
  });

  it('fails closed on placeholder Razorpay webhook secret in non-testing production', async () => {
    process.env.NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY = 'false';
    delete process.env.RAZORPAY_WEBHOOK_SECRET;

    const svc = new OrdersService({} as any, crypto, audit as any, {} as any);
    await expect(
      svc.handleRazorpayWebhook('{}', 'sig', 'evt-1', {
        orderId: 'o1',
        paymentId: 'p1',
        amountPaise: 100,
        event: 'payment.captured',
      }),
    ).rejects.toThrow(/webhook secret is not configured/);
  });

  it('always produces MOCK-* simulated shipment records in createShipment', async () => {
    const prisma = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ord-1',
          orderNumber: 'PAMCH-ORD-1',
          pincode: '335037',
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      shipment: {
        create: jest.fn().mockImplementation(async ({ data }: any) => data),
      },
      $transaction: jest.fn(async (ops: any[]) => Promise.all(ops)),
    };
    const svc = new OrdersService(prisma as any, crypto, audit as any, {} as any);
    const staff: AuthenticatedUser = {
      id: 'st-1',
      email: 's@pamch.local',
      phone: null,
      fullName: 'Pharmacist',
      roles: ['PHARMACIST'],
      mfaEnabled: true,
    };
    const out = await svc.createShipment('ord-1', 'Demo Courier', staff);
    expect(out.simulated).toBe(true);
    expect(out.trackingNumber).toMatch(/^MOCK-/);
    expect(out.labelNote).toContain('SIMULATED');

    process.env.CONTROLLED_TESTING_MODE = 'false';
    process.env.ALLOW_SIMULATED_SHIPPING = 'false';
    await expect(svc.createShipment('ord-1', 'Demo Courier', staff)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('separates explicit controlled-mode server flags cleanly from Firebase auth test flag', () => {
    process.env.NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY = 'true';
    process.env.CONTROLLED_TESTING_MODE = 'false';
    delete process.env.ALLOW_SIMULATED_PAYMENTS;
    delete process.env.ALLOW_SIMULATED_SHIPPING;
    delete process.env.ALLOW_EXTERNAL_NOTIFICATIONS;
    delete process.env.ALLOW_REAL_FULFILMENT;

    expect(isControlledTestingMode()).toBe(false);
    expect(isPaymentSimulationAllowed()).toBe(false);
    expect(isShippingSimulationAllowed()).toBe(false);
    expect(isExternalNotificationsAllowed()).toBe(false);
    expect(isRealFulfilmentAllowed()).toBe(false);

    process.env.ALLOW_SIMULATED_PAYMENTS = 'true';
    expect(getControlledModeFlags()).toMatchObject({
      controlledTestingMode: false,
      simulatedPayments: true,
      simulatedShipping: false,
      externalNotifications: false,
      realFulfilment: false,
    });
  });
});
