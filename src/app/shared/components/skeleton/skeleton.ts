import { Component, computed, input } from '@angular/core';

/**
 * Placeholder boxes while a page loads. Give the boxes the size of the real content, so nothing jumps when it
 * arrives. Screen readers hear only the label. Only the color fades, and the global reduced-motion rule stops that.
 */
@Component({
  selector: 'app-skeleton',
  host: { class: 'block', 'aria-busy': 'true' },
  template: `
    <p class="sr-only" role="status">{{ label() }}</p>
    <div [class]="layout()" aria-hidden="true">
      @for (i of boxes(); track i) {
        <div class="flex animate-pulse flex-col justify-center gap-3" [class]="box()" data-skeleton>
          @if (lines()) {
            <span class="h-4 w-2/5 rounded bg-surface"></span>
            <span class="h-4 w-3/4 rounded bg-surface"></span>
          }
        </div>
      }
    </div>
  `,
})
export class Skeleton {
  readonly label = input.required<string>();
  readonly count = input(3);
  /** Classes of the container. */
  readonly layout = input('flex flex-col gap-4');
  /** Classes of one box: size and look. */
  readonly box = input('min-h-28 rounded-2xl border border-border bg-card p-5');
  /** False for plain boxes, such as a grid of spots. */
  readonly lines = input(true);

  protected readonly boxes = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
