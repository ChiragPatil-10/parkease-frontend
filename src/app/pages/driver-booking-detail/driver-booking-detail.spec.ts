import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { DriverBookingDetail } from './driver-booking-detail';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { RazorpayCheckoutOptions, RazorpayLoader } from '../../services/razorpay-loader.service';

class FakeCheckout {
  static instances: FakeCheckout[] = [];
  constructor(readonly options: RazorpayCheckoutOptions) {
    FakeCheckout.instances.push(this);
  }
  open = vi.fn();
  on = vi.fn();
}

const NOW = new Date('2026-10-24T10:00:00Z');

function envelope<T>(data: T, message: string | null = null) {
  return { success: true, message, data, errors: null };
}

function httpError(status: number, message: string | null = null): Observable<never> {
  return throwError(() => new HttpErrorResponse({ status, error: { message } }));
}

function booking(status: string, extra: Record<string, unknown> = {}) {
  return {
    bookingId: 'bk-1',
    lotId: 'lot-1',
    spotId: 'spot-1',
    vehicleId: 'veh-1',
    startTime: NOW.toISOString(),
    totalAmount: 120,
    status,
    ...extra,
  };
}

function payment(status: string, extra: Record<string, unknown> = {}) {
  return {
    paymentId: 'pay-1',
    bookingId: 'bk-1',
    amount: 120,
    status,
    gatewayOrderId: 'order_Nk3xR9Qp',
    failureReason: 'RAW_GATEWAY_ERROR',
    razorpayKeyId: 'rzp_test_secret',
    paidAt: NOW.toISOString(),
    ...extra,
  };
}

