import { Module } from '@nestjs/common';
import { ContactController } from './contact.controller';
import { ContactService } from './contact.service';
import { VoiceCallsService } from './voice-calls.service';

@Module({ controllers: [ContactController], providers: [ContactService, VoiceCallsService] })
export class ContactModule {}
