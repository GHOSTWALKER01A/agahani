import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { INDIAN_STATES } from '@agahani/shared';
import type { Prisma } from '@prisma/client';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import { withAdvisoryLock } from '../../core/database/advisory-lock';

interface AgmarknetRecord {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  arrival_date: string; // dd/mm/yyyy
  min_price: string | number;
  max_price: string | number;
  modal_price: string | number;
}

/**
 * Pulls daily mandi prices from data.gov.in ("Current daily price of various commodities from various markets").
 * Each resource type opts in by setting `agmarknetCommodity` (and optionally `agmarknetVariety`) to the exact
 * names Agmarknet uses. Verify the filter keys in the data.gov.in API console for your key: they occasionally change.
 */
@Injectable()
export class AgmarknetService {
  private readonly logger = new Logger(AgmarknetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private stateCode(name: string) {
    const clean = name.trim().toLowerCase();
    return INDIAN_STATES.find((s) => s.name.toLowerCase() === clean)?.code;
  }

  private parseDate(ddmmyyyy: string) {
    const [d, m, y] = ddmmyyyy.split('/').map(Number);
    return d && m && y ? new Date(Date.UTC(y, m - 1, d)) : null;
  }

  async sync() {
    const apiKey = this.config.get('DATA_GOV_API_KEY', { infer: true });
    if (!apiKey)
      throw new BadRequestException(
        'Add DATA_GOV_API_KEY to the API environment to enable mandi price sync',
      );
    const resourceId = this.config.get('AGMARKNET_RESOURCE_ID', { infer: true });
    const states = this.config
      .get('PRICE_SYNC_STATES', { infer: true })
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const types = await this.prisma.resourceType.findMany({
      where: { isActive: true, agmarknetCommodity: { not: null } },
      select: { id: true, agmarknetCommodity: true, agmarknetVariety: true },
    });
    let fetched = 0;
    const rows: Prisma.MarketPriceCreateManyInput[] = [];
    const errors: string[] = [];

    for (const type of types) {
      for (const state of states) {
        const url = new URL(`https://api.data.gov.in/resource/${resourceId}`);
        url.searchParams.set('api-key', apiKey);
        url.searchParams.set('format', 'json');
        url.searchParams.set('limit', '500');
        url.searchParams.set('filters[state.keyword]', state);
        url.searchParams.set('filters[commodity]', type.agmarknetCommodity!);
        try {
          const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const body = (await res.json()) as { records?: AgmarknetRecord[] };
          for (const r of body.records ?? []) {
            fetched++;
            if (
              type.agmarknetVariety &&
              r.variety?.toLowerCase() !== type.agmarknetVariety.toLowerCase()
            )
              continue;
            const priceDate = this.parseDate(r.arrival_date);
            const stateCode = this.stateCode(r.state);
            const min = Number(r.min_price);
            const max = Number(r.max_price);
            const modal = Number(r.modal_price);
            if (!priceDate || !stateCode || !Number.isFinite(modal) || modal <= 0) continue;
            rows.push({
              resourceTypeId: type.id,
              market: r.market.trim(),
              district: r.district?.trim() || null,
              stateCode,
              minPriceInr: Math.min(min, modal),
              maxPriceInr: Math.max(max, modal),
              modalPriceInr: modal,
              priceDate,
              source: 'AGMARKNET',
              notes: r.variety ? `Variety: ${r.variety}` : null,
            });
          }
        } catch (e) {
          errors.push(`${type.agmarknetCommodity} / ${state}: ${(e as Error).message}`);
        }
      }
    }

    const { count } = rows.length
      ? await this.prisma.marketPrice.createMany({ data: rows, skipDuplicates: true })
      : { count: 0 };
    this.logger.log(
      `Agmarknet sync: ${fetched} records fetched, ${count} new prices saved, ${errors.length} errors`,
    );
    return { typesChecked: types.length, recordsFetched: fetched, saved: count, errors };
  }

  /** Daily at 19:00 IST, after most mandis have reported (advisory-locked across instances). */
  @Cron('0 0 19 * * *', { name: 'agmarknet-sync', timeZone: 'Asia/Kolkata' })
  async scheduled() {
    if (!this.config.get('DATA_GOV_API_KEY', { infer: true })) return;
    await withAdvisoryLock(this.prisma, 'cron:agmarknet-sync', this.logger, async () => {
      try {
        await this.sync();
      } catch (e) {
        this.logger.error(`Scheduled Agmarknet sync failed: ${(e as Error).message}`);
      }
    });
  }
}
