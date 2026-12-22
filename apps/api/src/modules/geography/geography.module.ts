import { Module } from '@nestjs/common';
import { GeographyController } from './geography.controller';
import { GeographyLocationsService } from './geography.locations.service';
import { GeographyMapRepository } from './geography.map.repository';
import { GeographyMapService } from './geography.map.service';
import { GeographyParcelsService } from './geography.parcels.service';
import { GeographyRegionsService } from './geography.regions.service';
import { GeographySettingsService } from './geography.settings.service';

@Module({
  controllers: [GeographyController],
  providers: [
    GeographyMapRepository,
    GeographyRegionsService,
    GeographyMapService,
    GeographyLocationsService,
    GeographyParcelsService,
    GeographySettingsService,
  ],
  exports: [
    GeographyRegionsService,
    GeographyMapService,
    GeographyLocationsService,
    GeographyParcelsService,
    GeographySettingsService,
  ],
})
export class GeographyModule {}
