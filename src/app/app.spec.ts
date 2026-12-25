import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { UserRole } from './models/auth/user-role.enum';
import { AuthService, SESSION_STORAGE_KEY } from './services/auth.service';
import { storeSession } from './testing/session';
import { ToastService } from './shared/components/toast/toast.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('renders the toast exactly once, bound to the ToastService', () => {
    const fixture = TestBed.createComponent(App);
    const toast = TestBed.inject(ToastService);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelectorAll('app-toast').length).toBe(1);
    expect(el.querySelector('[data-toast]')).toBeNull();

    toast.show('Hello there');
    fixture.detectChanges();
    expect(el.querySelector('[data-toast]')?.textContent).toContain('Hello there');

    (el.querySelector('button[aria-label="Dismiss"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('[data-toast]')).toBeNull();
    toast.dismiss();
  });

  it('forgets the session when someone signs out in another tab', () => {
    storeSession(UserRole.Driver);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    TestBed.createComponent(App).detectChanges();

    window.dispatchEvent(
      new StorageEvent('storage', { key: 'other', oldValue: '1', newValue: null }),
    );
    expect(navigate).not.toHaveBeenCalled();

    window.dispatchEvent(
      new StorageEvent('storage', { key: SESSION_STORAGE_KEY, oldValue: '1', newValue: null }),
    );
    expect(TestBed.inject(AuthService).getSession()).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
