import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type NominatimResult = { display_name?: string; address?: { country?: string } };

const MAX_CACHE = 500;

/** Names the place at a GPS position (nearest landmark or address) using OpenStreetMap's Nominatim. */
@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly cache = new Map<string, string | null>();

  constructor(private readonly config: ConfigService) {}

  /** Returns null when the service is unreachable or knows nothing there. */
  async placeName(latitude: number, longitude: number): Promise<string | null> {
    // About 10 m, so the form preview and the save share one lookup.
    const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const base = (this.config.get<string>('GEOCODER_URL') ?? 'https://nominatim.openstreetmap.org').replace(/\/$/, '');
    const url = `${base}/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=${latitude}&lon=${longitude}`;
    try {
      const response = await fetch(url, {
        // Nominatim's usage policy asks for an identifying User-Agent.
        headers: { 'User-Agent': 'CARE-Rwanda-Activity-Dashboard/0.1' },
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = (await response.json()) as NominatimResult;
      const parts = result.display_name?.split(', ') ?? [];
      if (parts.at(-1) === result.address?.country) parts.pop();
      const name = parts.join(', ').slice(0, 300) || null;
      this.remember(key, name);
      return name;
    } catch (error) {
      this.logger.warn(`Reverse geocoding failed: ${(error as Error).message}`);
      return null;
    }
  }

  private remember(key: string, name: string | null) {
    if (this.cache.size >= MAX_CACHE) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, name);
  }
}
