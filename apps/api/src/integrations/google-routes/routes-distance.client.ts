import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { haversineKm } from '@agahani/shared';
import type { Env } from '../../core/config/env';

export interface RouteDistanceEstimate {
  distanceKm: number;
  mode: 'ROUTES_API' | 'HAVERSINE';
  cachedUntil: Date | null;
}

/**
 * Estimates road driving distance via Google Routes Distance Matrix v2 when configured,
 * falling back cleanly to 1.25x geodesic Haversine distance.
 */
@Injectable()
export class RoutesDistanceClient {
  constructor(private readonly config: ConfigService<Env, true>) {}

  async estimateDriveDistanceKm(
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number },
  ): Promise<RouteDistanceEstimate> {
    const routesKey = this.config.get('GOOGLE_ROUTES_API_KEY', { infer: true });
    const haversineRoadKm =
      haversineKm(origin.lat, origin.lng, destination.lat, destination.lng) * 1.25;
    const cachedUntil = routesKey ? new Date(Date.now() + 29 * 86_400_000) : null;

    if (!routesKey) {
      return {
        distanceKm: Math.round(haversineRoadKm * 100) / 100,
        mode: 'HAVERSINE',
        cachedUntil: null,
      };
    }

    try {
      const res = await fetch(
        'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': routesKey,
            'X-Goog-FieldMask': 'distanceMeters',
          },
          body: JSON.stringify({
            origins: [
              {
                waypoint: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
              },
            ],
            destinations: [
              {
                waypoint: {
                  location: { latLng: { latitude: destination.lat, longitude: destination.lng } },
                },
              },
            ],
            travelMode: 'DRIVE',
          }),
          signal: AbortSignal.timeout(4000),
        },
      );
      const body = (await res.json()) as { distanceMeters?: number }[];
      if (body[0]?.distanceMeters) {
        return {
          distanceKm: Math.round((body[0].distanceMeters / 1000) * 100) / 100,
          mode: 'ROUTES_API',
          cachedUntil,
        };
      }
    } catch {
      // Keep haversine fallback when Routes API times out or errors
    }

    return {
      distanceKm: Math.round(haversineRoadKm * 100) / 100,
      mode: 'HAVERSINE',
      cachedUntil: null,
    };
  }
}
