import { Global, Module } from '@nestjs/common';
import { AgmarknetService } from './agmarknet.service';

@Global()
@Module({
  providers: [AgmarknetService],
  exports: [AgmarknetService],
})
export class AgmarknetModule {}
