/**
 * Provider interfaces for Payment and Shipping integrations.
 * All defaults run in strictly non-billing mock/sandbox mode.
 */

export interface PaymentOrderResult {
  provider: 'MOCK' | 'RAZORPAY_SANDBOX' | 'RAZORPAY_LIVE';
  providerOrderId: string;
  amountPaise: number;
  currency: 'INR';
  simulated: boolean;
}

export interface ShipmentCreateResult {
  provider: 'MOCK' | 'SHIPROCKET';
  trackingNumber: string;
  courierName: string;
  estimatedDays: number;
  simulated: boolean;
  labelNote: string;
}

export interface PaymentProvider {
  readonly name: 'MOCK' | 'RAZORPAY_SANDBOX' | 'RAZORPAY_LIVE';
  createOrder(input: { orderNumber: string; amountPaise: number }): Promise<PaymentOrderResult>;
}

export interface ShippingProvider {
  readonly name: 'MOCK' | 'SHIPROCKET';
  createShipment(input: {
    orderNumber: string;
    pincode: string;
    courierName?: string;
  }): Promise<ShipmentCreateResult>;
}

export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'MOCK' as const;
  async createOrder(input: { orderNumber: string; amountPaise: number }): Promise<PaymentOrderResult> {
    return {
      provider: 'MOCK',
      providerOrderId: `mock_ord_${input.orderNumber}_${Date.now()}`,
      amountPaise: input.amountPaise,
      currency: 'INR',
      simulated: true,
    };
  }
}

export class MockShippingProvider implements ShippingProvider {
  readonly name = 'MOCK' as const;
  async createShipment(input: {
    orderNumber: string;
    pincode: string;
    courierName?: string;
  }): Promise<ShipmentCreateResult> {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    return {
      provider: 'MOCK',
      trackingNumber: `MOCK-${code}`,
      courierName: input.courierName?.trim() || 'Mock Courier (SIMULATED)',
      estimatedDays: 4,
      simulated: true,
      labelNote: 'SIMULATED SHIPMENT — NOT FOR REAL DISPATCH',
    };
  }
}

export const ALLOWED_ORDER_TRANSITIONS: Record<string, string[]> = {
  PENDING_RX_REVIEW: ['RX_APPROVED', 'RX_REJECTED', 'CANCELLED'],
  RX_APPROVED: ['AWAITING_PAYMENT', 'PAID', 'BATCH_ALLOCATED', 'PACKED', 'CANCELLED'],
  RX_REJECTED: ['REFUNDED', 'CANCELLED'],
  AWAITING_PAYMENT: ['PAID', 'CANCELLED'],
  PAID: ['BATCH_ALLOCATED', 'PACKED', 'SHIPPED', 'CANCELLED', 'REFUNDED'],
  BATCH_ALLOCATED: ['PACKED', 'SHIPPED', 'CANCELLED', 'REFUNDED'],
  PACKED: ['SHIPPED', 'CANCELLED', 'REFUNDED'],
  SHIPPED: ['DELIVERED', 'REFUNDED'],
  DELIVERED: ['REFUNDED'],
  CANCELLED: ['REFUNDED'],
  REFUNDED: [],
};

export function isOrderTransitionAllowed(fromStatus: string, toStatus: string): boolean {
  if (fromStatus === toStatus) return true;
  return (ALLOWED_ORDER_TRANSITIONS[fromStatus] ?? []).includes(toStatus);
}
