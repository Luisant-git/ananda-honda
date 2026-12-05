import { Controller, Get, Post, Body, Query } from '@nestjs/common';
import { AnandaMisService } from './ananda-mis.service';

@Controller('ananda-mis')
export class AnandaMisController {
  constructor(private readonly anandaMisService: AnandaMisService) {}

  @Get('status')
  getStatus() {
    return this.anandaMisService.getSyncStatus();
  }

  @Post('sync')
  triggerSync(@Body() body?: { since?: string }, @Query('since') querySince?: string) {
    return this.anandaMisService.syncCustomers(body?.since || querySince);
  }

  @Get('customer')
  lookupCustomer(@Query('mobile') mobile: string) {
    return this.anandaMisService.lookupCustomerByMobile(mobile);
  }

  @Post('customer-link')
  linkCustomer(@Body() body: { customer_id: string; vendor_customer_id: string }) {
    return this.anandaMisService.linkCustomer(body.customer_id, body.vendor_customer_id);
  }
}

