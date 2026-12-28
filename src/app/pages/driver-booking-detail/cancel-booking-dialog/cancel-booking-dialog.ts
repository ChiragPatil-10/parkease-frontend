import { Component, input, output } from '@angular/core';
import { DialogBehavior } from '../../driver-my-vehicles/dialog-behavior.directive';

@Component({
  selector: 'app-cancel-booking-dialog',
  imports: [DialogBehavior],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-ink/65 p-4"
      (click)="onBackdropClick($event)"
    >
      <div
        appDialogBehavior
        [returnFocusTo]="opener()"
        (dismiss)="close()"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-booking-title"
        aria-describedby="cancel-booking-body"
        tabindex="-1"
        class="w-full max-w-110 rounded-2xl border-t-8 border-accent bg-card p-7 shadow-2xl outline-none"
      >
        <h2
          id="cancel-booking-title"
          class="font-display text-2xl font-bold tracking-tight text-ink"
        >
          Cancel this booking?
        </h2>
        <div id="cancel-booking-body">
          <p class="mt-2 text-base text-muted">{{ message() }}</p>
          @if (error(); as error) {
            <p role="alert" class="alert alert-error text-red-700 mt-4">
              {{ error }}
            </p>
          }
        </div>
        <div class="mt-6 flex justify-end gap-2.5 max-sm:flex-col-reverse">
          <button
            type="button"
            data-initial-focus
            (click)="close()"
            class="btn btn-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Keep booking
          </button>
          <button
            type="button"
            (click)="confirm()"
            [disabled]="busy()"
            [attr.aria-busy]="busy()"
            class="btn bg-red-700 text-white transition-colors hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{ busy() ? 'Cancelling…' : 'Yes, cancel booking' }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class CancelBookingDialog {
  readonly message = input.required<string>();
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly opener = input<HTMLElement | null>(null);

  readonly closed = output<void>();
  readonly confirmed = output<void>();

  protected close(): void {
    if (!this.busy()) {
      this.closed.emit();
    }
  }

  protected confirm(): void {
    if (!this.busy()) {
      this.confirmed.emit();
    }
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }
}
