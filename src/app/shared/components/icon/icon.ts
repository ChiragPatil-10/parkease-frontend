import { Component, computed, input } from '@angular/core';

/** Line icons on a 24 by 24 grid, drawn in the text colour. */
const PATHS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  car: 'M4 16v-3.5l2-5.5q.4-1 1.5-1h9q1.1 0 1.5 1l2 5.5V16zM4 12.5h16M6 16v2.5M18 16v2.5M7.5 14.3h1M15.5 14.3h1',
  bike: 'M6 18.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 18.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15.5h6l3-5.5h-5L8 13M15 10l-1-3h-2M15 10l3 5.5',
  ticket:
    'M3.5 6.5h17v3.7a2 2 0 0 0 0 3.6v3.7h-17v-3.7a2 2 0 0 0 0-3.6zM14.5 7v2M14.5 11v2M14.5 15v2',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  users:
    'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19.5a6.5 6.5 0 0 1 13 0M15.5 5a3.3 3.3 0 0 1 0 6.3M18 14.3a6.5 6.5 0 0 1 3.5 5.2',
  logout: 'M14 4H5v16h9M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5',
  lot: 'M4 4h16v16H4zM9.5 17V7.5h3.3a2.9 2.9 0 0 1 0 5.8H9.5',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8 3.5V8M16 3.5V8',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  shield: 'M12 3.5l7.5 3v5q0 6-7.5 9-7.5-3-7.5-9v-5zM8.7 12l2.3 2.3 4.3-4.6',
  pin: 'M12 21s7-6.1 7-11.5a7 7 0 0 0-14 0C5 14.9 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  rupee: 'M7 5h10M7 9.5h10M14 5q0 8.5-7 8.5l7 6',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  mail: 'M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5',
  building: 'M5 20.5V4h9v16.5M14 9h5v11.5M3 20.5h18M8 8h3M8 12h3M8 16h3',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
} as const;

export type IconName = keyof typeof PATHS;

/** Decorative: always put the meaning in text next to it. Size it with a class such as "h-5 w-5". */
@Component({
  selector: 'app-icon',
  host: { class: 'inline-block shrink-0', 'aria-hidden': 'true' },
  template: `
    <svg
      viewBox="0 0 24 24"
      class="h-full w-full"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly path = computed(() => PATHS[this.name()]);
}
