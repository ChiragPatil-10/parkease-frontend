import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { DriverLots } from './driver-lots';
import { PARKINGLOT_API } from '../../constants/parkinglot.constants';
import { environment } from '../../../environments/environment';

const SESSION_STORAGE_KEY = 'parkease.session';
const NEARBY_URL = `${environment.apiBaseUrl}${PARKINGLOT_API.nearby}`;
const SEARCH_URL = `${environment.apiBaseUrl}${PARKINGLOT_API.search}`;

const POSITION = { coords: { latitude: 12.97, longitude: 77.59 } };

const NEARBY_LOT = {
  lotId: 'lot-1',
  name: 'Whitefield Central Lot',
  address: '2nd Cross, ITPL Main Rd',
  city: 'Bengaluru',
  latitude: 12.97,
  longitude: 77.59,
  availableSpots: 12,
  minPricePerHour: 40,
  maxPricePerHour: 80,
  isOpen: true,
  distanceKm: 0.84,
};

const CITY_LOT = {
  lotId: 'lot-2',
  name: 'Marathahalli Tower Park',
  address: 'Outer Ring Rd',
  city: 'Bengaluru',
  latitude: 12.95,
  longitude: 77.7,
  totalSpots: 20,
  availableSpots: 4,
  minPricePerHour: 35,
  maxPricePerHour: 60,
  openTime: '06:00:00',
  closeTime: '23:00:00',
  isApproved: true,
  isOpen: true,
  description: null,
  approvalFeedback: null,
  approvedAt: null,
  managerId: 'mgr-1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

function envelope<T>(data: T) {
  return { success: true, message: null, data, errors: null };
}

function paged<T>(items: T[], totalCount = items.length) {
  return envelope({ items, totalCount, page: 1, pageSize: 50, totalPages: 1 });
}

function stubPermission(state: string | null): void {
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: state === null ? undefined : { query: vi.fn().mockResolvedValue({ state }) },
  });
}

function stubGeolocation(outcome: 'success' | 'error') {
  const getCurrentPosition = vi.fn((ok: (p: unknown) => void, fail: (e: unknown) => void) => {
    if (outcome === 'success') {
      ok(POSITION);
    } else {
      fail({ code: 1, message: 'denied' });
    }
  });
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  });
  return getCurrentPosition;
}

