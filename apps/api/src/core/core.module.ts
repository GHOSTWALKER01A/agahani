import { Global, Module } from '@nestjs/common';
import { PrismaModule } from './database/prisma.module';
import { ActiveSessionCache } from './security/active-session.cache';
import { CryptoService } from './security/crypto.service';
import { CodeService } from './utils/code.service';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [CryptoService, CodeService, ActiveSessionCache],
  exports: [PrismaModule, CryptoService, CodeService, ActiveSessionCache],
})
export class CoreModule {}
