import { Component, computed, input } from '@angular/core';

const PAINT = ['#e9e6e0', '#b8402f', '#6f7d8a', '#1f4e79', '#c9c4ba', '#56616b'];

/** A parked car seen from above. The same seed (such as a spot id) always gives the same paint. Decorative. */
@Component({
  selector: 'app-car',
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="-34 -62 68 126" class="mx-auto h-full max-w-full">
      <rect x="-27" y="-54" width="58" height="114" rx="17" fill="#000" opacity=".3" />
      <rect x="-29" y="-58" width="58" height="114" rx="17" [attr.fill]="paint()" />
      <rect x="-29" y="-58" width="12" height="114" rx="8" fill="#fff" opacity=".16" />
      <path d="M-22-24Q0-36 22-24L18-7H-18z" fill="#1c2126" />
      <path d="M-18 28H18L21 41Q0 48-21 41z" fill="#1c2126" />
      <rect x="-18" y="-5" width="36" height="31" rx="5" opacity=".14" />
      <rect x="-24" y="-56" width="12" height="6" rx="3" fill="#fff4cf" />
      <rect x="12" y="-56" width="12" height="6" rx="3" fill="#fff4cf" />
    </svg>
  `,
})
export class Car {
  readonly seed = input('');
  protected readonly paint = computed(() => {
    let sum = 0;
    for (const char of this.seed()) sum = (sum * 31 + char.charCodeAt(0)) >>> 0;
    return PAINT[sum % PAINT.length];
  });
}
