import { Module } from '@nestjs/common';
import { TravelController } from './travel.controller.js';
import { GeocodingService } from './geocoding.service.js';
import { TravelService } from './travel.service.js';

@Module({ controllers: [TravelController], providers: [TravelService, GeocodingService] })
export class TravelModule {}
