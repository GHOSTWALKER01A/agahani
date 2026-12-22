import { Global, Module } from '@nestjs/common';
import { GoogleSheetsClient } from './google-sheets.client';
import { MsExcelClient } from './ms-excel.client';

@Global()
@Module({
  providers: [GoogleSheetsClient, MsExcelClient],
  exports: [GoogleSheetsClient, MsExcelClient],
})
export class SpreadsheetsModule {}