describe('DriverBookingDetail', () => {
  let fixture: ComponentFixture<DriverBookingDetail>;
  let el: HTMLElement;
  let router: Router;
  let auth: AuthService;

  let bookingResult: () => Observable<unknown>;
  let lotResult: () => Observable<unknown>;
  let spotResult: () => Observable<unknown>;
  let vehicleResult: () => Observable<unknown>;
  let paymentResult: () => Observable<unknown>;
  let checkInResult: () => Observable<unknown>;
  let checkOutResult: () => Observable<unknown>;
  let cancelResult: () => Observable<unknown>;
  let verifyResult: () => Observable<unknown>;
  let gets: string[];
  let posts: { path: string; body: unknown }[];

  const count = (path: string) => gets.filter((p) => p === path).length;
  const text = () => el.textContent?.replace(/\s+/g, ' ') ?? '';
  const h1 = () => el.querySelector('h1') as HTMLElement;
  const main = () => el.querySelector('main') as HTMLElement;
  const buttonLabels = () =>
    Array.from(main().querySelectorAll('button, a'))
      .map((n) => n.textContent?.trim())
      .filter((t) => !!t);
  const find = (selector: string, label: string) =>
    Array.from(el.querySelectorAll<HTMLElement>(selector)).find((n) =>
      n.textContent?.includes(label),
    );
  const dialog = () => el.querySelector('[role="dialog"]') as HTMLElement | null;
  const mono = (value: string) =>
    Array.from(el.querySelectorAll('.font-mono')).some((n) => n.textContent?.trim() === value);

  async function flush(ms = 0): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  async function setup(bookingId = 'bk-1'): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [DriverBookingDetail],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ bookingId }) } },
        },
        { provide: RazorpayLoader, useValue: { keyId: 'rzp_env_key', load: () => Promise.resolve(FakeCheckout) } },
        {
          provide: ApiService,
          useValue: {
            get: (path: string) => {
              gets.push(path);
              if (path === '/api/bookings/bk-1') return bookingResult();
              if (path === '/api/v1/lots/lot-1') return lotResult();
              if (path === '/api/v1/spots/spot-1') return spotResult();
              if (path === '/api/vehicles/veh-1') return vehicleResult();
              if (path === '/api/payments/booking/bk-1') return paymentResult();
              return httpError(404);
            },
            post: (path: string, body: unknown) => {
              posts.push({ path, body });
              if (path.endsWith('/checkin')) return checkInResult();
              if (path.endsWith('/checkout')) return checkOutResult();
              if (path === '/api/payments/verify') return verifyResult();
              return cancelResult();
            },
          },
        },
      ],
    }).compileComponents();
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    vi.spyOn(auth, 'clearSession');
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(DriverBookingDetail);
    el = fixture.nativeElement;
    fixture.detectChanges();
    await flush();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    gets = [];
    posts = [];
    bookingResult = () => of(envelope(booking('Confirmed')));
    lotResult = () => of(envelope({ lotId: 'lot-1', name: 'Whitefield Central Lot' }));
    spotResult = () => of(envelope({ spotId: 'spot-1', spotNumber: 'A-02', spotType: 'Standard' }));
    vehicleResult = () => of(envelope({ vehicleId: 'veh-1', plateNumber: 'KA05MJ4471' }));
    paymentResult = () => of(envelope(payment('Captured')));
    checkInResult = () => of(envelope(booking('CheckedIn')));
    checkOutResult = () => of(envelope(booking('CheckedIn')));
    cancelResult = () => of(envelope(booking('Confirmed')));
    verifyResult = () => of(envelope(payment('Captured')));
    FakeCheckout.instances = [];
  });

  afterEach(() => {
    fixture?.destroy();
    vi.useRealTimers();
    document.body.style.overflow = '';
  });

  describe('loading and lookups', () => {
    it('shows the real booking, lot, spot, vehicle and payment', async () => {
      await setup();
      expect(h1().textContent?.trim()).toBe('Whitefield Central Lot');
      expect(el.querySelectorAll('h1').length).toBe(1);
      expect(text()).toContain('Today,');
      expect(text()).toContain('Confirmed');
      expect(mono('A-02 · Standard')).toBe(true);
      expect(mono('KA 05 MJ 4471')).toBe(true);
      expect(mono('₹120')).toBe(true);
      expect(text()).not.toContain('order_Nk3xR9Qp');
      expect(text()).not.toContain('Razorpay order');
      expect(el.querySelector('h2')?.textContent?.trim()).toBe('Payment');
      expect(text()).toContain('Captured - paid');
      expect(text()).toContain('Paid at');
    });

    it('uses the snapshot and makes no lot, spot or vehicle lookups when it is complete', async () => {
      bookingResult = () =>
        of(
          envelope(
            booking('Confirmed', {
              lotName: 'Snapshot Lot',
              spotNumber: 'S-1',
              spotType: 'Large',
              plateNumber: 'KA01AB1234',
            }),
          ),
        );
      await setup();
      expect(h1().textContent?.trim()).toBe('Snapshot Lot');
      expect(mono('S-1 · Large')).toBe(true);
      expect(mono('KA 01 AB 1234')).toBe(true);
      expect(count('/api/v1/lots/lot-1')).toBe(0);
      expect(count('/api/v1/spots/spot-1')).toBe(0);
      expect(count('/api/vehicles/veh-1')).toBe(0);
      expect(count('/api/payments/booking/bk-1')).toBe(1);
    });

    it('looks up only the values the snapshot is missing', async () => {
      bookingResult = () => of(envelope(booking('Confirmed', { lotName: 'Snapshot Lot' })));
      await setup();
      expect(h1().textContent?.trim()).toBe('Snapshot Lot');
      expect(count('/api/v1/lots/lot-1')).toBe(0);
      expect(count('/api/v1/spots/spot-1')).toBe(1);
      expect(count('/api/vehicles/veh-1')).toBe(1);
      expect(mono('A-02 · Standard')).toBe(true);
    });

    it('treats a spot snapshot with a missing type as incomplete', async () => {
      bookingResult = () => of(envelope(booking('Confirmed', { spotNumber: 'S-1' })));
      await setup();
      expect(count('/api/v1/spots/spot-1')).toBe(1);
    });

    it('shows a loading state, not the not-found view, until the booking arrives', async () => {
      const pending = new Subject<unknown>();
      bookingResult = () => pending;
      await setup();
      expect(main().getAttribute('aria-busy')).toBe('true');
      expect(text()).not.toContain('not found');
      pending.next(envelope(booking('Confirmed')));
      pending.complete();
      await flush();
      expect(h1().textContent?.trim()).toBe('Whitefield Central Lot');
    });

    it('falls back to "Your booking" when the lot lookup fails', async () => {
      lotResult = () => httpError(500);
      await setup();
      expect(h1().textContent?.trim()).toBe('Your booking');
      expect(buttonLabels()).toContain('Check in');
    });

    it('shows "Not available" when the spot or vehicle lookup fails', async () => {
      spotResult = () => httpError(404);
      vehicleResult = () => httpError(401);
      await setup();
      expect(text()).toContain('Spot Not available');
      expect(text()).toContain('Vehicle Not available');
      expect(text()).toContain('Captured - paid');
    });

    it('treats a payment 404 as "no payment"', async () => {
      paymentResult = () => httpError(404);
      await setup();
      expect(text()).toContain('No payment taken');
      expect(mono('₹120')).toBe(true);
    });

    it('shows a muted line for other payment errors', async () => {
      paymentResult = () => httpError(500);
      await setup();
      expect(text()).toContain('Payment details are not available right now.');
      expect(text()).not.toContain('No payment taken');
      expect(buttonLabels()).toContain('Check in');
    });

    it('marks My Bookings active (it is now a link to /bookings)', async () => {
      await setup();
      const item = Array.from(el.querySelectorAll('nav > *')).find((n) =>
        n.textContent?.includes('My Bookings'),
      ) as HTMLElement;
      expect(item.tagName).toBe('A');
      expect(item.getAttribute('href')).toBe('/bookings');
      expect(item.classList).toContain('text-ink');
    });
  });

  describe('Pending', () => {
    const pendingBooking = (extra: Record<string, unknown> = {}) =>
      booking('Pending', { paymentDueAt: '2026-10-24T10:10:00Z', createdAt: NOW.toISOString(), ...extra });
    const dueRow = () => el.querySelector('[data-waiting-payment]');

    beforeEach(() => {
      bookingResult = () => of(envelope(pendingBooking()));
      paymentResult = () => of(envelope(payment('Created', { failureReason: null })));
    });

    it('shows the waiting state with a countdown, Pay and Cancel, and never claims success', async () => {
      await setup();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(dueRow()?.textContent).toContain('Waiting for payment');
      expect(el.querySelector('[data-countdown]')?.textContent?.trim()).toBe('Time left to pay: 10:00');
      expect(buttonLabels()).toEqual(['Pay now', 'Cancel booking']);
      expect(text()).not.toContain('Payment successful');
    });

    it('counts down every second and shows "Payment time is up" at the deadline', async () => {
      await setup();
      await flush(65_000);
      expect(el.querySelector('[data-countdown]')?.textContent?.trim()).toBe('Time left to pay: 8:55');

      await flush(9 * 60_000);
      expect(el.querySelector('[data-countdown]')?.textContent?.trim()).toBe('Payment time is up');
      expect((el.querySelector('[data-pay]') as HTMLButtonElement).disabled).toBe(true);
      expect(find('button', 'Cancel booking')).toBeTruthy();
    });

    it('falls back to created time plus 15 minutes when paymentDueAt is missing', async () => {
      bookingResult = () => of(envelope(pendingBooking({ paymentDueAt: null })));
      await setup();
      expect(el.querySelector('[data-countdown]')?.textContent?.trim()).toBe('Time left to pay: 15:00');
    });

    it('goes to the confirming page, with no waiting state, when the payment is really Captured', async () => {
      paymentResult = () => of(envelope(payment('Captured')));
      await setup();
      expect(router.navigate).toHaveBeenCalledWith(['/bookings', 'bk-1', 'payment'], {
        replaceUrl: true,
      });
      expect(buttonLabels()).not.toContain('Pay now');
    });

    it.each(['Confirmed', 'CheckedIn', 'Completed', 'Cancelled'])(
      '%s bookings show no Pay button and no waiting card',
      async (status) => {
        bookingResult = () => of(envelope(booking(status)));
        paymentResult = () => of(envelope(payment('Captured')));
        await setup();
        expect(el.querySelector('[data-pay]')).toBeNull();
        expect(dueRow()).toBeNull();
        expect(text()).not.toContain('Waiting for payment');
      },
    );

    it('Pay re-reads the payment and opens Razorpay on the existing order, with the public key only', async () => {
      await setup();
      (el.querySelector('[data-pay]') as HTMLButtonElement).click();
      await flush();

      expect(FakeCheckout.instances).toHaveLength(1);
      const options = FakeCheckout.instances[0].options;
      expect(options.order_id).toBe('order_Nk3xR9Qp');
      expect(options.key).toBe('rzp_test_secret');
      expect(options.notes).toEqual({ bookingId: 'bk-1' });
      expect(FakeCheckout.instances[0].open).toHaveBeenCalled();
      expect(count('/api/payments/booking/bk-1')).toBe(2);
    });

    it('falls back to the environment key id when the payment has none', async () => {
      paymentResult = () => of(envelope(payment('Created', { razorpayKeyId: null })));
      await setup();
      (el.querySelector('[data-pay]') as HTMLButtonElement).click();
      await flush();
      expect(FakeCheckout.instances[0].options.key).toBe('rzp_env_key');
    });

    it('verifies after Razorpay succeeds and then opens the confirming page', async () => {
      await setup();
      (el.querySelector('[data-pay]') as HTMLButtonElement).click();
      await flush();
      FakeCheckout.instances[0].options.handler({
        razorpay_payment_id: 'pay_abc',
        razorpay_order_id: 'order_Nk3xR9Qp',
        razorpay_signature: 'sig',
      });
      await flush();

      expect(posts).toEqual([
        {
          path: '/api/payments/verify',
          body: {
            bookingId: 'bk-1',
            razorpayPaymentId: 'pay_abc',
            razorpayOrderId: 'order_Nk3xR9Qp',
            razorpaySignature: 'sig',
          },
        },
      ]);
      expect(router.navigate).toHaveBeenCalledWith(['/bookings', 'bk-1', 'payment'], {
        replaceUrl: true,
      });
    });

    async function payUntilRazorpaySucceeds(): Promise<void> {
      (el.querySelector('[data-pay]') as HTMLButtonElement).click();
      await flush();
      FakeCheckout.instances[0].options.handler({
        razorpay_payment_id: 'pay_abc',
        razorpay_order_id: 'order_Nk3xR9Qp',
        razorpay_signature: 'sig',
      });
      await flush();
    }

    it('after Razorpay succeeds but verify fails, Pay retries the verify and never reopens checkout', async () => {
      verifyResult = () => httpError(500);
      await setup();
      await payUntilRazorpaySucceeds();

      expect(el.querySelector('[role="alert"]')?.textContent).toContain('could not confirm');
      const button = el.querySelector('[data-pay]') as HTMLButtonElement;
      expect(button.textContent).toContain('Confirm payment');
      expect(router.navigate).not.toHaveBeenCalled();

      verifyResult = () => of(envelope(payment('Captured')));
      button.click();
      await flush();

      expect(FakeCheckout.instances).toHaveLength(1);
      expect(posts.filter((p) => p.path === '/api/payments/verify')).toHaveLength(2);
      expect(router.navigate).toHaveBeenCalledWith(['/bookings', 'bk-1', 'payment'], {
        replaceUrl: true,
      });
    });

    it('a 429 while verifying shows a calm notice and keeps Confirm payment available', async () => {
      verifyResult = () => httpError(429);
      await setup();
      await payUntilRazorpaySucceeds();

      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(el.querySelector('[data-pay-notice]')?.textContent).toContain('too many requests');
      const button = el.querySelector('[data-pay]') as HTMLButtonElement;
      expect(button.disabled).toBe(false);
      expect(button.textContent).toContain('Confirm payment');
      expect(FakeCheckout.instances).toHaveLength(1);
    });

    it('closing the Razorpay window just re-enables Pay without an error', async () => {
      await setup();
      (el.querySelector('[data-pay]') as HTMLButtonElement).click();
      await flush();
      FakeCheckout.instances[0].options.modal.ondismiss();
      await flush();
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect((el.querySelector('[data-pay]') as HTMLButtonElement).disabled).toBe(false);
    });

    it('shows a message and does not open Razorpay when the order is not ready (404)', async () => {
      await setup();
      paymentResult = () => httpError(404);
      (el.querySelector('[data-pay]') as HTMLButtonElement).click();
      await flush();
      expect(FakeCheckout.instances).toHaveLength(0);
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('not ready yet');
    });

    it('shows a message when the payment can no longer be completed', async () => {
      await setup();
      paymentResult = () => of(envelope(payment('Failed', { gatewayOrderId: '' })));
      (el.querySelector('[data-pay]') as HTMLButtonElement).click();
      await flush();
      expect(FakeCheckout.instances).toHaveLength(0);
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('can no longer be completed');
    });

    it('shows Cancelled on its own once the server cancels the unpaid booking', async () => {
      await setup();
      bookingResult = () => of(envelope(booking('Cancelled', { cancelReason: 'PaymentTimeout' })));
      paymentResult = () => of(envelope(payment('Voided')));
      await flush(10_000);

      expect(dueRow()).toBeNull();
      expect(buttonLabels()).toEqual(['Book again']);
      const calls = count('/api/bookings/bk-1');
      await flush(30_000);
      expect(count('/api/bookings/bk-1')).toBe(calls);
    });

    it('does not refresh under an open cancel dialog', async () => {
      await setup();
      const calls = count('/api/bookings/bk-1');
      (find('button', 'Cancel booking') as HTMLButtonElement).click();
      await flush(30_000);
      expect(count('/api/bookings/bk-1')).toBe(calls);
      expect(dialog()).not.toBeNull();
    });

    it('leaves no timers after destroy while waiting for payment', async () => {
      await setup();
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      fixture.destroy();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('Cancel asks first, and keeping the booking sends nothing', async () => {
      await setup();
      (find('button', 'Cancel booking') as HTMLButtonElement).click();
      await flush();
      expect(dialog()?.textContent).toContain('This booking will be cancelled.');

      (find('button', 'Keep booking') as HTMLButtonElement).click();
      await flush();
      expect(dialog()).toBeNull();
      expect(posts).toEqual([]);
    });

    it('confirming Cancel posts the cancel request and waits for Cancelled', async () => {
      cancelResult = () => of(envelope(pendingBooking()));
      await setup();
      (find('button', 'Cancel booking') as HTMLButtonElement).click();
      await flush();
      (find('button', 'Yes, cancel booking') as HTMLButtonElement).click();
      await flush();
      expect(posts).toEqual([
        { path: '/api/bookings/bk-1/cancel', body: { reason: 'Cancelled by driver' } },
      ]);
      expect(text()).toContain('Cancelling...');

      bookingResult = () => of(envelope(booking('Cancelled', { cancelReason: 'DriverCancelled' })));
      await flush(2000);
      expect(buttonLabels()).toEqual(['Book again']);
      expect(el.querySelector('[data-pay]')).toBeNull();
    });
  });

  describe('views by status', () => {
    it('Confirmed has Check in and Cancel booking', async () => {
      await setup();
      expect(buttonLabels()).toEqual(['Check in', 'Cancel booking']);
    });

    it('CheckedIn has only Check out and the no-cancel note', async () => {
      bookingResult = () => of(envelope(booking('CheckedIn')));
      await setup();
      expect(buttonLabels()).toEqual(['Check out']);
      expect(text()).toContain('Cancelling is not available after check-in.');
      expect(text()).toContain('Checked in');
    });

    it.each([
      ['Completed', 'Completed'],
      ['Cancelled', 'Cancelled'],
      ['NoShow', 'No-show'],
    ])('%s has only Book again, linking to the lot', async (status, label) => {
      bookingResult = () => of(envelope(booking(status)));
      paymentResult = () => of(envelope(payment('Refunded')));
      await setup();
      expect(buttonLabels()).toEqual(['Book again']);
      expect(find('a', 'Book again')?.getAttribute('href')).toBe('/lots/lot-1');
      expect(text()).toContain(label);
    });
  });

  describe('no-show rule', () => {
    const note = () => el.querySelector('[data-no-show-note]')?.textContent?.trim();

    it('tells a driver with a confirmed booking until when they can check in', async () => {
      bookingResult = () =>
        of(envelope(booking('Confirmed', { paidUntil: '2026-10-24T12:00:00Z' })));
      await setup();

      expect(text()).toContain('Paid until');
      expect(note()).toContain('Check in before Today,');
      expect(note()).toContain('is not refunded');
    });

    it('still states the rule for an older booking without a paid-until time', async () => {
      await setup();
      expect(text()).not.toContain('Paid until');
      expect(note()).toContain('Check in before the end of the time you paid for.');
    });

    it('explains a no-show', async () => {
      bookingResult = () => of(envelope(booking('NoShow')));
      await setup();
      expect(note()).toContain('You did not check in during the time you paid for');
    });

    it('says nothing once the driver has checked in', async () => {
      bookingResult = () => of(envelope(booking('CheckedIn')));
      await setup();
      expect(note()).toBeUndefined();
    });
  });

  describe('cancelled status text', () => {
    it.each([
      ['DriverCancelled', 'Cancelled'],
      ['PaymentTimeout', 'Cancelled - payment timed out'],
      ['PaymentFailed', 'Cancelled - payment failed'],
      ['SpotUnavailable', 'Cancelled - spot unavailable'],
      ['Other', 'Cancelled'],
      [null, 'Cancelled'],
    ])('cancelReason %s shows "%s" in the Status row', async (cancelReason, label) => {
      bookingResult = () => of(envelope(booking('Cancelled', { cancelReason })));
      paymentResult = () => of(envelope(payment('Refunded')));
      await setup();
      const status = Array.from(el.querySelectorAll('dt'))
        .find((d) => d.textContent?.trim() === 'Status')
        ?.parentElement?.querySelector('dd');
      expect(status?.textContent?.trim()).toBe(label);
    });
  });

  describe('payment card', () => {
    const cases: [string, string, boolean][] = [
      ['Captured', 'Captured - paid', true],
      ['Held', 'Captured - paid', true],
      ['Created', 'Awaiting payment', false],
      ['Refunded', 'Refunded', true],
      ['RefundFailed', 'Refund pending', true],
      ['Voided', 'No payment taken', false],
      ['Failed', 'Failed', false],
    ];

    it.each(cases)('%s shows "%s"', async (status, pill, hasOrder) => {
      paymentResult = () => of(envelope(payment(status, status === 'Failed' ? { gatewayOrderId: '' } : {})));
      await setup();
      const card = el.querySelector('h2')!.parentElement as HTMLElement;
      expect(card.textContent).toContain(pill);
      expect(card.textContent?.includes('order_Nk3xR9Qp')).toBe(false);
      expect(card.textContent?.includes('Razorpay order')).toBe(false);
      expect(card.textContent?.includes('Paid at')).toBe(hasOrder);
      expect(el.textContent).not.toContain('RAW_GATEWAY_ERROR');
      expect(el.textContent).not.toContain('rzp_test_secret');
    });

    it('Failed shows the fixed reason in red', async () => {
      paymentResult = () => of(envelope(payment('Failed', { gatewayOrderId: '' })));
      await setup();
      const reason = find('dd', "We couldn't set up the payment for this booking.");
      expect(reason?.classList).toContain('text-red-700');
    });

    it('Refunded and RefundFailed show their notes', async () => {
      paymentResult = () => of(envelope(payment('Refunded')));
      await setup();
      expect(text()).toContain('Your payment was refunded.');
    });

    it('RefundFailed shows the red manual-refund note', async () => {
      paymentResult = () => of(envelope(payment('RefundFailed')));
      await setup();
      const note = find('p', 'Support will refund you manually.');
      expect(note?.classList).toContain('text-red-700');
    });
  });

  describe('load errors', () => {
    it.each([404, 403, 401, 400])('%s shows the not-found view without logging out', async (status) => {
      bookingResult = () => httpError(status);
      await setup();
      expect(h1().textContent?.trim()).toBe('Booking not found or not accessible');
      expect(el.querySelector('h2')).toBeNull();
      expect(find('a', 'Back to My Bookings')?.getAttribute('href')).toBe('/bookings');
      expect(text()).not.toContain('Back to parking lots');
      expect(auth.clearSession).not.toHaveBeenCalled();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(count('/api/bookings/bk-1')).toBe(1);
    });

    it('shows not-found without any request when the route has no id', async () => {
      await setup('');
      expect(h1().textContent).toContain('not found');
      expect(gets).toEqual([]);
    });

    it('429 shows no banner and a neutral Retry, then recovers', async () => {
      bookingResult = () => httpError(429);
      await setup();
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(text()).not.toContain('Something went wrong');
      expect(text()).not.toContain('not found');
      expect(el.querySelector('[data-rate-limited]')?.textContent).toContain(
        "Couldn't load this right now.",
      );
      expect(el.querySelectorAll('h1').length).toBe(1);

      bookingResult = () => of(envelope(booking('Confirmed')));
      (find('button', 'Retry') as HTMLButtonElement).click();
      await flush();
      expect(h1().textContent?.trim()).toBe('Whitefield Central Lot');
      expect(el.querySelector('[data-rate-limited]')).toBeNull();
    });

    it.each([0, 500])('%s shows a banner with Try again, then recovers', async (status) => {
      bookingResult = () => httpError(status);
      await setup();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('Try again');
      expect(text()).not.toContain('not found');
      expect(el.querySelectorAll('h1').length).toBe(1);

      bookingResult = () => of(envelope(booking('Confirmed')));
      (find('button', 'Try again') as HTMLButtonElement).click();
      await flush();
      expect(h1().textContent?.trim()).toBe('Whitefield Central Lot');
    });
  });

  describe('check in', () => {
    it('updates the view from the response', async () => {
      await setup();
      (find('button', 'Check in') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(posts).toEqual([{ path: '/api/bookings/bk-1/checkin', body: {} }]);
      expect(buttonLabels()).toEqual(['Check out']);
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Checked in.');
    });

    it('disables the button while running and ignores double clicks', async () => {
      const pending = new Subject<unknown>();
      checkInResult = () => pending;
      await setup();
      const button = find('button', 'Check in') as HTMLButtonElement;
      button.click();
      button.click();
      fixture.detectChanges();
      expect(posts.length).toBe(1);
      expect(button.disabled).toBe(true);
      expect(button.textContent).toContain('Checking in…');
    });

    it('shows the server message on 409 and reloads the booking', async () => {
      checkInResult = () => httpError(409, 'The spot could not be occupied.');
      await setup();
      const before = count('/api/bookings/bk-1');
      (find('button', 'Check in') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain(
        'The spot could not be occupied.',
      );
      expect(count('/api/bookings/bk-1')).toBe(before + 1);
    });

    it('clears the session and goes to login on 401', async () => {
      checkInResult = () => httpError(401);
      await setup();
      (find('button', 'Check in') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(auth.clearSession).toHaveBeenCalled();
      expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
    });

    it('a 429 shows no banner, keeps the booking on screen and keeps the button usable', async () => {
      checkInResult = () => httpError(429);
      await setup();
      (find('button', 'Check in') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(text()).not.toContain('Something went wrong');
      expect(text()).toContain('Whitefield Central Lot');
      const button = find('button', 'Check in') as HTMLButtonElement;
      expect(button.disabled).toBe(false);
      expect(button.textContent).not.toContain('Checking in…');
    });

    it.each([0, 500])('shows a generic banner on %s and keeps the button usable', async (status) => {
      checkInResult = () => httpError(status);
      await setup();
      (find('button', 'Check in') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain(
        'Something went wrong. Please try again.',
      );
      expect((find('button', 'Check in') as HTMLButtonElement).disabled).toBe(false);
    });
  });

  describe('check out', () => {
    beforeEach(() => {
      bookingResult = () => of(envelope(booking('CheckedIn')));
    });

    it('polls every 2 seconds until Completed, then shows the Completed view and focuses the h1', async () => {
      await setup();
      (find('button', 'Check out') as HTMLButtonElement).click();
      await flush();
      expect(posts[0].path).toBe('/api/bookings/bk-1/checkout');
      expect(text()).toContain('Checking out...');
      expect(buttonLabels()).toEqual([]);
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Checking out.');

      const before = count('/api/bookings/bk-1');
      await flush(2000);
      await flush(2000);
      expect(count('/api/bookings/bk-1')).toBe(before + 2);

      bookingResult = () => of(envelope(booking('Completed')));
      await flush(2000);
      expect(buttonLabels()).toEqual(['Book again']);
      expect(text()).not.toContain('Checking out...');
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Booking completed.');
      expect(document.activeElement).toBe(h1());

      const after = count('/api/bookings/bk-1');
      await flush(20_000);
      expect(count('/api/bookings/bk-1')).toBe(after);
    });

    it('stops after 60 seconds and shows the taking-longer line', async () => {
      await setup();
      (find('button', 'Check out') as HTMLButtonElement).click();
      await flush();
      await flush(58_000);
      expect(text()).not.toContain('taking longer than usual');
      await flush(2000);
      expect(text()).toContain('This is taking longer than usual. Please refresh in a moment.');
      const calls = count('/api/bookings/bk-1');
      await flush(30_000);
      expect(count('/api/bookings/bk-1')).toBe(calls);
    });

    it('keeps polling through poll errors', async () => {
      await setup();
      (find('button', 'Check out') as HTMLButtonElement).click();
      await flush();
      bookingResult = () => httpError(503);
      await flush(2000);
      bookingResult = () => of(envelope(booking('Completed')));
      await flush(2000);
      expect(buttonLabels()).toEqual(['Book again']);
    });

    it('a 429 on checkout shows no banner and keeps Check out usable', async () => {
      checkOutResult = () => httpError(429);
      await setup();
      (find('button', 'Check out') as HTMLButtonElement).click();
      await flush();
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect((find('button', 'Check out') as HTMLButtonElement).disabled).toBe(false);
    });

    it('keeps polling through a 429 with no banner', async () => {
      await setup();
      (find('button', 'Check out') as HTMLButtonElement).click();
      await flush();
      bookingResult = () => httpError(429);
      await flush(2000);
      expect(el.querySelector('[role="alert"]')).toBeNull();
      bookingResult = () => of(envelope(booking('Completed')));
      await flush(2000);
      expect(buttonLabels()).toEqual(['Book again']);
    });

    it('401 on checkout clears the session', async () => {
      checkOutResult = () => httpError(401);
      await setup();
      (find('button', 'Check out') as HTMLButtonElement).click();
      await flush();
      expect(auth.clearSession).toHaveBeenCalled();
      expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
    });
  });

  describe('404 on an action', () => {
    const notFoundView = () => h1().textContent?.trim() === 'Booking not found or not accessible';

    it('check in 404 shows the not found view with the back link, not a vague banner', async () => {
      checkInResult = () => httpError(404);
      await setup();
      (find('button', 'Check in') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(notFoundView()).toBe(true);
      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(find('a', 'Back to My Bookings')?.getAttribute('href')).toBe('/bookings');
    });

    it('check out 404 shows the not found view', async () => {
      bookingResult = () => of(envelope(booking('CheckedIn')));
      checkOutResult = () => httpError(404);
      await setup();
      (find('button', 'Check out') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(notFoundView()).toBe(true);
    });

    it('cancel 404 closes the dialog and shows the not found view', async () => {
      cancelResult = () => httpError(404);
      await setup();
      (find('button', 'Cancel booking') as HTMLButtonElement).click();
      await flush();
      (find('button', 'Yes, cancel booking') as HTMLButtonElement).click();
      await flush();

      expect(dialog()).toBeNull();
      expect(notFoundView()).toBe(true);
    });
  });

  describe('cancel', () => {
    async function openDialog(): Promise<HTMLButtonElement> {
      const button = find('button', 'Cancel booking') as HTMLButtonElement;
      button.click();
      await flush();
      return button;
    }

    it('opens an accessible dialog with the refund text', async () => {
      await setup();
      await openDialog();
      const d = dialog()!;
      expect(d.getAttribute('aria-modal')).toBe('true');
      const title = el.querySelector(`#${d.getAttribute('aria-labelledby')}`);
      expect(title?.textContent?.trim()).toBe('Cancel this booking?');
      expect(d.textContent).toContain(
        'Your payment of ₹120 will be refunded to your original payment method.',
      );
      expect(d.textContent).toContain('Keep booking');
      expect(d.contains(document.activeElement)).toBe(true);
    });

    it('uses the plain text when the payment is not Captured or Held', async () => {
      paymentResult = () => httpError(404);
      await setup();
      await openDialog();
      expect(dialog()!.textContent).toContain('This booking will be cancelled.');
      expect(dialog()!.textContent).not.toContain('refunded');
    });

    it('Escape closes it and focus returns to the Cancel button', async () => {
      await setup();
      const button = await openDialog();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await flush();
      expect(dialog()).toBeNull();
      expect(document.activeElement).toBe(button);
      expect(posts.length).toBe(0);
    });

    it('Keep booking closes it', async () => {
      await setup();
      await openDialog();
      (find('[role="dialog"] button', 'Keep booking') as HTMLButtonElement).click();
      await flush();
      expect(dialog()).toBeNull();
      expect(posts.length).toBe(0);
    });

    it('confirm sends the fixed reason, then polls until Cancelled', async () => {
      await setup();
      await openDialog();
      (find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement).click();
      await flush();
      expect(posts).toEqual([
        { path: '/api/bookings/bk-1/cancel', body: { reason: 'Cancelled by driver' } },
      ]);
      expect(dialog()).toBeNull();
      expect(text()).toContain('Cancelling...');
      expect(buttonLabels()).toEqual([]);
      expect(el.querySelector('[role="status"]')?.textContent).toContain(
        'Cancellation in progress.',
      );

      paymentResult = () => of(envelope(payment('Refunded')));
      bookingResult = () => of(envelope(booking('Cancelled')));
      await flush(2000);
      expect(buttonLabels()).toEqual(['Book again']);
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Booking cancelled.');
      expect(document.activeElement).toBe(h1());
    });

    it('stops polling after 60 seconds with the taking-longer line', async () => {
      await setup();
      await openDialog();
      (find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement).click();
      await flush();
      await flush(60_000);
      expect(text()).toContain('This is taking longer than usual. Please refresh in a moment.');
      const calls = count('/api/bookings/bk-1');
      await flush(20_000);
      expect(count('/api/bookings/bk-1')).toBe(calls);
    });

    it('sends only one request on a double click and disables the buttons', async () => {
      const pending = new Subject<unknown>();
      cancelResult = () => pending;
      await setup();
      await openDialog();
      const confirm = find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement;
      confirm.click();
      confirm.click();
      fixture.detectChanges();
      expect(posts.length).toBe(1);
      expect(confirm.disabled).toBe(true);
      expect(confirm.textContent).toContain('Cancelling…');
    });

    it('409 shows the message inside the dialog and reloads the booking', async () => {
      cancelResult = () => httpError(409, 'Cannot cancel after check-in.');
      await setup();
      const before = count('/api/bookings/bk-1');
      await openDialog();
      (find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(dialog()!.querySelector('[role="alert"]')?.textContent).toContain(
        'Cannot cancel after check-in.',
      );
      expect(count('/api/bookings/bk-1')).toBe(before + 1);
    });

    it('401 clears the session', async () => {
      cancelResult = () => httpError(401);
      await setup();
      await openDialog();
      (find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(auth.clearSession).toHaveBeenCalled();
      expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
    });

    it('a 429 shows no message, keeps the dialog open and enables its buttons again', async () => {
      cancelResult = () => httpError(429);
      await setup();
      await openDialog();
      (find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(dialog()).not.toBeNull();
      expect(dialog()!.querySelector('[role="alert"]')).toBeNull();
      expect(dialog()!.textContent).not.toContain('Something went wrong');
      const confirm = find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement;
      expect(confirm.disabled).toBe(false);
      expect(confirm.textContent).not.toContain('Cancelling…');
    });

    it('a 500 keeps the dialog open with a usable button', async () => {
      cancelResult = () => httpError(500);
      await setup();
      await openDialog();
      (find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(dialog()!.querySelector('[role="alert"]')?.textContent).toContain(
        'Something went wrong. Please try again.',
      );
      expect((find('[role="dialog"] button', 'Yes, cancel booking') as HTMLButtonElement).disabled).toBe(
        false,
      );
    });
  });

  describe('refund catch-up', () => {
    beforeEach(() => {
      bookingResult = () => of(envelope(booking('Cancelled')));
      paymentResult = () => of(envelope(payment('Captured')));
    });

    it('re-fetches the payment every 3 seconds, at most 10 times', async () => {
      await setup();
      expect(count('/api/payments/booking/bk-1')).toBe(1);
      await flush(3000);
      expect(count('/api/payments/booking/bk-1')).toBe(2);
      await flush(60_000);
      expect(count('/api/payments/booking/bk-1')).toBe(11);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('stops as soon as the status changes', async () => {
      await setup();
      paymentResult = () => of(envelope(payment('Refunded')));
      await flush(3000);
      expect(text()).toContain('Refunded');
      expect(text()).toContain('Your payment was refunded.');
      await flush(30_000);
      expect(count('/api/payments/booking/bk-1')).toBe(2);
    });

    it('does not poll when the payment is already settled', async () => {
      paymentResult = () => of(envelope(payment('Refunded')));
      await setup();
      await flush(30_000);
      expect(count('/api/payments/booking/bk-1')).toBe(1);
    });

    it('stops on destroy', async () => {
      await setup();
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      fixture.destroy();
      expect(vi.getTimerCount()).toBe(0);
      const calls = count('/api/payments/booking/bk-1');
      await vi.advanceTimersByTimeAsync(60_000);
      expect(count('/api/payments/booking/bk-1')).toBe(calls);
    });
  });

  describe('cleanup', () => {
    it('leaves no timers after destroy while polling', async () => {
      bookingResult = () => of(envelope(booking('CheckedIn')));
      await setup();
      (find('button', 'Check out') as HTMLButtonElement).click();
      await flush();
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      fixture.destroy();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it('has a hidden polite status region', async () => {
    await setup();
    const status = el.querySelector('[role="status"]');
    expect(status?.classList).toContain('sr-only');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(h1().getAttribute('tabindex')).toBe('-1');
  });
});
