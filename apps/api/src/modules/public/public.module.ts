import { Module } from '@nestjs/common';
import { EnquiriesController, LeadsController, PublicController } from './public.controller';
import { LeadSyncService } from './lead-sync.service';
import { PublicCmsService } from './public.cms.service';
import { PublicEnquiriesService } from './public.enquiries.service';
import { PublicLeadsService } from './public.leads.service';
import { PublicStorefrontService } from './public.storefront.service';

@Module({
  controllers: [PublicController, EnquiriesController, LeadsController],
  providers: [
    PublicStorefrontService,
    PublicCmsService,
    PublicLeadsService,
    PublicEnquiriesService,
    LeadSyncService,
  ],
  exports: [
    PublicStorefrontService,
    PublicCmsService,
    PublicLeadsService,
    PublicEnquiriesService,
    LeadSyncService,
  ],
})
export class PublicModule {}
