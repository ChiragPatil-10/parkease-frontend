import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Landing } from './landing';

describe('Landing', () => {
  function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Landing);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('links to log in, sign up and the manager application', () => {
    const el = render();
    const hrefs = Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    for (const href of ['/login', '/register', '/register-manager']) {
      expect(hrefs).toContain(href);
    }
    expect(el.querySelectorAll('h1').length).toBe(1);
  });

  it('shows the city scene', () => {
    expect(render().querySelector('app-city-scene')).not.toBeNull();
  });

  it('says in text which sample spots are free or taken', () => {
    const plan = render().querySelector('[aria-label="Sample floor plan"]')!;
    expect(plan.textContent).toContain('B5, chosen');
    expect(plan.textContent).toContain('B1, taken');
  });
});
