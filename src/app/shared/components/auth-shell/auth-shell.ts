import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LotScene } from '../lot-scene/lot-scene';

/** Layout of every page before sign-in: the parking lot with a line of text on one side, the projected form on the other. */
@Component({
  selector: 'app-auth-shell',
  imports: [RouterLink, LotScene],
  host: { class: 'block' },
  template: `
    <main class="grid min-h-screen bg-card max-lg:grid-rows-[auto_1fr] lg:grid-cols-2">
      <div class="relative flex flex-col overflow-hidden bg-ink p-5 text-white sm:p-10 lg:min-h-screen">
        <a
          routerLink="/"
          class="z-10 flex w-fit items-center gap-2.5 rounded font-display text-2xl font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <span
            class="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-xl text-ink"
            aria-hidden="true"
            >P</span
          >
          ParkEase
        </a>
        <p
          class="z-10 mt-5 max-w-md font-display text-xl leading-tight font-semibold sm:text-3xl lg:mt-14 lg:text-4xl"
        >
          {{ tagline() }}
        </p>
        <app-lot-scene class="absolute inset-x-0 bottom-0 hidden h-[58%] lg:flex" />
      </div>

      <div class="flex items-center justify-center px-4 py-10 sm:px-8">
        <div class="w-full max-w-md"><ng-content /></div>
      </div>
    </main>
  `,
})
export class AuthShell {
  readonly tagline = input('Your parking spot is already waiting.');
}
