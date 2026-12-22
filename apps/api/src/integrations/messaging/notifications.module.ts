import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service';
import { SmsService } from './sms.service';
import { WhatsappService } from './whatsapp.service';

@Global()
@Module({
  providers: [MailService, SmsService, WhatsappService],
  exports: [MailService, SmsService, WhatsappService],
})
export class NotificationsModule {}
