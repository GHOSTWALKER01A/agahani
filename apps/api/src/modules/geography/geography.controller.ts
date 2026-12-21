import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../core/security/decorators/public.decorator';
import { ADMINS, Roles, WRITERS } from '../../core/security/decorators/roles.decorator';
import { CurrentUser, type AuthUser } from '../../core/security/decorators/current-user.decorator';
import { GeographyLocationsService } from './geography.locations.service';
import { GeographyMapService } from './geography.map.service';
import { GeographyParcelsService } from './geography.parcels.service';
import { GeographyRegionsService } from './geography.regions.service';
import { GeographySettingsService } from './geography.settings.service';
import {
  CaptureLocationDto,
  CreateCollectionPointDto,
  CreateFarmParcelDto,
  CreateMandiDto,
  ImportParcelGeometryDto,
  MapFeaturesQueryDto,
  RegionQueryDto,
  RequestShareLocationDto,
  SubmitPublicLocationDto,
  UpdateDashboardSettingsDto,
} from './geography.dto';

@ApiTags('geography')
@Controller()
export class GeographyController {
  constructor(
    private readonly regions: GeographyRegionsService,
    private readonly map: GeographyMapService,
    private readonly locations: GeographyLocationsService,
    private readonly parcels: GeographyParcelsService,
    private readonly settingsSvc: GeographySettingsService,
  ) {}

  @Get('regions')
  listRegions(@Query() q: RegionQueryDto) {
    return this.regions.listRegions(q);
  }

  @Roles(...ADMINS)
  @Post('regions/migrate-lgd')
  migrateLgd(@CurrentUser() user: AuthUser) {
    return this.regions.migrateLgdLinks(user);
  }

  @Get('mandis')
  mandis() {
    return this.regions.listMandis();
  }

  @Roles(...ADMINS)
  @Post('mandis')
  createMandi(@Body() dto: CreateMandiDto, @CurrentUser() user: AuthUser) {
    return this.regions.createMandi(dto, user);
  }

  @Get('collection-points')
  collectionPoints() {
    return this.regions.listCollectionPoints();
  }

  @Roles(...ADMINS)
  @Post('collection-points')
  createCollectionPoint(@Body() dto: CreateCollectionPointDto, @CurrentUser() user: AuthUser) {
    return this.regions.createCollectionPoint(dto, user);
  }

  @Get('map/features')
  mapFeatures(@Query() q: MapFeaturesQueryDto, @CurrentUser() user: AuthUser) {
    return this.map.getMapFeatures(q, user);
  }

  @Get('farmers/:id/locations')
  listLocations(@Param('id') id: string) {
    return this.locations.listFarmerLocations(id);
  }

  @Roles(...WRITERS)
  @Post('farmers/:id/locations')
  captureLocation(
    @Param('id') id: string,
    @Body() dto: CaptureLocationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.locations.captureFarmerLocation(id, dto, user);
  }

  @Roles(...WRITERS)
  @Post('farmers/:id/location-requests')
  requestLocation(
    @Param('id') id: string,
    @Body() dto: RequestShareLocationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.locations.createShareLocationLink(id, dto, user);
  }

  @Public()
  @Get('public/location/:token')
  inspectPublicLocation(@Param('token') token: string) {
    return this.locations.inspectPublicLocationToken(token);
  }

  @Public()
  @Post('public/location/:token')
  submitPublicLocation(@Param('token') token: string, @Body() dto: SubmitPublicLocationDto) {
    return this.locations.submitPublicLocationToken(token, dto);
  }

  @Get('farmers/:id/parcels')
  listParcels(@Param('id') id: string) {
    return this.parcels.listParcels(id);
  }

  @Roles(...WRITERS)
  @Post('farmers/:id/parcels')
  createParcel(
    @Param('id') id: string,
    @Body() dto: CreateFarmParcelDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.parcels.createParcel(id, dto, user);
  }

  @Roles(...WRITERS)
  @Post('farmers/:id/parcels/import')
  importParcel(
    @Param('id') id: string,
    @Body() dto: ImportParcelGeometryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.parcels.importParcelGeometry(id, dto, user);
  }

  @Roles(...WRITERS)
  @Patch('farmers/:id/parcels/:parcelId')
  updateParcel(
    @Param('id') id: string,
    @Param('parcelId') parcelId: string,
    @Body() dto: CreateFarmParcelDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.parcels.updateParcel(id, parcelId, dto, user);
  }

  @Roles(...WRITERS)
  @Delete('farmers/:id/parcels/:parcelId')
  deleteParcel(
    @Param('id') id: string,
    @Param('parcelId') parcelId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.parcels.deleteParcel(id, parcelId, user);
  }

  @Get('settings')
  settings() {
    return this.settingsSvc.getSettings();
  }

  @Roles(...ADMINS)
  @Patch('settings')
  updateSettings(@Body() dto: UpdateDashboardSettingsDto, @CurrentUser() user: AuthUser) {
    return this.settingsSvc.updateSettings(dto, user);
  }
}
