import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

let nextId = 0;

/**
 * Shared header for DriverNav, ManagerNav and AdminNav. The nav items are projected in;
 * at lg and wider they sit in a row, below lg they collapse behind a menu button.
 */
@Component({
  selector: 'app-nav-shell',
  host: { class: 'block' },
  template: `
    <header
      class="flex items-center justify-between gap-4 border-b border-border bg-card px-4 py-3 text-ink max-lg:flex-wrap sm:px-8"
      (keydown.escape)="onEscape()"
    >
      <span class="flex items-center gap-2.5 font-display text-xl font-bold">
        <span
          class="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-xl text-white before:content-['P']"
          aria-hidden="true"
        ></span>
        ParkEase</span
      >

      <button
        #menuButton
        type="button"
        aria-label="Menu"
        class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:hidden"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="menuId"
        (click)="toggle()"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          class="h-6 w-6"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        >
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <nav
        [id]="menuId"
        class="items-center gap-1 text-sm max-lg:basis-full max-lg:flex-col max-lg:items-stretch lg:flex"
        [class.hidden]="!open()"
        [class.flex]="open()"
        (click)="onNavClick($event)"
      >
        <ng-content />
      </nav>
    </header>
  `,
})
export class NavShell {
  private readonly router = inject(Router);
  private readonly menuButton = viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');

  protected readonly menuId = `app-nav-menu-${nextId++}`;
  protected readonly open = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.open.set(false));
  }

  protected toggle(): void {
    this.open.update((open) => !open);
  }

  protected onEscape(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.menuButton().nativeElement.focus();
  }

  protected onNavClick(event: Event): void {
    if ((event.target as HTMLElement).closest('a, button')) {
      this.open.set(false);
    }
  }
}
