import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';

export interface MisCustomerItem {
  customer_id: string;
  lead_no?: string;
  visited_at?: string;
  name?: string;
  mobile?: string;
  alternate_mobile?: string;
  area?: string;
  pincode?: string;
  model?: string;
  sales_consultant?: string;
  customer_type?: string;
  purpose?: string;
  visit_id?: number;
  vendor_customer_id?: string;
}

@Injectable()
export class AnandaMisService {
  private readonly logger = new Logger(AnandaMisService.name);
  private readonly division = 'BIGWING';
  private isSyncing = false;
  private missingKeyWarned = false;

  constructor(private readonly prisma: PrismaService) {}

  private getBaseUrl(): string {
    return (
      process.env.ANANDA_MIS_BASE_URL ||
      'https://ananda-honda-api.anandahonda.workers.dev/api/vendor/BIGWING'
    ).replace(/\/+$/, '');
  }

  private getApiKey(): string {
    return (process.env.ANANDA_MIS_API_KEY || '').trim();
  }

  private getHeaders() {
    return {
      'x-api-key': this.getApiKey(),
      'Content-Type': 'application/json',
    };
  }

  /**
   * Returns start of today in IST (+05:30) formatted as a UTC ISO timestamp
   * for the very first sync call when no next_since cursor is stored yet.
   */
  private getStartOfTodayIso(): string {
    const now = new Date();
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffsetMs);
    const y = istNow.getUTCFullYear();
    const m = String(istNow.getUTCMonth() + 1).padStart(2, '0');
    const d = String(istNow.getUTCDate()).padStart(2, '0');
    return new Date(`${y}-${m}-${d}T00:00:00.000+05:30`).toISOString();
  }

  /**
   * Parses IST timestamp string ("YYYY-MM-DD HH:MM") from visited_at into Date.
   */
  private parseIstVisitedAt(visitedAt?: string): Date | undefined {
    if (!visitedAt || !visitedAt.trim()) return undefined;
    const normalized = visitedAt.trim().replace(' ', 'T');
    const iso = normalized.length === 16 ? `${normalized}:00+05:30` : `${normalized}+05:30`;
    const date = new Date(iso);
    return isNaN(date.getTime()) ? undefined : date;
  }

  private async generateNextCustId(): Promise<string> {
    const lastCustomer = await this.prisma.customer.findFirst({
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    let nextId = lastCustomer ? lastCustomer.id + 1 : 1;
    while (true) {
      const candidate = `CUST${nextId.toString().padStart(3, '0')}`;
      const existing = await this.prisma.customer.findFirst({
        where: { custId: candidate },
        select: { id: true },
      });
      if (!existing) return candidate;
      nextId++;
    }
  }

  @Cron('*/5 * * * *')
  async handleScheduledSync() {
    if (!this.getApiKey()) {
      if (!this.missingKeyWarned) {
        this.logger.warn(
          'ANANDA_MIS_API_KEY is not set; skipping 5-minute Ananda MIS customer sync.',
        );
        this.missingKeyWarned = true;
      }
      return;
    }
    this.missingKeyWarned = false;
    await this.syncCustomers();
  }

  async getSyncStatus() {
    const state = await this.prisma.misSyncState.findUnique({
      where: { division: this.division },
    });
    return {
      ok: true,
      division: this.division,
      configured: Boolean(this.getApiKey()),
      baseUrl: this.getBaseUrl(),
      isSyncing: this.isSyncing,
      nextSince: state?.nextSince || null,
      lastRunAt: state?.lastRunAt || null,
      lastCount: state?.lastCount || 0,
      lastError: state?.lastError || null,
    };
  }

  async syncCustomers(sinceOverride?: string) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        ok: false,
        error: 'ANANDA_MIS_API_KEY is not configured in backend environment',
      };
    }

    if (this.isSyncing) {
      return {
        ok: false,
        error: 'Sync is already in progress',
      };
    }

    this.isSyncing = true;
    const limit = 100;
    const maxPages = 20;
    let totalProcessed = 0;
    let createdCount = 0;
    let updatedCount = 0;
    let linkedCount = 0;
    let currentSince = sinceOverride?.trim();

    try {
      const existingState = await this.prisma.misSyncState.findUnique({
        where: { division: this.division },
      });

      if (!currentSince) {
        currentSince = existingState?.nextSince || this.getStartOfTodayIso();
      }

      let pages = 0;
      let latestNextSince = currentSince;

      while (pages < maxPages) {
        pages++;
        const url = `${this.getBaseUrl()}/customers`;
        const response = await axios.get(url, {
          params: {
            since: currentSince,
            limit,
          },
          headers: this.getHeaders(),
          timeout: 20000,
          validateStatus: () => true,
        });

        if (response.status !== 200 || !response.data?.ok) {
          const errMsg =
            response.data?.error ||
            `Ananda MIS returned HTTP ${response.status}`;
          await this.saveSyncState(latestNextSince, totalProcessed, errMsg);
          this.logger.error(`Ananda MIS sync failed: ${errMsg}`);
          return {
            ok: false,
            error: errMsg,
            processed: totalProcessed,
          };
        }

        const customers: MisCustomerItem[] = Array.isArray(response.data.customers)
          ? response.data.customers
          : [];
        const count =
          typeof response.data.count === 'number'
            ? response.data.count
            : customers.length;
        const nextSince: string = response.data.next_since || currentSince;

        for (const item of customers) {
          if (!item?.customer_id) continue;
          const res = await this.upsertMisCustomer(item);
          totalProcessed++;
          if (res.action === 'created') createdCount++;
          if (res.action === 'updated') updatedCount++;
          if (res.linked) linkedCount++;
        }

        latestNextSince = nextSince;
        await this.saveSyncState(latestNextSince, totalProcessed, null);

        // If count equals limit, call again immediately with the new next_since to fetch the rest
        if (count >= limit && nextSince && nextSince !== currentSince) {
          currentSince = nextSince;
        } else {
          break;
        }
      }

      if (totalProcessed > 0) {
        this.logger.log(
          `Ananda MIS sync complete: processed=${totalProcessed}, created=${createdCount}, updated=${updatedCount}, linked=${linkedCount}, next_since=${latestNextSince}`,
        );
      }

      return {
        ok: true,
        processed: totalProcessed,
        created: createdCount,
        updated: updatedCount,
        linked: linkedCount,
        next_since: latestNextSince,
      };
    } catch (err: any) {
      const errMsg = err?.message || 'Unknown sync error';
      this.logger.error(`Ananda MIS sync exception: ${errMsg}`);
      await this.saveSyncState(currentSince || '', totalProcessed, errMsg);
      return {
        ok: false,
        error: errMsg,
        processed: totalProcessed,
      };
    } finally {
      this.isSyncing = false;
    }
  }

  private async saveSyncState(
    nextSince: string,
    lastCount: number,
    lastError: string | null,
  ) {
    try {
      await this.prisma.misSyncState.upsert({
        where: { division: this.division },
        create: {
          division: this.division,
          nextSince: nextSince || null,
          lastRunAt: new Date(),
          lastCount,
          lastError,
        },
        update: {
          ...(nextSince ? { nextSince } : {}),
          lastRunAt: new Date(),
          lastCount,
          lastError,
        },
      });
    } catch (err: any) {
      this.logger.error(`Failed to save MisSyncState: ${err.message}`);
    }
  }

  private async upsertMisCustomer(item: MisCustomerItem): Promise<{
    action: 'created' | 'updated';
    linked: boolean;
    customer: any;
  }> {
    const misCustomerId = item.customer_id.trim();
    const mobile = (item.mobile || '').trim();
    const altMobile = (item.alternate_mobile || '').trim();
    const area = (item.area || '').trim();
    const pincode = (item.pincode || '').trim();
    const model = (item.model || '').trim();
    const salesConsultant = (item.sales_consultant || '').trim();
    const leadNo = (item.lead_no || '').trim();
    const customerType = (item.customer_type || '').trim();
    const purpose = (item.purpose || '').trim();
    const visitedAt = (item.visited_at || '').trim();
    const enquiryDate = this.parseIstVisitedAt(visitedAt);

    // Match existing customer by misCustomerId first, then by mobile within BIGWINGS
    let existing = await this.prisma.customer.findFirst({
      where: { misCustomerId },
    });

    if (!existing && mobile) {
      existing = await this.prisma.customer.findFirst({
        where: {
          contactNo: mobile,
          brand: 'BIGWINGS',
        },
      });
    }

    let customer: any;
    let action: 'created' | 'updated';

    if (existing) {
      const updateData: any = {
        misCustomerId,
      };
      if (item.name?.trim()) updateData.name = item.name.trim();
      if (!existing.contactNo && mobile) updateData.contactNo = mobile;
      if (altMobile) updateData.alternateMobile = altMobile;
      if (area) updateData.location = area;
      if (area && !existing.address) updateData.address = area;
      if (pincode) updateData.pincode = pincode;
      if (model) updateData.vehicleModel = model;
      if (salesConsultant) updateData.assignedExecutive = salesConsultant;
      if (leadNo) updateData.leadNo = leadNo;
      if (customerType) updateData.customerType = customerType;
      if (purpose) updateData.purpose = purpose;
      if (item.visit_id !== undefined && item.visit_id !== null) {
        updateData.visitId = item.visit_id;
      }
      if (visitedAt) updateData.visitedAt = visitedAt;
      if (enquiryDate && !existing.enquiryDate) {
        updateData.enquiryDate = enquiryDate;
      }
      if (!existing.branch) updateData.branch = 'Silk Board';

      customer = await this.prisma.customer.update({
        where: { id: existing.id },
        data: updateData,
      });
      action = 'updated';
    } else {
      const custId = await this.generateNextCustId();
      customer = await this.prisma.customer.create({
        data: {
          custId,
          misCustomerId,
          leadNo: leadNo || null,
          name: item.name?.trim() || mobile || misCustomerId,
          contactNo: mobile,
          alternateMobile: altMobile || null,
          address: area || '',
          location: area || null,
          pincode: pincode || null,
          status: 'Walk in Customer',
          customerType: customerType || null,
          purpose: purpose || null,
          visitId: item.visit_id ?? null,
          visitedAt: visitedAt || null,
          enquiryDate: enquiryDate || new Date(),
          vehicleModel: model || null,
          assignedExecutive: salesConsultant || null,
          branch: 'Silk Board',
          brand: 'BIGWINGS',
        },
      });
      action = 'created';
    }

    // Send back our customer ID (custId) to Ananda MIS
    let linked = false;
    const linkResult = await this.linkCustomer(misCustomerId, customer.custId);
    if (linkResult?.ok) {
      linked = true;
      // If Ananda MIS merged two customer_ids for the same vendor_customer_id, store the canonical one they kept
      if (
        linkResult.customer_id &&
        linkResult.customer_id !== customer.misCustomerId
      ) {
        const canonicalId = String(linkResult.customer_id).trim();
        const conflict = await this.prisma.customer.findFirst({
          where: { misCustomerId: canonicalId, id: { not: customer.id } },
        });
        if (!conflict) {
          customer = await this.prisma.customer.update({
            where: { id: customer.id },
            data: { misCustomerId: canonicalId },
          });
        }
      }
    }

    return { action, linked, customer };
  }

  async lookupCustomerByMobile(mobile: string) {
    const cleanMobile = (mobile || '').replace(/\D/g, '');
    if (!/^\d{10}$/.test(cleanMobile)) {
      throw new BadRequestException('mobile must be 10 digits');
    }

    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        ok: false,
        found: false,
        error: 'ANANDA_MIS_API_KEY is not configured',
      };
    }

    try {
      const response = await axios.get(`${this.getBaseUrl()}/customer`, {
        params: { mobile: cleanMobile },
        headers: this.getHeaders(),
        timeout: 15000,
        validateStatus: () => true,
      });

      if (response.status === 200 && response.data?.ok) {
        return response.data;
      }

      return {
        ok: false,
        found: false,
        error:
          response.data?.error ||
          `Ananda MIS returned HTTP ${response.status}`,
      };
    } catch (err: any) {
      this.logger.warn(
        `Ananda MIS lookup failed for mobile ${cleanMobile}: ${err.message}`,
      );
      return {
        ok: false,
        found: false,
        error: err.message || 'Lookup failed',
      };
    }
  }

  async linkCustomer(customerId: string, vendorCustomerId: string) {
    const apiKey = this.getApiKey();
    if (!apiKey || !customerId || !vendorCustomerId) {
      return {
        ok: false,
        error: 'Missing API key, customer_id, or vendor_customer_id',
      };
    }

    try {
      const response = await axios.post(
        `${this.getBaseUrl()}/customer-link`,
        {
          customer_id: customerId.trim(),
          vendor_customer_id: vendorCustomerId.trim(),
        },
        {
          headers: this.getHeaders(),
          timeout: 15000,
          validateStatus: () => true,
        },
      );

      if (response.status === 200 && response.data?.ok) {
        return response.data;
      }

      this.logger.warn(
        `Failed to link MIS customer ${customerId} -> ${vendorCustomerId}: HTTP ${response.status} ${JSON.stringify(response.data || '')}`,
      );
      return {
        ok: false,
        error: response.data?.error || `HTTP ${response.status}`,
      };
    } catch (err: any) {
      this.logger.warn(
        `Error linking MIS customer ${customerId} -> ${vendorCustomerId}: ${err.message}`,
      );
      return {
        ok: false,
        error: err.message,
      };
    }
  }
}

