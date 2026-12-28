import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ManagerNav } from '../../shared/components/manager-nav/manager-nav';
import { AuthService } from '../../services/auth.service';
import { ParkingLotService } from '../../services/parkinglot.service';
import { SpotService } from '../../services/spot.service';
import { LotResponse } from '../../models/lot.model';
import { SpotResponse, SpotStatus } from '../../models/spot.model';
import { NETWORK_ERROR_MESSAGE, isNetworkError } from '../../shared/network-error';
import { LoadRetry } from '../../shared/components/load-retry/load-retry';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { Icon } from '../../shared/components/icon/icon';

function isHttpStatus(err: unknown, ...statuses: number[]): boolean {
  return err instanceof HttpErrorResponse && statuses.includes(err.status);
}

interface SpotStatusMeta {
  label: string;
  dotClass: string;
  cardClass: string;
}

const SPOT_STATUS_META: Record<SpotStatus, SpotStatusMeta> = {
  Available: { label: 'Available', dotClass: 'bg-line', cardClass: 'border border-control bg-card' },
  Reserved: { label: 'Reserved', dotClass: 'bg-accent', cardClass: 'bg-accent' },
  Occupied: { label: 'Occupied', dotClass: 'bg-asphalt', cardClass: 'bg-border' },
};

@Component({
  selector: 'app-manager-spots',
  imports: [ManagerNav, NgTemplateOutlet, LoadRetry, RouterLink, Skeleton, Icon],
  templateUrl: './manager-spots.html',
  styleUrl: './manager-spots.css',
  host: { '(document:keydown.escape)': 'onEscape()' },
})
export class ManagerSpots implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly lotService = inject(ParkingLotService);
  private readonly spotService = inject(SpotService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly statusMeta = SPOT_STATUS_META;

  protected readonly lots = signal<LotResponse[]>([]);
  protected readonly selectedLotId = signal<string | null>(null);
  protected readonly selectedLot = computed(
    () => this.lots().find((lot) => lot.lotId === this.selectedLotId()) ?? null,
  );

  protected readonly spots = signal<SpotResponse[]>([]);
  protected readonly floors = computed(() =>
    Array.from(new Set(this.spots().map((spot) => spot.floor))).sort((a, b) => a - b),
  );
  protected readonly selectedFloor = signal<number | null>(null);
  protected readonly filteredSpots = computed(() =>
    this.spots().filter((spot) => spot.floor === this.selectedFloor()),
  );

  protected readonly lotsLoading = signal(false);
  protected readonly spotsLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  /** A 429 with nothing to show yet; the toast explains, the page offers Retry. */
  protected readonly lotsRateLimited = signal(false);
  protected readonly spotsRateLimited = signal(false);

  protected readonly lotMenuOpen = signal(false);
  protected readonly addSpotsMenuOpen = signal(false);

  /** Only the answer to the newest spots request is shown, so a slow lot cannot overwrite the current one. */
  private spotsRequestId = 0;

  private readonly lotTrigger = viewChild<ElementRef<HTMLButtonElement>>('lotTrigger');
  private readonly addSpotsTrigger = viewChild<ElementRef<HTMLButtonElement>>('addSpotsTrigger');

  ngOnInit(): void {
    void this.loadLots();
  }

  protected async loadLots(): Promise<void> {
    const managerId = this.authService.getCurrentUser()?.userId;
    if (!managerId) {
      this.error.set("Couldn't load your lots. Please try again.");
      return;
    }

    this.lotsLoading.set(true);
    this.error.set(null);
    this.lotsRateLimited.set(false);

    try {
      const response = await firstValueFrom(this.lotService.getLotsByManager(managerId));
      const lots = response.data ?? [];
      this.lots.set(lots);
      if (lots.length > 0) {
        // ?lotId= picks the lot (used when returning from bulk create); an unknown id falls back to the first.
        const requestedId = this.route.snapshot.queryParamMap.get('lotId');
        const initial = lots.find((lot) => lot.lotId === requestedId) ?? lots[0];
        await this.selectLot(initial.lotId);
      }
    } catch (err) {
      if (isHttpStatus(err, 429)) {
        this.lotsRateLimited.set(this.lots().length === 0);
      } else {
        this.error.set(this.resolveErrorMessage(err, "Couldn't load your lots. Please try again."));
      }
    } finally {
      this.lotsLoading.set(false);
    }
  }

  protected async selectLot(lotId: string): Promise<void> {
    this.selectedLotId.set(lotId);
    this.selectedFloor.set(null);
    this.closeMenus();
    await this.loadSpots(lotId);
  }

  /** Floors are filtered on the client from the spots already loaded, so no request is made. */
  protected selectFloor(floor: number): void {
    this.selectedFloor.set(floor);
  }

  private async loadSpots(lotId: string): Promise<void> {
    const requestId = ++this.spotsRequestId;
    // The spots on screen belong to the previous lot, so they must not stay if this load fails.
    this.spots.set([]);
    this.spotsLoading.set(true);
    this.error.set(null);
    this.spotsRateLimited.set(false);

    try {
      const response = await firstValueFrom(this.spotService.getSpotsByLot(lotId));
      if (requestId !== this.spotsRequestId) {
        return;
      }
      this.spots.set(response.data ?? []);
      this.selectedFloor.set(this.floors()[0] ?? null);
    } catch (err) {
      if (requestId !== this.spotsRequestId) {
        return;
      }
      if (isHttpStatus(err, 429)) {
        // Nothing to show: a neutral Retry.
        this.spotsRateLimited.set(true);
      } else {
        this.error.set(this.resolveErrorMessage(err, "Couldn't load spots for this lot. Please try again."));
      }
    } finally {
      if (requestId === this.spotsRequestId) {
        this.spotsLoading.set(false);
      }
    }
  }

  protected async retrySpots(): Promise<void> {
    const lotId = this.selectedLotId();
    if (lotId) {
      await this.loadSpots(lotId);
    }
  }

  protected goToBulkCreate(lotId: string): void {
    void this.router.navigateByUrl(`/manager/spots/${lotId}/bulk-create`);
  }

  protected toggleLotMenu(): void {
    this.addSpotsMenuOpen.set(false);
    this.lotMenuOpen.update((open) => !open);
  }

  protected toggleAddSpotsMenu(): void {
    this.lotMenuOpen.set(false);
    this.addSpotsMenuOpen.update((open) => !open);
  }

  protected goToBulkCreateForSelectedLot(): void {
    const lotId = this.selectedLotId();
    this.closeMenus();
    if (lotId) {
      this.goToBulkCreate(lotId);
    }
  }

  protected onEscape(): void {
    if (this.lotMenuOpen() || this.addSpotsMenuOpen()) {
      this.closeMenus();
    }
  }

  /** Closes any open menu and returns focus to the button that opened it. */
  protected closeMenus(): void {
    const trigger = this.lotMenuOpen()
      ? this.lotTrigger()
      : this.addSpotsMenuOpen()
        ? this.addSpotsTrigger()
        : undefined;
    this.lotMenuOpen.set(false);
    this.addSpotsMenuOpen.set(false);
    trigger?.nativeElement.focus();
  }

  private resolveErrorMessage(err: unknown, fallback: string): string {
    if (isNetworkError(err)) {
      return NETWORK_ERROR_MESSAGE;
    }
    if (err instanceof HttpErrorResponse) {
      if (err.status === 401) {
        this.authService.clearSession();
        void this.router.navigateByUrl('/login');
        return 'Your session has expired. Please log in again.';
      }

      const body: unknown = err.error;
      if (
        body &&
        typeof body === 'object' &&
        'message' in body &&
        typeof (body as { message: unknown }).message === 'string'
      ) {
        return (body as { message: string }).message;
      }
    }
    return fallback;
  }
}
