import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AuthService, SESSION_STORAGE_KEY } from './services/auth.service';
import { Toast } from './shared/components/toast/toast';
import { ToastService } from './shared/components/toast/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toast],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '(window:storage)': 'onStorage($event)' },
})
export class App {
  protected readonly toast = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  /** Only other tabs cause this event: someone signed out there, or in as another user. */
  protected onStorage(event: StorageEvent): void {
    if (event.key === SESSION_STORAGE_KEY && event.oldValue !== event.newValue) {
      this.authService.dropMemorySession();
      void this.router.navigateByUrl('/');
    }
  }
}
