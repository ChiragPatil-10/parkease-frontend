import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { DriverNav } from '../../shared/components/driver-nav/driver-nav';
import { AuthService } from '../../services/auth.service';
import { ParkingLotService } from '../../services/parkinglot.service';
import { LotResponse, NearbyLot } from '../../models/lot.model';
import { LoadRetry } from '../../shared/components/load-retry/load-retry';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { LotMap, MapLot } from '../../shared/components/lot-map/lot-map';

type RadiusKm = 1 | 2 | 5 | 10;

const RADIUS_OPTIONS: RadiusKm[] = [1, 2, 5, 10];
const DEFAULT_RADIUS: RadiusKm = 2;
// Search endpoint caps pageSize at 50; the design has no pagination controls, so one page covers it.
const SEARCH_PAGE_SIZE = 50;
/** Without a limit the browser may wait forever for a position and the page would never leave its loading line. */
const LOCATION_TIMEOUT_MS = 10_000;

function isHttpStatus(err: unknown, ...statuses: number[]): boolean {
  return err instanceof HttpErrorResponse && statuses.includes(err.status);
}

const LOCATION_BLOCKED_HINT =
  "Couldn't get your location. Enable location access for this site in your browser settings, then try again.";

interface Coordinates {
  latitude: number;
  longitude: number;
}

function toMapLot(lot: NearbyLot | LotResponse): MapLot {
  const { lotId, name, latitude, longitude } = lot;
  return { lotId, name, latitude, longitude, label: `₹${lot.minPricePerHour}` };
}

