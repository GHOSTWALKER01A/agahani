import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ADMINS, Roles } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { StoresService } from './stores.service';
import { CreateStoreDto, StoreQueryDto, UpdateStoreDto } from './stores.dto';

@ApiTags('stores')
@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get()
  findAll(@Query() query: StoreQueryDto) {
    return this.stores.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.stores.findOne(id);
  }

  @Roles(...ADMINS)
  @Post()
  create(@Body() dto: CreateStoreDto, @CurrentUser() user: AuthUser) {
    return this.stores.create(dto, user);
  }

  @Roles(...ADMINS)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateStoreDto, @CurrentUser() user: AuthUser) {
    return this.stores.update(id, dto, user);
  }

  @Roles(...ADMINS)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.stores.remove(id, user);
  }
}
