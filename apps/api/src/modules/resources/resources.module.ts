import { Module } from '@nestjs/common';
import { ResourcesController } from './resources.controller';
import { ResourcesService } from './resources.service';
import { AgmarknetService } from './agmarknet.service';

@Module({ controllers: [ResourcesController], providers: [ResourcesService, AgmarknetService], exports: [ResourcesService] })
export class ResourcesModule {}
