import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NavShell } from '../nav-shell/nav-shell';
import { Icon, IconName } from '../icon/icon';
import { AuthService } from '../../../services/auth.service';

export type ManagerNavTab = 'my-lots' | 'spots' | 'lot-bookings' | 'profile';

interface ManagerNavItem {
  tab: ManagerNavTab;
  icon: IconName;
  label: string;
  route: string;
}

const NAV_ITEMS: ManagerNavItem[] = [
  { tab: 'my-lots', icon: 'lot', label: 'My Lots', route: '/manager/lots' },
  { tab: 'spots', icon: 'grid', label: 'Spots', route: '/manager/spots' },
  { tab: 'lot-bookings', icon: 'calendar', label: 'Lot Bookings', route: '/manager/lot-bookings' },
];

@Component({
  selector: 'app-manager-nav',
  imports: [RouterLink, NavShell, Icon],
  templateUrl: './manager-nav.html',
  styleUrl: './manager-nav.css',
})
export class ManagerNav {
  readonly activeTab = input.required<ManagerNavTab | null>();

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly navItems = NAV_ITEMS;

  protected logOut(): void {
    this.authService.logout();
    void this.router.navigateByUrl('/login');
  }
}
