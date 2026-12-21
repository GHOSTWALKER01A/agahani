import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { FposService } from './fpos.service';
import { BulkFpoImportDto, CreateFpoDto, FpoQueryDto, UpdateFpoDto } from './fpos.dto';

@ApiTags('fpos')
@Controller('fpos')
export class FposController {
  constructor(private readonly fpos: FposService) {}

  @Get()
  findAll(@Query() query: FpoQueryDto) {
    return this.fpos.findAll(query);
  }

  @Get('import/template')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="agahani-fpos-import-template.csv"')
  importTemplate() {
    return this.fpos.fpoImportTemplate();
  }

  @Roles(...WRITERS)
  @Post('import/preview')
  previewImport(@Body() dto: BulkFpoImportDto) {
    return this.fpos.previewFpoImport(dto);
  }

  @Roles(...WRITERS)
  @Post('import/commit')
  commitImport(@Body() dto: BulkFpoImportDto, @CurrentUser() user: AuthUser) {
    return this.fpos.commitFpoImport(dto, user);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.fpos.findOne(id);
  }

  @Roles(...WRITERS)
  @Post()
  create(@Body() dto: CreateFpoDto, @CurrentUser() user: AuthUser) {
    return this.fpos.create(dto, user);
  }

  @Roles(...WRITERS)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateFpoDto, @CurrentUser() user: AuthUser) {
    return this.fpos.update(id, dto, user);
  }

  @Roles(...ADMINS)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.fpos.remove(id, user);
  }
}
