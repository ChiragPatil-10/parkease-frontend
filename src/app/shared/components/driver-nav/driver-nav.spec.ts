import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { DriverNav, DriverNavTab } from './driver-nav';

describe('DriverNav items', () => {
  function render(tab: DriverNavTab): HTMLElement {
    TestBed.configureTestingModule({
      imports: [DriverNav],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(DriverNav);
    fixture.componentRef.setInput('activeTab', tab);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  const item = (el: HTMLElement, label: string) =>
    Array.from(el.querySelectorAll<HTMLElement>('nav > *')).find(
      (n) => n.textContent?.trim() === label,
    ) as HTMLElement;

  it('makes My Bookings a link to /bookings', () => {
    const link = item(render('search-lots'), 'My Bookings');
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('/bookings');
  });

  it('styles My Bookings as active only on that tab', () => {
    expect(item(render('my-bookings'), 'My Bookings').classList).toContain('text-ink');
    TestBed.resetTestingModule();
    const other = item(render('my-vehicles'), 'My Bookings');
    expect(other.classList).toContain('text-white/85');
    expect(other.classList).not.toContain('font-semibold');
  });

  it('makes Notifications a link to /notifications, active only on that tab', () => {
    const link = item(render('my-bookings'), 'Notifications');
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('/notifications');
    expect(link.classList).toContain('text-white/85');
    TestBed.resetTestingModule();
    expect(item(render('notifications'), 'Notifications').classList).toContain('text-ink');
  });

  it('puts Profile just before Log out, linking to /profile', () => {
    const el = render('profile');
    const items = Array.from(el.querySelectorAll<HTMLElement>('nav > *'));
    const profile = items[items.length - 2];
    expect(profile.textContent?.trim()).toBe('Profile');
    expect(profile.getAttribute('href')).toBe('/profile');
    expect(profile.classList).toContain('text-ink');
    expect(items[items.length - 1].textContent?.trim()).toBe('Log out');
  });

  it('styles Profile as muted on other tabs', () => {
    expect(item(render('my-bookings'), 'Profile').classList).toContain('text-white/85');
  });
});
