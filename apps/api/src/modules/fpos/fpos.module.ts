import { Module } from '@nestjs/common';
import { FposController } from './fpos.controller';
import { FposRepository } from './fpos.repository';
import { FposService } from './fpos.service';

@Module({ controllers: [FposController], providers: [FposRepository, FposService] })
export class FposModule {}
