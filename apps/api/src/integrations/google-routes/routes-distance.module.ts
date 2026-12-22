import { Global, Module } from '@nestjs/common';
import { RoutesDistanceClient } from './routes-distance.client';

@Global()
@Module({
  providers: [RoutesDistanceClient],
  exports: [RoutesDistanceClient],
})
export class RoutesDistanceModule {}
