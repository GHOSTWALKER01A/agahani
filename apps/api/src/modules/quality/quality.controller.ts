import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { QualityService } from './quality.service';
import {
  ConfirmLabDocumentDto,
  CreateLabDocumentDto,
  CreateLabDto,
  CreateQualityLimitDto,
} from './quality.dto';

@ApiTags('quality')
@Controller()
export class QualityController {
  constructor(private readonly quality: QualityService) {}

  @Get('labs')
  labs() {
    return this.quality.listLabs();
  }

  @Roles(...ADMINS)
  @Post('labs')
  createLab(@Body() dto: CreateLabDto, @CurrentUser() user: AuthUser) {
    return this.quality.createLab(dto, user);
  }

  @Get('quality-limits')
  limits() {
    return this.quality.listQualityLimits();
  }

  @Roles(...ADMINS)
  @Post('quality-limits')
  upsertLimit(@Body() dto: CreateQualityLimitDto, @CurrentUser() user: AuthUser) {
    return this.quality.upsertQualityLimit(dto, user);
  }

  @Roles(...WRITERS)
  @Post('lab-documents')
  uploadLabDoc(@Body() dto: CreateLabDocumentDto, @CurrentUser() user: AuthUser) {
    return this.quality.uploadLabDocument(dto, user);
  }

  @Roles(...WRITERS)
  @Post('lab-documents/:id/confirm')
  confirmLabDoc(
    @Param('id') id: string,
    @Body() dto: ConfirmLabDocumentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.quality.confirmLabDocument(id, dto, user);
  }

  @Get('fpos/:id/quality')
  fpoQuality(@Param('id') id: string) {
    return this.quality.getFpoQuality(id);
  }
}
