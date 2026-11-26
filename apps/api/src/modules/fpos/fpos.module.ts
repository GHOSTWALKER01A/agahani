import { Module } from '@nestjs/common';
import { FposController } from './fpos.controller';
import { FposService } from './fpos.service';

@Module({ controllers: [FposController], providers: [FposService] })
export class FposModule {}
