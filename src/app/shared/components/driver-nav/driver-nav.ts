import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NavShell } from '../nav-shell/nav-shell';
import { Icon, IconName } from '../icon/icon';
import { AuthService } from '../../../services/auth.service';

export type DriverNavTab = 'search-lots' | 'my-vehicles' | 'my-bookings' | 'notifications' | 'profile';

interface DriverNavItem {
  tab: DriverNavTab;
  icon: IconName;
  label: string;
  route: string | null;
}

const NAV_ITEMS: DriverNavItem[] = [
  { tab: 'search-lots', icon: 'search', label: 'Search Lots', route: '/lots' },
  { tab: 'my-vehicles', icon: 'car', label: 'My Vehicles', route: '/vehicles' },
  { tab: 'my-bookings', icon: 'ticket', label: 'My Bookings', route: '/bookings' },
  { tab: 'notifications', icon: 'bell', label: 'Notifications', route: '/notifications' },
];

@Component({
  selector: 'app-driver-nav',
  imports: [RouterLink, NavShell, Icon],
  templateUrl: './driver-nav.html',
  styleUrl: './driver-nav.css',
})
export class DriverNav {
  readonly activeTab = input.required<DriverNavTab | null>();

  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly navItems = NAV_ITEMS;

  protected logOut(): void {
    this.authService.logout();
    void this.router.navigateByUrl('/login');
  }
}
