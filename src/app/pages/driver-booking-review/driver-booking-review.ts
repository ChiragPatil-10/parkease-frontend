import {
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { ParkingLotService } from '../../services/parkinglot.service';
import { PaymentCheckoutService } from '../../services/payment-checkout.service';
import { PaymentService } from '../../services/payment.service';
import { RazorpayLoader } from '../../services/razorpay-loader.service';
import { SpotService } from '../../services/spot.service';
import { VehicleService } from '../../services/vehicle.service';
import { BookingResponse } from '../../models/booking.model';
import { LotResponse } from '../../models/lot.model';
import { SpotResponse } from '../../models/spot.model';
import { VerifyPaymentRequest } from '../../models/payment.model';
import { VehicleResponse } from '../../models/vehicle/vehicle.model';
import { formatStartTime } from '../driver-lot-detail/driver-lot-detail';
import { formatPlate } from '../driver-my-vehicles/vehicle-format';
import {
  computeAmount,
  formatDuration,
  parseHours,
  toBookingStartTime,
} from './booking-review-format';
import { LoadRetry } from '../../shared/components/load-retry/load-retry';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { Icon } from '../../shared/components/icon/icon';

type View = 'loading' | 'bad-link' | 'spot-taken' | 'load-error' | 'rate-limited' | 'ready';
type Notice =
  | 'payment-failed'
  | 'dismissed'
  | 'error'
  | 'timeout'
  | 'verify-unconfirmed'
  | 'verify-rate-limited'
  | 'verify-rejected'
  | 'verify-cancelled'
  | 'verify-conflict'
  | 'refused';

interface BookingDetail {
  label: string;
  value: string;
  mono?: boolean;
}

const PAYMENT_POLL_INTERVAL_MS = 1000;
const PAYMENT_POLL_WINDOW_SECONDS = 15;
const BOOKING_POLL_INTERVAL_MS = 2000;
const START_LABEL_REFRESH_MS = 30_000;
/** A start computed for an earlier attempt is reused for this long; the backend allows 2 minutes of lateness. */
const START_REUSE_MS = 60_000;
const CREATE_RETRY_DELAY_MS = 1000;
const CREATE_MAX_RETRIES = 3;

const PROCESSING_MESSAGE = /already being processed/i;
/** 409 texts about the retry key itself. They mean nothing to a driver, so the generic error is shown. */
const IDEMPOTENCY_MESSAGE = /idempotency/i;
const SPOT_UNAVAILABLE_MESSAGE = /spot is not available/i;
const CANCELLED_MESSAGE = /cancel/i;

function isHttpStatus(err: unknown, ...statuses: number[]): boolean {
  return err instanceof HttpErrorResponse && statuses.includes(err.status);
}

function serverMessage(err: unknown): string {
  return err instanceof HttpErrorResponse ? (err.error?.message ?? '') : '';
}

function isStillProcessing(err: unknown): boolean {
  return (
    err instanceof HttpErrorResponse &&
    err.status === 409 &&
    PROCESSING_MESSAGE.test(err.error?.message ?? '')
  );
}

@Component({
  selector: 'app-driver-booking-review',
  imports: [RouterLink, LoadRetry, Skeleton, Icon],
  templateUrl: './driver-booking-review.html',
  styleUrl: './driver-booking-review.css',
})
export class DriverBookingReview implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly authService = inject(AuthService);
  private readonly lotService = inject(ParkingLotService);
  private readonly spotService = inject(SpotService);
  private readonly vehicleService = inject(VehicleService);
  private readonly bookingService = inject(BookingService);
  private readonly paymentService = inject(PaymentService);
  private readonly checkoutService = inject(PaymentCheckoutService);
  private readonly razorpay = inject(RazorpayLoader);

  private readonly payButton = viewChild<ElementRef<HTMLButtonElement>>('payButton');

  /** One key per page visit, reused on every retry so the backend never creates a second booking. */
  private readonly idempotencyKey = crypto.randomUUID();

  protected readonly lotId = signal('');
  protected readonly view = signal<View>('loading');
  protected readonly lot = signal<LotResponse | null>(null);
  protected readonly spot = signal<SpotResponse | null>(null);
  protected readonly vehicle = signal<VehicleResponse | null>(null);
  protected readonly hours = signal(1);
  protected readonly startTimeLabel = signal('');

  protected readonly booking = signal<BookingResponse | null>(null);
  protected readonly orderId = signal<string | null>(null);
  protected readonly running = signal(false);
  protected readonly notice = signal<Notice | null>(null);

  /** Key from the payment response; preferred over the environment value. */
  private readonly apiKeyId = signal<string | null>(null);
  /** Set once the order is known and neither the API nor the environment supplied a key. */
  protected readonly keyMissing = signal(false);

  /** Set once Razorpay reports success; from then on Pay must never reopen checkout. */
  protected readonly paid = signal<VerifyPaymentRequest | null>(null);
  protected readonly confirming = signal(false);
  protected readonly noticeMessage = signal('');

  protected readonly amount = computed(() => {
    const spot = this.spot();
    return spot ? computeAmount(spot.pricePerHour, this.hours()) : 0;
  });

  protected readonly details = computed<BookingDetail[]>(() => {
    const lot = this.lot();
    const spot = this.spot();
    const vehicle = this.vehicle();
    if (!lot || !spot || !vehicle) {
      return [];
    }
    return [
      { label: 'Lot', value: lot.name },
      { label: 'Spot', value: `${spot.spotNumber} · ${spot.spotType}`, mono: true },
      { label: 'Vehicle', value: formatPlate(vehicle.plateNumber) },
      { label: 'Start time', value: this.startTimeLabel() },
      { label: 'Duration', value: formatDuration(this.hours()) },
    ];
  });

  /** Payment failed without an order has nothing to retry, so Pay stays off and the banner links back. */
  protected readonly payDisabled = computed(
    () =>
      this.running() ||
      this.paid() !== null ||
      this.keyMissing() ||
      (this.notice() === 'payment-failed' && this.orderId() === null),
  );

  private pollSession = 0;
  private destroyed = false;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private startClock: ReturnType<typeof setInterval> | null = null;
  /** The start sent with the booking request; once set, the label shows exactly this value. */
  private attemptStart: { iso: string; label: string; computedAt: number } | null = null;

  ngOnInit(): void {
    const lotId = this.route.snapshot.paramMap.get('lotId') ?? '';
    this.lotId.set(lotId);
    const query = this.route.snapshot.queryParamMap;
    const spotId = query.get('spotId');
    const vehicleId = query.get('vehicleId');
    const hours = parseHours(query.get('hours'));

    if (!lotId || !spotId || !vehicleId || hours === null) {
      this.view.set('bad-link');
      return;
    }
    this.hours.set(hours);
    this.startLabelClock();
    void this.load(lotId, spotId, vehicleId);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.pollSession++;
    this.stopStartLabelClock();
    this.timers.forEach((id) => clearTimeout(id));
    this.timers.clear();
  }

  protected retryLoad(): void {
    this.ngOnInit();
  }

  /** Continues the pay flow from wherever it stopped: create, wait for the order, then open Razorpay. */
  protected async pay(): Promise<void> {
    if (this.running() || this.view() !== 'ready' || this.paid() !== null || this.keyMissing()) {
      return;
    }
    const spot = this.spot();
    const lot = this.lot();
    const vehicle = this.vehicle();
    if (!spot || !lot || !vehicle) {
      return;
    }

    this.running.set(true);
    this.notice.set(null);

    try {
      let booking = this.booking();
      if (!booking) {
        booking = await this.createBooking(spot, lot, vehicle);
        if (!booking) {
          return;
        }
      }
      if (this.orderId() === null && !(await this.waitForOrder(booking.bookingId))) {
        return;
      }
      await this.openCheckout(booking.bookingId);
    } catch (err) {
      this.handleError(err);
    }
  }

  private async load(lotId: string, spotId: string, vehicleId: string): Promise<void> {
    this.view.set('loading');
    if (!this.attemptStart) {
      this.startTimeLabel.set(formatStartTime(new Date()));
    }
    try {
      const [lotRes, spotRes, vehiclesRes] = await Promise.all([
        firstValueFrom(this.lotService.getLotById(lotId)),
        firstValueFrom(this.spotService.getSpotById(spotId)),
        firstValueFrom(this.vehicleService.getMyVehicles()),
      ]);
      const lot = lotRes.data;
      const spot = spotRes.data;
      const vehicle = (vehiclesRes.data ?? []).find((v) => v.vehicleId === vehicleId);
      if (!lot || !spot || !vehicle || !vehicle.isActive || spot.lotId !== lot.lotId) {
        this.view.set('bad-link');
        return;
      }
      this.lot.set(lot);
      this.spot.set(spot);
      this.vehicle.set(vehicle);
      this.view.set(spot.status === 'Available' ? 'ready' : 'spot-taken');
    } catch (err) {
      if (isHttpStatus(err, 400, 404)) {
        this.view.set('bad-link');
      } else if (isHttpStatus(err, 429)) {
        // Nothing to show yet: the toast explains, the page offers a neutral retry.
        this.view.set('rate-limited');
      } else {
        this.expireSessionIfUnauthorised(err);
        this.view.set('load-error');
      }
    }
  }

  /** Keeps the label in step with the next quarter hour until a booking attempt freezes it. */
  private startLabelClock(): void {
    this.stopStartLabelClock();
    this.startClock = setInterval(() => {
      if (!this.attemptStart) {
        this.startTimeLabel.set(formatStartTime(new Date()));
      }
    }, START_LABEL_REFRESH_MS);
  }

  private stopStartLabelClock(): void {
    if (this.startClock !== null) {
      clearInterval(this.startClock);
      this.startClock = null;
    }
  }

  /**
   * Start time for the create request, computed right before sending. The same value is shown in
   * the label and reused by retries of this attempt, so the body under one idempotency key stays
   * identical. It is recomputed only if it has become older than START_REUSE_MS.
   */
  private startForAttempt(): string {
    const now = Date.now();
    if (!this.attemptStart || now - this.attemptStart.computedAt > START_REUSE_MS) {
      const date = new Date(now);
      this.attemptStart = {
        iso: toBookingStartTime(date),
        label: formatStartTime(date),
        computedAt: now,
      };
    }
    this.startTimeLabel.set(this.attemptStart.label);
    return this.attemptStart.iso;
  }

  private async createBooking(
    spot: SpotResponse,
    lot: LotResponse,
    vehicle: VehicleResponse,
  ): Promise<BookingResponse | null> {
    const request = {
      lotId: lot.lotId,
      spotId: spot.spotId,
      vehicleId: vehicle.vehicleId,
      startTime: this.startForAttempt(),
      totalAmount: this.amount(),
      idempotencyKey: this.idempotencyKey,
    };

    for (let attempt = 0; ; attempt++) {
      try {
        const response = await firstValueFrom(this.bookingService.createBooking(request));
        if (!response.data) {
          throw new Error('Booking response had no data.');
        }
        this.booking.set(response.data);
        return response.data;
      } catch (err) {
        if (!isStillProcessing(err) || attempt >= CREATE_MAX_RETRIES) {
          throw err;
        }
        await this.sleep(CREATE_RETRY_DELAY_MS);
        if (this.destroyed) {
          return null;
        }
      }
    }
  }

  /** Polls payment (1s, up to 15s) and booking (2s) together. Resolves true only when an order is ready. */
  private async waitForOrder(bookingId: string): Promise<boolean> {
    const session = ++this.pollSession;
    const alive = () => !this.destroyed && session === this.pollSession;
    void this.watchBooking(bookingId, alive);

    for (let second = 0; second <= PAYMENT_POLL_WINDOW_SECONDS; second++) {
      if (second > 0) {
        await this.sleep(PAYMENT_POLL_INTERVAL_MS);
      }
      if (!alive()) {
        return false;
      }
      try {
        const payment = (await firstValueFrom(this.paymentService.getPaymentByBooking(bookingId)))
          .data;
        if (!alive()) {
          return false;
        }
        if (payment?.status === 'Captured') {
          // Already paid (for example after a refresh): never reopen Razorpay.
          this.pollSession++;
          this.running.set(false);
          this.router
            .navigate(['/bookings', bookingId, 'payment'], { replaceUrl: true })
            .catch(() => undefined);
          return false;
        }
        if (payment && payment.status !== 'Created') {
          // Failed, Voided, Refunded, RefundFailed or legacy Held: there is nothing to pay.
          this.pollSession++;
          this.finish('payment-failed');
          return false;
        }
        // A Created payment without an order id is still being set up: keep polling like a 404.
        if (payment?.gatewayOrderId) {
          this.pollSession++;
          this.orderId.set(payment.gatewayOrderId);
          this.apiKeyId.set(payment.razorpayKeyId || null);
          if (!this.checkoutKey()) {
            this.keyMissing.set(true);
            this.running.set(false);
            return false;
          }
          return true;
        }
      } catch (err) {
        if (!alive()) {
          return false;
        }
        // A 404 (no payment yet) and a 429 (explained by the toast) both keep this status poll going.
        if (!isHttpStatus(err, 404, 429)) {
          this.pollSession++;
          throw err;
        }
      }
    }

    this.pollSession++;
    this.finish('timeout');
    return false;
  }

  /** A Cancelled booking means the saga released the spot; stop everything and show "spot taken". */
  private async watchBooking(bookingId: string, alive: () => boolean): Promise<void> {
    while (alive()) {
      await this.sleep(BOOKING_POLL_INTERVAL_MS);
      if (!alive()) {
        return;
      }
      try {
        const booking = (await firstValueFrom(this.bookingService.getBookingById(bookingId))).data;
        if (alive() && booking?.status === 'Cancelled') {
          this.pollSession++;
          this.running.set(false);
          this.view.set('spot-taken');
          return;
        }
      } catch {
        // A failed status check is not fatal; the next tick tries again.
      }
    }
  }

  private async openCheckout(bookingId: string): Promise<void> {
    const orderId = this.orderId();
    if (orderId === null) {
      return;
    }
    await this.checkoutService.openCheckout({
      bookingId,
      orderId,
      keyId: this.checkoutKey(),
      isActive: () => !this.destroyed,
      onPaid: (request) => {
        this.paid.set(request);
        void this.verify();
      },
      onDismissed: () => {
        if (this.notice() !== 'payment-failed') {
          this.finish('dismissed');
        }
      },
      onFailed: () => this.finish('payment-failed'),
    });
  }

  private checkoutKey(): string {
    return this.apiKeyId() || this.razorpay.keyId;
  }

  /** Confirms the payment with the backend. Repeats only this call, never booking creation or checkout. */
  protected async verify(): Promise<void> {
    const request = this.paid();
    if (!request || this.confirming()) {
      return;
    }
    this.running.set(true);
    this.confirming.set(true);
    this.notice.set(null);

    try {
      const verified = await this.checkoutService.verify(request, () => !this.destroyed);
      if (!verified) {
        return;
      }
      this.running.set(false);
      this.confirming.set(false);
      this.router
        .navigate(['/bookings', request.bookingId, 'payment'], { replaceUrl: true })
        .catch(() => undefined);
    } catch (err) {
      this.confirming.set(false);
      this.handleVerifyError(err);
    }
  }

  private handleVerifyError(err: unknown): void {
    this.expireSessionIfUnauthorised(err);
    const message = serverMessage(err);
    if (isHttpStatus(err, 409)) {
      if (CANCELLED_MESSAGE.test(message)) {
        this.finish('verify-cancelled');
      } else {
        this.noticeMessage.set(message);
        this.finish('verify-conflict');
      }
    } else if (isHttpStatus(err, 429)) {
      // The global toast explains; the box is calm and Try again repeats only the verify.
      this.finish('verify-rate-limited');
    } else if (isHttpStatus(err, 400, 403, 422)) {
      this.finish('verify-rejected');
    } else {
      this.finish('verify-unconfirmed');
    }
  }

  private finish(notice: Notice): void {
    this.running.set(false);
    this.notice.set(notice);
    if (notice === 'dismissed' || notice === 'payment-failed') {
      afterNextRender(() => this.payButton()?.nativeElement.focus(), { injector: this.injector });
    }
  }

  private handleError(err: unknown): void {
    if (isHttpStatus(err, 429)) {
      // The toast explains. Pay works again; the idempotency key is unchanged, so a later click
      // can never create a second booking, and nothing is resent automatically.
      this.running.set(false);
      return;
    }
    this.expireSessionIfUnauthorised(err);
    if (isHttpStatus(err, 409) && SPOT_UNAVAILABLE_MESSAGE.test(serverMessage(err))) {
      this.running.set(false);
      this.view.set('spot-taken');
      return;
    }
    const refusal = isHttpStatus(err, 409) ? serverMessage(err) : '';
    if (refusal && !IDEMPOTENCY_MESSAGE.test(refusal)) {
      // The server says why (lot closed, vehicle not active...); trying again would not help.
      this.noticeMessage.set(refusal);
      this.finish('refused');
      return;
    }
    // A 503 says what could not be checked and that nothing was booked; the driver can try again.
    this.noticeMessage.set(isHttpStatus(err, 503) ? serverMessage(err) : '');
    this.finish('error');
  }

  private expireSessionIfUnauthorised(err: unknown): void {
    if (isHttpStatus(err, 401)) {
      this.authService.clearSession();
      void this.router.navigateByUrl('/login');
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const id = setTimeout(() => {
        this.timers.delete(id);
        resolve();
      }, ms);
      this.timers.add(id);
    });
  }
}
