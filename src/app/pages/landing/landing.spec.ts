import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Landing } from './landing';

describe('Landing', () => {
  function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Landing);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('links to log in, sign up and the manager application', () => {
    const { el } = render();
    const hrefs = Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    for (const href of ['/login', '/register', '/register-manager']) {
      expect(hrefs).toContain(href);
    }
    expect(el.querySelectorAll('h1').length).toBe(1);
  });

  it('selects a free spot in the sample car park', () => {
    const { fixture, el } = render();
    const pressed = () =>
      Array.from(el.querySelectorAll('[aria-pressed="true"]')).map((b) => b.textContent?.trim());
    expect(pressed()).toEqual(['B4']);

    el.querySelector<HTMLButtonElement>('button[aria-label="Spot C2, free"]')!.click();
    fixture.detectChanges();

    expect(pressed()).toEqual(['C2']);
    expect(el.querySelector('[data-picked]')?.textContent).toContain('C2');
  });

  it('offers no button for a taken spot', () => {
    const { el } = render();
    expect(el.querySelector('button[aria-label^="Spot A2"]')).toBeNull();
    expect(el.querySelectorAll('app-car').length).toBe(10);
  });
});