describe('DriverLots', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, 'stale');
    await TestBed.configureTestingModule({
      imports: [DriverLots],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  interface Internals {
    locationGranted: DriverLots['locationGranted'];
    resolvingPermission: DriverLots['resolvingPermission'];
    selectedRadius: DriverLots['selectedRadius'];
    nearbyLots: DriverLots['nearbyLots'];
    nearbyLoading: DriverLots['nearbyLoading'];
    nearbyError: DriverLots['nearbyError'];
    cityInput: DriverLots['cityInput'];
    cityLots: DriverLots['cityLots'];
    cityLotsCount: DriverLots['cityLotsCount'];
    searchedCity: DriverLots['searchedCity'];
    searchError: DriverLots['searchError'];
    locationHint: DriverLots['locationHint'];
    bannerDismissed: DriverLots['bannerDismissed'];
    selectRadius: DriverLots['selectRadius'];
    enableLocation: DriverLots['enableLocation'];
    dismissBanner: DriverLots['dismissBanner'];
    search: DriverLots['search'];
  }

  function createFixture() {
    const fixture = TestBed.createComponent(DriverLots);
    return { fixture, c: fixture.componentInstance as unknown as Internals };
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 5; i++) {
      await Promise.resolve();
    }
  }

  function nearbyRequest() {
    return vi.waitFor(() => httpMock.expectOne((r) => r.url === NEARBY_URL));
  }

  async function startGranted() {
    stubPermission('granted');
    stubGeolocation('success');
    const ctx = createFixture();
    ctx.fixture.detectChanges();
    return ctx;
  }

  async function startDenied() {
    stubPermission('denied');
    stubGeolocation('error');
    const ctx = createFixture();
    ctx.fixture.detectChanges();
    await settle();
    return ctx;
  }

  describe('initial state', () => {
    it('shows State A and fetches nearby lots when permission is granted', async () => {
      stubPermission('granted');
      const geo = stubGeolocation('success');
      const { fixture, c } = createFixture();
      fixture.detectChanges();

      const req = await nearbyRequest();
      expect(geo).toHaveBeenCalled();
      expect(req.request.params.get('latitude')).toBe('12.97');
      expect(req.request.params.get('longitude')).toBe('77.59');
      expect(req.request.params.get('radiusKm')).toBe('2');
      req.flush(envelope([NEARBY_LOT]));
      await settle();

      expect(c.locationGranted()).toBe(true);
      expect(c.nearbyLots()).toEqual([NEARBY_LOT]);
    });

    it.each(['prompt', 'denied'])(
      'shows State B without geolocating when permission is %s',
      async (state) => {
        stubPermission(state);
        const geo = stubGeolocation('success');
        const { fixture, c } = createFixture();
        fixture.detectChanges();
        await settle();

        expect(c.locationGranted()).toBe(false);
        expect(c.resolvingPermission()).toBe(false);
        expect(geo).not.toHaveBeenCalled();
      },
    );

    it('gives the position lookup a time limit and falls back to State B when it fails', async () => {
      stubPermission('granted');
      const geo = stubGeolocation('error');
      const { fixture, c } = createFixture();
      fixture.detectChanges();
      await settle();

      expect((geo.mock.calls[0] as unknown[])[2]).toEqual({ timeout: 10_000 });
      expect(c.resolvingPermission()).toBe(false);
      expect(c.locationGranted()).toBe(false);
    });

    it('shows State B when the Permissions API is unavailable', async () => {
      stubPermission(null);
      stubGeolocation('success');
      const { fixture, c } = createFixture();
      fixture.detectChanges();
      await settle();

      expect(c.locationGranted()).toBe(false);
      expect(c.resolvingPermission()).toBe(false);
    });
  });

  describe('Enable location', () => {
    it('switches to State A and fetches on success', async () => {
      const { c } = await startDenied();
      stubGeolocation('success');

      const done = c.enableLocation();
      const req = await nearbyRequest();
      req.flush(envelope([NEARBY_LOT]));
      await done;

      expect(c.locationGranted()).toBe(true);
      expect(c.nearbyLots()).toEqual([NEARBY_LOT]);
    });

    it('stays in State B with a settings hint on error', async () => {
      const { c } = await startDenied();

      await c.enableLocation();

      expect(c.locationGranted()).toBe(false);
      expect(c.locationHint()).toContain('browser settings');
    });

    it('Dismiss only hides the banner', async () => {
      const { fixture, c } = await startDenied();

      c.dismissBanner();
      fixture.detectChanges();

      expect(c.bannerDismissed()).toBe(true);
      expect(c.locationGranted()).toBe(false);
      expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Enable location');
    });
  });

  describe('nearby lots', () => {
    it('refetches with the chosen radiusKm when a chip is clicked', async () => {
      const { c } = await startGranted();
      (await nearbyRequest()).flush(envelope([]));
      await settle();

      c.selectRadius(5);
      const req = httpMock.expectOne((r) => r.url === NEARBY_URL);
      expect(req.request.params.get('radiusKm')).toBe('5');
      req.flush(envelope([NEARBY_LOT]));
      await settle();

      expect(c.selectedRadius()).toBe(5);
      expect(c.nearbyLots()).toEqual([NEARBY_LOT]);
    });

    it('shows the empty state when nothing is within the radius', async () => {
      const { fixture } = await startGranted();
      (await nearbyRequest()).flush(envelope([]));
      await settle();
      fixture.detectChanges();

      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('0 open lots nearby');
      expect(text).toContain('No open lots within 2km');
    });

    it('renders the card from the nearby response', async () => {
      const { fixture } = await startGranted();
      (await nearbyRequest()).flush(envelope([NEARBY_LOT]));
      await settle();
      fixture.detectChanges();

      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('1 open lot nearby');
      expect(text).toContain('Whitefield Central Lot');
      expect(text).toContain('0.8 km away');
      expect(text).toContain('₹40/hr');
      expect(text).toContain('Open now');
    });

    it('first-load 429 shows no banner and a neutral Retry that loads again', async () => {
      const { fixture, c } = await startGranted();
      (await nearbyRequest()).flush(null, { status: 429, statusText: 'Too Many Requests' });
      await settle();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(c.nearbyError()).toBeNull();
      expect(c.nearbyLoading()).toBe(false);
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(el.querySelector('[data-rate-limited]')?.textContent).toContain(
        "Couldn't load this right now.",
      );
      expect(el.textContent).not.toContain('No open lots within');
      expect(el.textContent).not.toContain('Too many requests');

      const retry = el.querySelector<HTMLButtonElement>('[data-rate-limited] button');
      retry?.click();
      httpMock.expectOne((r) => r.url === NEARBY_URL).flush(envelope([NEARBY_LOT]));
      await settle();
      fixture.detectChanges();

      expect(el.querySelector('[data-rate-limited]')).toBeNull();
      expect(c.nearbyLots()).toEqual([NEARBY_LOT]);
    });

    it('a 429 on a radius change keeps the lots on screen with no banner or retry state', async () => {
      const { fixture, c } = await startGranted();
      (await nearbyRequest()).flush(envelope([NEARBY_LOT]));
      await settle();

      c.selectRadius(5);
      httpMock
        .expectOne((r) => r.url === NEARBY_URL)
        .flush(null, { status: 429, statusText: 'Too Many Requests' });
      await settle();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(c.nearbyLots()).toEqual([NEARBY_LOT]);
      expect(c.nearbyError()).toBeNull();
      expect(c.nearbyLoading()).toBe(false);
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(el.querySelector('[data-rate-limited]')).toBeNull();
    });

    it.each([
      [500, 'Something went wrong'],
      [422, "wasn't valid"],
      [0, 'reach the server'],
    ])('shows a banner message for status %i', async (status, fragment) => {
      const { c } = await startGranted();
      const req = await nearbyRequest();
      if (status === 0) {
        req.error(new ProgressEvent('error'));
      } else {
        req.flush(null, { status, statusText: 'err' });
      }
      await settle();

      expect(c.nearbyError()).toContain(fragment);
      expect(c.nearbyLoading()).toBe(false);
    });

    it('clears the session and redirects to /login on a 401', async () => {
      await startGranted();
      (await nearbyRequest()).flush(null, { status: 401, statusText: 'Unauthorized' });
      await settle();

      expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    });
  });

  describe('city search', () => {
    it('ignores empty or whitespace-only input', async () => {
      const { c } = await startDenied();
      c.cityInput.set('   ');

      await c.search();

      httpMock.expectNone((r) => r.url === SEARCH_URL);
      expect(c.searchedCity()).toBeNull();
    });

    it('shows a prompt before the first search', async () => {
      const { fixture } = await startDenied();
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        'Search a city to see lots',
      );
    });

    it('sends the trimmed city as typed, page 1, pageSize 50, and reads items and totalCount', async () => {
      const { fixture, c } = await startDenied();
      c.cityInput.set('  Bengaluru ');

      const done = c.search();
      const req = httpMock.expectOne((r) => r.url === SEARCH_URL);
      expect(req.request.params.get('city')).toBe('Bengaluru');
      expect(req.request.params.get('page')).toBe('1');
      expect(req.request.params.get('pageSize')).toBe('50');
      req.flush(paged([CITY_LOT], 12));
      await done;
      fixture.detectChanges();

      expect(c.cityLots()).toEqual([CITY_LOT]);
      expect(c.cityLotsCount()).toBe(12);
      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('12 LOTS IN BENGALURU');
      expect(text).toContain('₹35/hr');
      expect(text).toContain('4 available');
    });

    it('shows one lot per row on phones and stacks the location banner', async () => {
      const { fixture, c } = await startDenied();
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('[data-location-banner]')!.classList).toContain('max-sm:flex-col');

      c.cityInput.set('Bengaluru');
      const done = c.search();
      httpMock.expectOne((r) => r.url === SEARCH_URL).flush(paged([CITY_LOT]));
      await done;
      fixture.detectChanges();

      const grid = el.querySelector('[data-city-lot]')!.parentElement!;
      expect(grid.classList).toContain('grid-cols-1');
      expect(grid.classList).toContain('lg:grid-cols-3');
    });

    it('labels closed lots as Closed, keeps them in the list and leaves open ones unlabelled', async () => {
      const { fixture, c } = await startDenied();
      c.cityInput.set('Bengaluru');

      const done = c.search();
      httpMock
        .expectOne((r) => r.url === SEARCH_URL)
        .flush(paged([CITY_LOT, { ...CITY_LOT, lotId: 'lot-3', name: 'Night Garage', isOpen: false }], 2));
      await done;
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(el.textContent).toContain('2 LOTS IN BENGALURU');
      c.cityLotsCount.set(1);
      fixture.detectChanges();
      expect(el.textContent).toContain('1 LOT IN BENGALURU');
      const cards = Array.from(el.querySelectorAll('[data-city-lot]'));
      expect(cards).toHaveLength(2);
      expect(cards[0].querySelector('[data-closed]')).toBeNull();
      expect(cards[0].textContent).toContain('4 available');
      expect(cards[1].querySelector('[data-closed]')?.textContent?.trim()).toBe('Closed');
      expect(cards[1].textContent).not.toContain('available');
    });

    it('shows an empty state when no lots are found', async () => {
      const { fixture, c } = await startDenied();
      c.cityInput.set('Nowhere');

      const done = c.search();
      httpMock.expectOne((r) => r.url === SEARCH_URL).flush(paged([], 0));
      await done;
      fixture.detectChanges();

      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('0 LOTS IN NOWHERE');
      expect(text).toContain('No lots found for Nowhere');
    });

    it('shows an error banner when the search fails', async () => {
      const { c } = await startDenied();
      c.cityInput.set('Bengaluru');

      const done = c.search();
      httpMock
        .expectOne((r) => r.url === SEARCH_URL)
        .flush(null, { status: 500, statusText: 'Server Error' });
      await done;

      expect(c.searchError()).toContain('Something went wrong');
    });

    it('a 429 on search shows no banner, keeps earlier results and the typed city, and re-enables Search', async () => {
      const { fixture, c } = await startDenied();
      c.cityInput.set('Bengaluru');
      const first = c.search();
      httpMock.expectOne((r) => r.url === SEARCH_URL).flush(paged([CITY_LOT]));
      await first;

      c.cityInput.set('Mysuru');
      const second = c.search();
      httpMock
        .expectOne((r) => r.url === SEARCH_URL)
        .flush(null, { status: 429, statusText: 'Too Many Requests' });
      await second;
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      expect(c.searchError()).toBeNull();
      expect(c.cityLots()).toEqual([CITY_LOT]);
      expect(c.searchedCity()).toBe('Bengaluru');
      expect(c.cityInput()).toBe('Mysuru');
      expect(el.querySelector('[role="alert"]')).toBeNull();
      const searchButton = Array.from(el.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Search',
      );
      expect(searchButton?.disabled).toBe(false);
    });
  });

  describe('lot card links', () => {
    it('State A cards link to /lots/:lotId', async () => {
      const { fixture } = await startGranted();
      (await nearbyRequest()).flush(envelope([NEARBY_LOT]));
      await settle();
      fixture.detectChanges();

      const link = (fixture.nativeElement as HTMLElement).querySelector(
        `a[href="/lots/${NEARBY_LOT.lotId}"]`,
      );
      expect(link).toBeTruthy();
      expect(link?.textContent).toContain('Whitefield Central Lot');
    });

    it('State B cards link to /lots/:lotId', async () => {
      const { fixture, c } = await startDenied();
      c.cityInput.set('Bengaluru');

      const done = c.search();
      httpMock.expectOne((r) => r.url === SEARCH_URL).flush(paged([CITY_LOT]));
      await done;
      fixture.detectChanges();

      expect(
        (fixture.nativeElement as HTMLElement).querySelector(`a[href="/lots/${CITY_LOT.lotId}"]`),
      ).toBeTruthy();
    });
  });

  describe('text fixes', () => {
    it.each([
      [1, '1 open lot nearby'],
      [2, '2 open lots nearby'],
    ])('pluralizes the nearby heading for %i lot(s)', async (count, expected) => {
      stubPermission('granted');
      stubGeolocation('success');
      const { fixture } = createFixture();
      fixture.detectChanges();

      const req = await nearbyRequest();
      req.flush(envelope(Array.from({ length: count }, (_, i) => ({ ...NEARBY_LOT, lotId: `lot-${i}` }))));
      await settle();
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent?.trim()).toBe(
        expected,
      );
    });

    it('shows an inline message and keeps the old results on an empty city search', async () => {
      const { fixture, c } = await startDenied();
      c.cityInput.set('Bengaluru');
      const searching = c.search();
      httpMock.expectOne((r) => r.url === SEARCH_URL).flush(paged([CITY_LOT]));
      await searching;

      c.cityInput.set('   ');
      await c.search();
      fixture.detectChanges();

      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).toContain('Enter a city to search.');
      httpMock.expectNone((r) => r.url === SEARCH_URL);
    });
  });

  describe('small screen layout', () => {
    async function granted(): Promise<HTMLElement> {
      stubPermission('granted');
      stubGeolocation('success');
      const { fixture } = createFixture();
      fixture.detectChanges();
      const req = await nearbyRequest();
      req.flush(envelope([NEARBY_LOT]));
      await settle();
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    }

    it('stacks the map above the results below lg and splits them at lg', async () => {
      const el = await granted();
      const wrapper = el.querySelector('[data-map]')!.parentElement!;
      expect(wrapper.classList).toContain('flex-col');
      expect(wrapper.classList).toContain('lg:flex-row');
    });

    it('gives the map a fixed height on small screens and lets it flex at lg', async () => {
      const map = (await granted()).querySelector('[data-map]')!;
      expect(map.classList).toContain('h-72');
      expect(map.classList).toContain('shrink-0');
      expect(map.classList).toContain('lg:h-auto');
      expect(map.classList).toContain('lg:flex-1');
      expect(map.classList).not.toContain('flex-1');
    });

    it('makes the results full width on small screens and 420px wide only at lg', async () => {
      const aside = (await granted()).querySelector('[data-results]')!;
      expect(aside.classList).toContain('w-full');
      expect(aside.classList).toContain('lg:w-[420px]');
      expect(aside.classList).not.toContain('w-[420px]');
      expect(aside.classList).not.toContain('shrink-0');
      expect(aside.classList).toContain('lg:shrink-0');
    });

    it('keeps the mock map colour', async () => {
      const map = (await granted()).querySelector('[data-map]')!;
      expect(map.classList).toContain('bg-[#ddd8cd]');
    });
  });
});