@Component({
  selector: 'app-driver-lots',
  imports: [DriverNav, RouterLink, LoadRetry, Skeleton, LotMap],
  templateUrl: './driver-lots.html',
  styleUrl: './driver-lots.css',
})
export class DriverLots implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly lotService = inject(ParkingLotService);
  private readonly router = inject(Router);

  protected readonly resolvingPermission = signal(true);
  protected readonly locationGranted = signal(false);
  protected readonly locating = signal(false);
  protected readonly locationHint = signal<string | null>(null);
  protected readonly bannerDismissed = signal(false);

  protected readonly radiusOptions = RADIUS_OPTIONS;
  protected readonly selectedRadius = signal<RadiusKm>(DEFAULT_RADIUS);
  protected readonly nearbyLots = signal<NearbyLot[]>([]);
  protected readonly nearbyLoading = signal(false);
  protected readonly nearbyError = signal<string | null>(null);
  /** A 429 on a nearby load with nothing to show yet; the toast explains, the page offers Retry. */
  protected readonly nearbyRateLimited = signal(false);

  protected readonly cityInput = signal('');
  protected readonly searchedCity = signal<string | null>(null);
  protected readonly cityLots = signal<LotResponse[]>([]);
  protected readonly cityLotsCount = signal(0);
  protected readonly searchLoading = signal(false);
  protected readonly searchError = signal<string | null>(null);
  protected readonly emptySearch = signal(false);

  /** The lot under the mouse or keyboard focus in the list; its marker lights up. */
  protected readonly activeLotId = signal<string | null>(null);
  protected readonly here = signal<Coordinates | null>(null);
  protected readonly nearbyOnMap = computed(() => this.nearbyLots().map(toMapLot));
  protected readonly cityOnMap = computed(() => this.cityLots().map(toMapLot));

  private coords: Coordinates | null = null;
  private nearbyRequestId = 0;
  private searchRequestId = 0;

  ngOnInit(): void {
    void this.resolveInitialState();
  }

  private async resolveInitialState(): Promise<void> {
    try {
      const status = await navigator.permissions?.query({ name: 'geolocation' });
      if (status?.state === 'granted') {
        const position = await this.getPosition();
        this.coords = position;
        this.here.set(position);
        this.locationGranted.set(true);
        this.resolvingPermission.set(false);
        await this.loadNearby();
        return;
      }
    } catch {
      // Permissions API unavailable or position lookup failed: fall through to State B.
    }
    this.resolvingPermission.set(false);
  }

  protected async enableLocation(): Promise<void> {
    this.locating.set(true);
    this.locationHint.set(null);
    try {
      this.coords = await this.getPosition();
      this.here.set(this.coords);
    } catch {
      this.locationHint.set(LOCATION_BLOCKED_HINT);
      return;
    } finally {
      this.locating.set(false);
    }
    this.locationGranted.set(true);
    await this.loadNearby();
  }

  /** A marker does the same as its card in the list. */
  protected openLot(lotId: string): void {
    const distanceKm = this.nearbyLots().find((lot) => lot.lotId === lotId)?.distanceKm;
    void this.router.navigate(
      ['/lots', lotId],
      distanceKm === undefined ? {} : { state: { distanceKm } },
    );
  }

  protected retryNearby(): void {
    void this.loadNearby();
  }

  protected dismissBanner(): void {
    this.bannerDismissed.set(true);
  }

  protected selectRadius(radius: RadiusKm): void {
    this.selectedRadius.set(radius);
    void this.loadNearby();
  }

  protected onCityInput(event: Event): void {
    this.cityInput.set((event.target as HTMLInputElement).value);
    this.emptySearch.set(false);
  }

  protected async search(): Promise<void> {
    const city = this.cityInput().trim();
    if (!city) {
      this.emptySearch.set(true);
      return;
    }
    this.emptySearch.set(false);

    const requestId = ++this.searchRequestId;
    this.searchLoading.set(true);
    this.searchError.set(null);

    try {
      const response = await firstValueFrom(this.lotService.searchLots(city, 1, SEARCH_PAGE_SIZE));
      if (requestId !== this.searchRequestId) {
        return;
      }
      this.cityLots.set(response.data?.items ?? []);
      this.cityLotsCount.set(response.data?.totalCount ?? 0);
      this.searchedCity.set(city);
    } catch (err) {
      if (requestId !== this.searchRequestId) {
        return;
      }
      if (isHttpStatus(err, 429)) {
        // The toast explains; the Search button works again and earlier results stay.
        return;
      }
      this.searchError.set(this.resolveErrorMessage(err));
    } finally {
      if (requestId === this.searchRequestId) {
        this.searchLoading.set(false);
      }
    }
  }

  private async loadNearby(): Promise<void> {
    if (!this.coords) {
      return;
    }

    const requestId = ++this.nearbyRequestId;
    this.nearbyLoading.set(true);
    this.nearbyError.set(null);
    this.nearbyRateLimited.set(false);

    try {
      const response = await firstValueFrom(
        this.lotService.getNearbyLots(
          this.coords.latitude,
          this.coords.longitude,
          this.selectedRadius(),
        ),
      );
      if (requestId !== this.nearbyRequestId) {
        return;
      }
      this.nearbyLots.set(response.data ?? []);
    } catch (err) {
      if (requestId !== this.nearbyRequestId) {
        return;
      }
      if (isHttpStatus(err, 429)) {
        // Lots already on screen stay; with none yet the page offers a neutral Retry.
        this.nearbyRateLimited.set(this.nearbyLots().length === 0);
        return;
      }
      this.nearbyError.set(this.resolveErrorMessage(err));
    } finally {
      if (requestId === this.nearbyRequestId) {
        this.nearbyLoading.set(false);
      }
    }
  }

  private getPosition(): Promise<Coordinates> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation unavailable'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) =>
          resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        (error) => reject(error),
        { timeout: LOCATION_TIMEOUT_MS },
      );
    });
  }

  private resolveErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      switch (true) {
        case err.status === 0:
          return "Couldn't reach the server. Check your connection and try again.";
        case err.status === 401:
          this.authService.clearSession();
          void this.router.navigateByUrl('/login');
          return 'Your session has expired. Please log in again.';
        case err.status === 400 || err.status === 422:
          return "That request wasn't valid. Please check your input and try again.";
        case err.status >= 500:
          return 'Something went wrong on our side. Please try again shortly.';
      }
    }
    return "Couldn't load lots. Please try again.";
  }
}
