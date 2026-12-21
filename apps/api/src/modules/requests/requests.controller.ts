import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { RequestsService } from './requests.service';
import {
  AddRequestCommentDto,
  AssignRequestDto,
  ChangeRequestStatusDto,
  CreateRequestDto,
  RequestQueryDto,
  UpdateRequestDto,
} from './requests.dto';

@ApiTags('requests')
@Controller('requests')
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}

  @Get()
  findAll(@Query() query: RequestQueryDto) {
    return this.requests.findAll(query);
  }

  @Get('counts')
  counts() {
    return this.requests.counts();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.requests.findOne(id);
  }

  @Roles(...WRITERS)
  @Post()
  create(@Body() dto: CreateRequestDto, @CurrentUser() user: AuthUser) {
    return this.requests.create(dto, user);
  }

  @Roles(...WRITERS)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateRequestDto, @CurrentUser() user: AuthUser) {
    return this.requests.update(id, dto, user);
  }

  @Roles(...WRITERS)
  @Post(':id/status')
  changeStatus(
    @Param('id') id: string,
    @Body() dto: ChangeRequestStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requests.changeStatus(id, dto, user);
  }

  @Roles(...WRITERS)
  @Post(':id/assign')
  assign(@Param('id') id: string, @Body() dto: AssignRequestDto, @CurrentUser() user: AuthUser) {
    return this.requests.assign(id, dto, user);
  }

  @Roles(...WRITERS)
  @Post(':id/comments')
  comment(
    @Param('id') id: string,
    @Body() dto: AddRequestCommentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.requests.comment(id, dto, user);
  }
}
