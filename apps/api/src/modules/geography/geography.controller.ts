import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { ADMINS, Roles, WRITERS } from '../../common/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { GeographyService } from './geography.service';
import {
  CaptureLocationDto,
  CreateCollectionPointDto,
  CreateFarmParcelDto,
  CreateMandiDto,
  ImportParcelGeometryDto,
  LookupPhoneQueryDto,
  MapFeaturesQueryDto,
  RegionQueryDto,
  RequestShareLocationDto,
  SubmitPublicLocationDto,
  UpdateDashboardSettingsDto,
} from './geography.dto';

@ApiTags('geography')
@Controller()
export class GeographyController {
  constructor(private readonly geo: GeographyService) {}

  @Get('regions')
  regions(@Query() q: RegionQueryDto) {
    return this.geo.listRegions(q);
  }

  @Roles(...ADMINS)
  @Post('regions/migrate-lgd')
  migrateLgd(@CurrentUser() user: AuthUser) {
    return this.geo.migrateLgdLinks(user);
  }

  @Get('mandis')
  mandis() {
    return this.geo.listMandis();
  }

  @Roles(...ADMINS)
  @Post('mandis')
  createMandi(@Body() dto: CreateMandiDto, @CurrentUser() user: AuthUser) {
    return this.geo.createMandi(dto, user);
  }

  @Get('collection-points')
  collectionPoints() {
    return this.geo.listCollectionPoints();
  }

  @Roles(...ADMINS)
  @Post('collection-points')
  createCollectionPoint(@Body() dto: CreateCollectionPointDto, @CurrentUser() user: AuthUser) {
    return this.geo.createCollectionPoint(dto, user);
  }

  @Get('map/features')
  mapFeatures(@Query() q: MapFeaturesQueryDto, @CurrentUser() user: AuthUser) {
    return this.geo.getMapFeatures(q, user);
  }

  @Roles(...WRITERS)
  @Get('farmers/lookup')
  lookupByPhone(@Query() q: LookupPhoneQueryDto, @CurrentUser() user: AuthUser) {
    return this.geo.lookupFarmerByPhone(q.phone, user);
  }

  @Get('farmers/:id/locations')
  listLocations(@Param('id') id: string) {
    return this.geo.listFarmerLocations(id);
  }

  @Roles(...WRITERS)
  @Post('farmers/:id/locations')
  captureLocation(@Param('id') id: string, @Body() dto: CaptureLocationDto, @CurrentUser() user: AuthUser) {
    return this.geo.captureFarmerLocation(id, dto, user);
  }

  @Roles(...WRITERS)
  @Post('farmers/:id/location-requests')
  requestLocation(@Param('id') id: string, @Body() dto: RequestShareLocationDto, @CurrentUser() user: AuthUser) {
    return this.geo.createShareLocationLink(id, dto, user);
  }

  @Public()
  @Get('public/location/:token')
  inspectPublicLocation(@Param('token') token: string) {
    return this.geo.inspectPublicLocationToken(token);
  }

  @Public()
  @Post('public/location/:token')
  submitPublicLocation(@Param('token') token: string, @Body() dto: SubmitPublicLocationDto) {
    return this.geo.submitPublicLocationToken(token, dto);
  }

  @Get('farmers/:id/parcels')
  listParcels(@Param('id') id: string) {
    return this.geo.listParcels(id);
  }

  @Roles(...WRITERS)
  @Post('farmers/:id/parcels')
  createParcel(@Param('id') id: string, @Body() dto: CreateFarmParcelDto, @CurrentUser() user: AuthUser) {
    return this.geo.createParcel(id, dto, user);
  }

  @Roles(...WRITERS)
  @Post('farmers/:id/parcels/import')
  importParcel(@Param('id') id: string, @Body() dto: ImportParcelGeometryDto, @CurrentUser() user: AuthUser) {
    return this.geo.importParcelGeometry(id, dto, user);
  }

  @Roles(...WRITERS)
  @Patch('farmers/:id/parcels/:parcelId')
  updateParcel(@Param('id') id: string, @Param('parcelId') parcelId: string, @Body() dto: CreateFarmParcelDto, @CurrentUser() user: AuthUser) {
    return this.geo.updateParcel(id, parcelId, dto, user);
  }

  @Roles(...WRITERS)
  @Delete('farmers/:id/parcels/:parcelId')
  deleteParcel(@Param('id') id: string, @Param('parcelId') parcelId: string, @CurrentUser() user: AuthUser) {
    return this.geo.deleteParcel(id, parcelId, user);
  }

  @Get('settings')
  settings() {
    return this.geo.getSettings();
  }

  @Roles(...ADMINS)
  @Patch('settings')
  updateSettings(@Body() dto: UpdateDashboardSettingsDto, @CurrentUser() user: AuthUser) {
    return this.geo.updateSettings(dto, user);
  }
}
