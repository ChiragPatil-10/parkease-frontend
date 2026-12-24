import { Component, input, output } from '@angular/core';
import { DialogBehavior } from '../dialog-behavior.directive';

@Component({
  selector: 'app-delete-vehicle-dialog',
  imports: [DialogBehavior],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      (click)="onBackdropClick($event)"
    >
      <div
        appDialogBehavior
        [returnFocusTo]="opener()"
        (dismiss)="closed.emit()"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-vehicle-title"
        aria-describedby="delete-vehicle-body"
        tabindex="-1"
        class="w-full max-w-110 rounded-2xl bg-card p-7 shadow-2xl outline-none"
      >
        <div
          aria-hidden="true"
          class="flex size-11 items-center justify-center rounded-full bg-red-50 text-lg font-semibold text-red-700"
        >
          !
        </div>
        <h2 id="delete-vehicle-title" class="mt-4 text-xl font-bold text-ink">
          {{ refusal() ? "This vehicle can't be deleted yet" : 'Delete this vehicle?' }}
        </h2>
        <div id="delete-vehicle-body">
          <p class="mt-2 text-sm text-muted">
            <span class="font-medium text-ink">{{ plate() }}</span>
            ({{ name() }}) {{ refusal() ? 'was not deleted.' : 'will be removed from your account.' }}
          </p>
          @if (refusal(); as refusal) {
            <p
              role="alert"
              class="mt-4 rounded-lg border border-accent bg-amber-50 px-4 py-3 text-sm text-ink"
            >
              {{ refusal }}
            </p>
          }
          @if (error(); as error) {
            <p
              role="alert"
              class="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700"
            >
              {{ error }}
            </p>
          }
        </div>
        <div class="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            data-initial-focus
            (click)="closed.emit()"
            class="rounded-lg border border-border bg-card px-5 py-2.5 text-sm text-ink"
          >
            {{ refusal() ? 'Close' : 'Cancel' }}
          </button>
          @if (!refusal()) {
          <button
            type="button"
            (click)="confirmed.emit()"
            [disabled]="busy()"
            class="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{ busy() ? 'Deleting…' : 'Delete' }}
          </button>
          }
        </div>
      </div>
    </div>
  `,
})
export class DeleteVehicleDialog {
  readonly plate = input.required<string>();
  readonly name = input.required<string>();
  /** Why the backend refused: the vehicle has an active booking, so there is nothing left to confirm. */
  readonly refusal = input<string | null>(null);
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly opener = input<HTMLElement | null>(null);

  readonly closed = output<void>();
  readonly confirmed = output<void>();

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closed.emit();
    }
  }
}
