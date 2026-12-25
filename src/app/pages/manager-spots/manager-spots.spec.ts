import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ManagerSpots } from './manager-spots';
import { PARKINGLOT_API } from '../../constants/parkinglot.constants';
import { SPOT_API } from '../../constants/spot.constants';
import { UserRole } from '../../models/auth/user-role.enum';
import { SpotResponse } from '../../models/spot.model';
import { environment } from '../../../environments/environment';
import { SESSION_STORAGE_KEY, storeSession } from '../../testing/session';

const MANAGER_ID = 'mgr-1';
const LOTS_URL = `${environment.apiBaseUrl}${PARKINGLOT_API.byManager(MANAGER_ID)}`;

function spotsUrl(lotId: string): string {
  return `${environment.apiBaseUrl}${SPOT_API.byLot(lotId)}`;
}

/** Unwinds the nested await chains (loadLots -> selectLot -> loadSpots) after a flush. */
async function flushAsync(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
}

function storeManagerSession(): void {
  storeSession(UserRole.Manager, 'token', MANAGER_ID);
}

const LOT_1 = {
  lotId: 'lot-whitefield',
  name: 'Whitefield Central Lot',
  address: '2nd Cross, ITPL Main Rd',
  city: 'Bangalore',
  latitude: 12.9,
  longitude: 77.6,
  totalSpots: 40,
  availableSpots: 38,
  minPricePerHour: 20,
  maxPricePerHour: 50,
  openTime: '06:00:00',
  closeTime: '23:00:00',
  isApproved: true,
  isOpen: true,
  description: null,
  approvalFeedback: null,
  approvedAt: '2026-01-01T00:00:00Z',
  managerId: MANAGER_ID,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const LOT_2 = {
  ...LOT_1,
  lotId: 'lot-shah-rooftop',
  name: 'Shah Rooftop Deck',
  isApproved: false,
};

function makeSpot(overrides: Partial<SpotResponse>): SpotResponse {
  return {
    spotId: 'spot-default',
    lotId: LOT_1.lotId,
    managerId: MANAGER_ID,
    spotNumber: 'A-01',
    floor: 1,
    spotType: 'Standard',
    vehicleType: 'FourWheeler',
    status: 'Available',
    isHandicapped: false,
    isEvCharging: false,
    pricePerHour: 25,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const SPOTS_FLOOR_1_AND_2 = [
  makeSpot({ spotId: 'spot-3', spotNumber: 'B-01', floor: 3, status: 'Occupied' }),
  makeSpot({ spotId: 'spot-1', spotNumber: 'A-01', floor: 1, status: 'Available' }),
  makeSpot({ spotId: 'spot-2', spotNumber: 'A-02', floor: 1, status: 'Reserved' }),
];

describe('ManagerSpots', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      imports: [ManagerSpots],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    storeManagerSession();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function createFixture() {
    const fixture = TestBed.createComponent(ManagerSpots);
    const component = fixture.componentInstance as unknown as {
      lots: ManagerSpots['lots'];
      selectedLotId: ManagerSpots['selectedLotId'];
      spots: ManagerSpots['spots'];
      floors: ManagerSpots['floors'];
      selectedFloor: ManagerSpots['selectedFloor'];
      filteredSpots: ManagerSpots['filteredSpots'];
      selectFloor: ManagerSpots['selectFloor'];
      selectLot: ManagerSpots['selectLot'];
      error: ManagerSpots['error'];
    };
    return { fixture, component };
  }

  it('fetches lots for the logged-in manager, defaults the switcher to the first lot, and loads its spots', async () => {
    const { fixture, component } = createFixture();
    fixture.detectChanges();

    const lotsReq = httpMock.expectOne(LOTS_URL);
    expect(lotsReq.request.method).toBe('GET');
    lotsReq.flush({ success: true, message: null, data: [LOT_1, LOT_2], errors: null });
    await Promise.resolve();

    const spotsReq = httpMock.expectOne(spotsUrl(LOT_1.lotId));
    expect(spotsReq.request.method).toBe('GET');
    spotsReq.flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
    await flushAsync();
    fixture.detectChanges();

    expect(component.selectedLotId()).toBe(LOT_1.lotId);
    expect(component.selectedFloor()).toBe(1);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Whitefield Central Lot');
    expect(text).toContain('A-01');
    const grid = (fixture.nativeElement as HTMLElement).querySelector('[data-spot-grid]')!;
    expect(grid.classList).toContain('grid-cols-4');
    expect(grid.classList).toContain('sm:grid-cols-8');
  });

  it('derives the distinct, sorted floor list from the spots returned for the lot', async () => {
    const { fixture, component } = createFixture();
    fixture.detectChanges();

    httpMock
      .expectOne(LOTS_URL)
      .flush({ success: true, message: null, data: [LOT_1], errors: null });
    await Promise.resolve();

    httpMock
      .expectOne(spotsUrl(LOT_1.lotId))
      .flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
    await Promise.resolve();

    expect(component.floors()).toEqual([1, 3]);
  });

  it('shows the per-floor empty state when the filtered spots array for the selected floor is empty', async () => {
    const { fixture, component } = createFixture();
    fixture.detectChanges();

    httpMock
      .expectOne(LOTS_URL)
      .flush({ success: true, message: null, data: [LOT_1], errors: null });
    await Promise.resolve();

    httpMock
      .expectOne(spotsUrl(LOT_1.lotId))
      .flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
    await flushAsync();
    fixture.detectChanges();

    expect(component.filteredSpots().length).toBeGreaterThan(0);

    // Selecting a floor whose latest fetch contains no matching spots should trigger the empty state,
    // driven off the real filtered-to-zero-length array rather than any mock data.
    component.selectFloor(2);
    httpMock.expectNone(spotsUrl(LOT_1.lotId));
    fixture.detectChanges();

    expect(component.selectedFloor()).toBe(2);
    expect(component.filteredSpots().length).toBe(0);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Floor 2 has no spots yet.');
    expect(text).toContain('+ Add spots to this floor');
    expect(fixture.nativeElement.querySelectorAll('.grid').length).toBe(0);
  });

  it('shows the whole-lot-empty state (no floor tabs) when the lot has zero spots on any floor, and routes to bulk-create', async () => {
    const { fixture, component } = createFixture();
    fixture.detectChanges();

    httpMock
      .expectOne(LOTS_URL)
      .flush({ success: true, message: null, data: [LOT_1], errors: null });
    await Promise.resolve();

    httpMock
      .expectOne(spotsUrl(LOT_1.lotId))
      .flush({ success: true, message: null, data: [], errors: null });
    await flushAsync();
    fixture.detectChanges();

    expect(component.floors()).toEqual([]);
    expect(component.selectedFloor()).toBeNull();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('This lot has no spots yet');
    expect(text).toContain('+ Add single spot');
    expect(text).toContain('+ Bulk create spots');
    expect(text).not.toContain('Floor 1');

    const bulkCreateButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((btn) => btn.textContent?.includes('Bulk create spots'));
    bulkCreateButton?.dispatchEvent(new Event('click'));

    expect(router.navigateByUrl).toHaveBeenCalledWith(`/manager/spots/${LOT_1.lotId}/bulk-create`);
  });

  it('clears the session and redirects to /login on a 401 while loading lots', async () => {
    const { fixture, component } = createFixture();
    fixture.detectChanges();

    httpMock.expectOne(LOTS_URL).flush(null, { status: 401, statusText: 'Unauthorized' });
    await Promise.resolve();

    expect(component.error()).toBe('Your session has expired. Please log in again.');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('a 429 loading lots shows no banner and a neutral Retry that loads again', async () => {
    const { fixture, component } = createFixture();
    fixture.detectChanges();

    httpMock
      .expectOne(LOTS_URL)
      .flush(
        { success: false, message: 'Slow down', data: null, errors: null },
        { status: 429, statusText: 'Too Many Requests' },
      );
    await flushAsync();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(component.error()).toBeNull();
    expect(el.querySelector('.text-red-700')).toBeNull();
    expect(el.textContent).not.toContain('Slow down');
    expect(el.textContent).not.toContain("You don't have any lots yet.");
    expect(el.querySelector('[data-rate-limited]')?.textContent).toContain(
      "Couldn't load this right now.",
    );

    el.querySelector<HTMLButtonElement>('[data-rate-limited] button')!.click();
    httpMock
      .expectOne(LOTS_URL)
      .flush({ success: true, message: null, data: [LOT_1], errors: null });
    await flushAsync();
    httpMock
      .expectOne(spotsUrl(LOT_1.lotId))
      .flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
    await flushAsync();
    fixture.detectChanges();

    expect(el.querySelector('[data-rate-limited]')).toBeNull();
    expect(el.textContent).toContain('A-01');
  });

  it('a first-load 429 on the spots shows a neutral Retry, not the no-spots state or a banner', async () => {
    const { fixture, component } = createFixture();
    fixture.detectChanges();

    httpMock
      .expectOne(LOTS_URL)
      .flush({ success: true, message: null, data: [LOT_1], errors: null });
    await flushAsync();
    httpMock
      .expectOne(spotsUrl(LOT_1.lotId))
      .flush(null, { status: 429, statusText: 'Too Many Requests' });
    await flushAsync();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(component.error()).toBeNull();
    expect(el.textContent).toContain('Whitefield Central Lot');
    expect(el.querySelector('.text-red-700')).toBeNull();
    expect(el.textContent).not.toContain('This lot has no spots yet');
    expect(el.querySelector('[data-rate-limited]')).toBeTruthy();

    el.querySelector<HTMLButtonElement>('[data-rate-limited] button')!.click();
    httpMock
      .expectOne(spotsUrl(LOT_1.lotId))
      .flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
    await flushAsync();
    fixture.detectChanges();

    expect(el.querySelector('[data-rate-limited]')).toBeNull();
    expect(el.textContent).toContain('A-01');
  });

  it('makes one lots request and one spots request on load', async () => {
    const { fixture } = createFixture();
    fixture.detectChanges();

    httpMock
      .expectOne(LOTS_URL)
      .flush({ success: true, message: null, data: [LOT_1], errors: null });
    await flushAsync();
    httpMock
      .expectOne(spotsUrl(LOT_1.lotId))
      .flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
    await flushAsync();
    fixture.detectChanges();

    httpMock.expectNone(LOTS_URL);
    httpMock.expectNone(spotsUrl(LOT_1.lotId));
  });

  it('changing floor makes no request and keeps the spots on screen', async () => {
    const { fixture, component } = createFixture();
    fixture.detectChanges();

    httpMock
      .expectOne(LOTS_URL)
      .flush({ success: true, message: null, data: [LOT_1], errors: null });
    await flushAsync();
    httpMock
      .expectOne(spotsUrl(LOT_1.lotId))
      .flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
    await flushAsync();

    component.selectFloor(3);
    httpMock.expectNone(spotsUrl(LOT_1.lotId));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(component.spots().length).toBe(3);
    expect(component.error()).toBeNull();
    expect(el.querySelector('.text-red-700')).toBeNull();
    expect(el.querySelector('[data-rate-limited]')).toBeNull();
    expect(el.textContent).toContain('B-01');
  });

  it('opens the lot named by ?lotId= in the URL', async () => {
    vi.spyOn(TestBed.inject(ActivatedRoute).snapshot, 'queryParamMap', 'get').mockReturnValue(
      convertToParamMap({ lotId: LOT_2.lotId }),
    );
    const { fixture, component } = createFixture();
    fixture.detectChanges();
    httpMock
      .expectOne(LOTS_URL)
      .flush({ success: true, message: null, data: [LOT_1, LOT_2], errors: null });
    await Promise.resolve();
    httpMock
      .expectOne(spotsUrl(LOT_2.lotId))
      .flush({ success: true, message: null, data: [], errors: null });
    await flushAsync();

    expect(component.selectedLotId()).toBe(LOT_2.lotId);
  });

  describe('switching lots', () => {
    async function openLot1() {
      const ctx = createFixture();
      ctx.fixture.detectChanges();
      httpMock
        .expectOne(LOTS_URL)
        .flush({ success: true, message: null, data: [LOT_1, LOT_2], errors: null });
      await Promise.resolve();
      return ctx;
    }

    it('ignores a slow answer for the lot that is no longer selected', async () => {
      const { component } = await openLot1();
      const slow = httpMock.expectOne(spotsUrl(LOT_1.lotId));

      void component.selectLot(LOT_2.lotId);
      const lot2Spot = makeSpot({ spotId: 'spot-9', lotId: LOT_2.lotId, spotNumber: 'Z-09' });
      httpMock
        .expectOne(spotsUrl(LOT_2.lotId))
        .flush({ success: true, message: null, data: [lot2Spot], errors: null });
      slow.flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
      await flushAsync();

      expect(component.spots()).toEqual([lot2Spot]);
    });

    it('does not keep the old spots or claim the lot is empty when the new lot fails to load', async () => {
      const { fixture, component } = await openLot1();
      httpMock
        .expectOne(spotsUrl(LOT_1.lotId))
        .flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
      await flushAsync();

      void component.selectLot(LOT_2.lotId);
      httpMock
        .expectOne(spotsUrl(LOT_2.lotId))
        .flush(null, { status: 500, statusText: 'Server Error' });
      await flushAsync();
      fixture.detectChanges();

      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(component.spots()).toEqual([]);
      expect(text).toContain("Couldn't load spots for this lot. Please try again.");
      expect(text).not.toContain('This lot has no spots yet');
    });
  });

  it('shows an empty state when the manager has no lots', async () => {
    const { fixture } = createFixture();
    fixture.detectChanges();

    httpMock.expectOne(LOTS_URL).flush({ success: true, message: null, data: [], errors: null });
    await Promise.resolve();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain("You don't have any lots yet.");
    const link = (fixture.nativeElement as HTMLElement).querySelector('[data-no-lots] a');
    expect(link?.getAttribute('href')).toBe('/manager/lots/new');
  });

  describe('menus', () => {
    async function loadPage() {
      const ctx = createFixture();
      ctx.fixture.detectChanges();
      httpMock
        .expectOne(LOTS_URL)
        .flush({ success: true, message: null, data: [LOT_1, LOT_2], errors: null });
      await Promise.resolve();
      httpMock
        .expectOne(spotsUrl(LOT_1.lotId))
        .flush({ success: true, message: null, data: SPOTS_FLOOR_1_AND_2, errors: null });
      await flushAsync();
      ctx.fixture.detectChanges();
      return ctx;
    }

    const root = (fixture: { nativeElement: unknown }) => fixture.nativeElement as HTMLElement;
    const addTrigger = (el: HTMLElement) =>
      Array.from(el.querySelectorAll('button[aria-haspopup]')).find((b) =>
        b.textContent?.includes('Add spots'),
      ) as HTMLButtonElement;
    const lotTrigger = (el: HTMLElement) =>
      Array.from(el.querySelectorAll('button[aria-haspopup]')).find((b) =>
        b.textContent?.includes('Whitefield'),
      ) as HTMLButtonElement;
    const item = (el: HTMLElement, text: string) =>
      Array.from(el.querySelectorAll('[role="menuitem"]')).find((b) =>
        b.textContent?.includes(text),
      ) as HTMLButtonElement;

    it('exposes menu semantics on the triggers and menus', async () => {
      const { fixture } = await loadPage();
      const el = root(fixture);

      expect(addTrigger(el).getAttribute('aria-expanded')).toBe('false');
      addTrigger(el).click();
      fixture.detectChanges();

      expect(addTrigger(el).getAttribute('aria-expanded')).toBe('true');
      expect(el.querySelector('[role="menu"]')).toBeTruthy();
      expect(el.querySelectorAll('[role="menuitem"]').length).toBe(2);
    });

    it('navigates to bulk create for the selected lot from the menu', async () => {
      const { fixture } = await loadPage();
      const el = root(fixture);

      addTrigger(el).click();
      fixture.detectChanges();
      item(el, 'Bulk create spots').click();
      fixture.detectChanges();

      expect(router.navigateByUrl).toHaveBeenCalledWith(
        `/manager/spots/${LOT_1.lotId}/bulk-create`,
      );
      expect(el.querySelector('[role="menu"]')).toBeNull();
    });

    it('marks the single-spot and add-floor controls as not available yet', async () => {
      const { fixture } = await loadPage();
      const el = root(fixture);

      addTrigger(el).click();
      fixture.detectChanges();
      const single = item(el, 'Add single spot');
      single.click();
      fixture.detectChanges();

      expect(single.getAttribute('aria-disabled')).toBe('true');
      expect(single.title).toContain('Coming soon');
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      const floor = Array.from(el.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('+ Add floor'),
      )!;
      expect(floor.getAttribute('aria-disabled')).toBe('true');
      expect(floor.title).toContain('Coming soon');
    });

    it('closes on Escape and returns focus to the trigger', async () => {
      const { fixture } = await loadPage();
      const el = root(fixture);

      addTrigger(el).click();
      fixture.detectChanges();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();

      expect(el.querySelector('[role="menu"]')).toBeNull();
      expect(addTrigger(el).getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(addTrigger(el));
    });

    it('closes the lot menu on an outside click and returns focus to its trigger', async () => {
      const { fixture } = await loadPage();
      const el = root(fixture);

      lotTrigger(el).click();
      fixture.detectChanges();
      expect(el.querySelector('[role="menu"]')).toBeTruthy();
      el.querySelector<HTMLElement>('.fixed.inset-0')!.click();
      fixture.detectChanges();

      expect(el.querySelector('[role="menu"]')).toBeNull();
      expect(document.activeElement).toBe(lotTrigger(el));
    });

    it('shows a friendly message when the network fails', async () => {
      const { fixture, component } = createFixture();
      fixture.detectChanges();

      httpMock
        .expectOne(LOTS_URL)
        .error(new TypeError('Failed to fetch') as unknown as ProgressEvent);
      await Promise.resolve();

      expect(component.error()).toBe(
        "Couldn't reach the server. Check your connection and try again.",
      );
    });
  });
});
