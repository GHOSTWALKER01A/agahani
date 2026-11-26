import { Module } from '@nestjs/common';
import { EnquiriesController, LeadsController, PublicController } from './public.controller';
import { LeadSyncService } from './lead-sync.service';
import { PublicService } from './public.service';

@Module({
  controllers: [PublicController, EnquiriesController, LeadsController],
  providers: [PublicService, LeadSyncService],
  exports: [PublicService, LeadSyncService],
})
export class PublicModule {}
