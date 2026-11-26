import { Global, Module } from '@nestjs/common';
import { CryptoService } from './utils/crypto.service';
import { CodeService } from './utils/code.service';

@Global()
@Module({ providers: [CryptoService, CodeService], exports: [CryptoService, CodeService] })
export class CommonModule {}
