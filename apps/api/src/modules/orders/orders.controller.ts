import { Body, Controller, Get, Headers, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { createOrderSchema } from '@pamch/schemas';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { CurrentUser, Public, Roles, SkipCsrf } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Roles('PATIENT')
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createOrderSchema))
    body: Parameters<OrdersService['createOrder']>[1],
  ) {
    return this.orders.createOrder(user, body);
  }

  @Roles('PATIENT', 'PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.orders.listScoped(user);
  }

  @Roles('PHARMACIST', 'SUPER_ADMIN')
  @Patch(':id/verify-rx')
  verifyRx(
    @Param('id') id: string,
    @Body() body: { approved: boolean; note?: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.orders.verifyOrderRx(id, body, user);
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Post(':id/allocate-batch')
  allocate(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.orders.allocateFefoBatches(id, user);
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body()
    body: {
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
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.orders.updateOrderStatus(id, body, user);
  }

  @Roles('PATIENT', 'PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Post(':id/cancel')
  cancel(
    @Param('id') id: string,
    @Body() body: { reason?: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.orders.cancelOrder(id, body?.reason || 'Cancelled by user', user);
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Post(':id/ship')
  ship(
    @Param('id') id: string,
    @Body() body: { courierName?: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.orders.createShipment(id, body.courierName || 'Shiprocket [SANDBOX]', user);
  }

  @Roles('PATIENT')
  @Post(':id/razorpay-order')
  createRazorpayOrder(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.orders.createRazorpayOrder(id, user);
  }

  @Roles('PATIENT')
  @Post(':id/razorpay-verify')
  verifyRazorpayPayment(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature?: string;
    },
  ) {
    return this.orders.verifyRazorpayPayment(id, user, body);
  }

  @Public()
  @SkipCsrf()
  @Post('webhooks/razorpay')
  webhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-razorpay-signature') signature: string,
    @Headers('x-razorpay-event-id') eventId: string,
    @Body() body: { orderId: string; paymentId: string; amountPaise: number; event: string },
  ) {
    const raw = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(body);
    return this.orders.handleRazorpayWebhook(raw, signature, eventId || `${Date.now()}`, body);
  }
}
