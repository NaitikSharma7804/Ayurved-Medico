import { Body, Controller, Get, Header, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { adverseEventSchema, createProductSchema } from '@pamch/schemas';
import type { AdverseSeverity } from '@prisma/client';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { CurrentUser, Public, Roles } from '../../common/decorators';
import { ZodValidationPipe } from '../../common/zod.pipe';
import { PharmacyService } from './pharmacy.service';

@ApiTags('Pharmacy')
@Controller('pharmacy')
export class PharmacyController {
  constructor(private readonly pharmacy: PharmacyService) {}

  @Public()
  @Header('Cache-Control', 'public, max-age=15, stale-while-revalidate=60')
  @Get('status')
  status() {
    return this.pharmacy.getStoreStatus();
  }

  @Public()
  @Header('Cache-Control', 'public, max-age=15, stale-while-revalidate=60')
  @Get('products')
  listProducts() {
    return this.pharmacy.listCatalogue();
  }

  @Public()
  @Header('Cache-Control', 'public, max-age=15, stale-while-revalidate=60')
  @Get('products/:slug')
  getProduct(@Param('slug') slug: string) {
    return this.pharmacy.getProductBySlug(slug);
  }

  @Public()
  @Get('pincode/:pincode')
  async checkPincode(@Param('pincode') pincode: string) {
    const found = await this.pharmacy.checkPincode(pincode);
    return found ?? { pincode, serviceable: false, codAllowed: false, note: 'Not yet configured' };
  }

  @Public()
  @Post('adverse-events')
  reportAdverseEvent(
    @Body(new ZodValidationPipe(adverseEventSchema))
    body: {
      productId?: string | null;
      productName: string;
      batchNo?: string;
      reactionSummary: string;
      severity: AdverseSeverity;
      reporterContact?: string;
    },
  ) {
    return this.pharmacy.submitAdverseEvent(body);
  }

  @Roles('PHARMACIST', 'DOCTOR', 'SUPER_ADMIN')
  @Get('adverse-events')
  listAdverseEvents() {
    return this.pharmacy.listAdverseEvents();
  }

  @Roles('PATIENT')
  @Get('cart')
  getCart(@CurrentUser() user: AuthenticatedUser) {
    return this.pharmacy.getCart(user.id);
  }

  @Roles('PATIENT')
  @Post('cart/items')
  addCartItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { productId: string; quantity: number },
  ) {
    return this.pharmacy.upsertCartItem(user.id, body.productId, body.quantity);
  }

  @Roles('STORE_MANAGER', 'PHARMACIST', 'SUPER_ADMIN')
  @Post('products')
  createProduct(
    @Body(new ZodValidationPipe(createProductSchema))
    body: Parameters<PharmacyService['createProduct']>[0],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.createProduct(body, user);
  }

  @Roles('PHARMACIST', 'SUPER_ADMIN')
  @Patch('products/:id/pharmacist-review')
  reviewProduct(
    @Param('id') id: string,
    @Body() body: { copyApproved: boolean; requiresPrescription?: boolean; publish?: boolean },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.pharmacistApproveProduct(id, body, user);
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Post('products/:id/batches')
  addBatch(
    @Param('id') id: string,
    @Body()
    body: { batchNumber: string; expiryDate: string; receivedQty: number; lowStockLimit?: number },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.addBatch(id, body, user);
  }

  @Roles('PHARMACIST', 'SUPER_ADMIN')
  @Post('batches/:batchId/recall')
  recallBatch(
    @Param('batchId') batchId: string,
    @Body() body: { reason: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.recallBatch(batchId, body.reason, user);
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Get('alerts')
  alerts() {
    return this.pharmacy.getAlerts();
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Get('dashboard-stats')
  dashboardStats() {
    return this.pharmacy.getPharmacistDashboardStats();
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Get('inventory')
  inventory() {
    return this.pharmacy.listInventory();
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Patch('products/:id')
  updateProduct(
    @Param('id') id: string,
    @Body()
    body: {
      nameEn?: string;
      nameHi?: string;
      sellingPricePaise?: number;
      mrpPaise?: number;
      isPublished?: boolean;
      directions?: string;
      cautions?: string;
    },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.updateProduct(id, body, user);
  }

  @Roles('PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN')
  @Post('batches/:batchId/adjust')
  adjustBatch(
    @Param('batchId') batchId: string,
    @Body() body: { deltaQty: number; reason: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.adjustBatchStock(batchId, body, user);
  }
}
