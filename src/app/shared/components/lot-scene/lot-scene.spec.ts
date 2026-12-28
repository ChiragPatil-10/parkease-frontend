import { TestBed } from '@angular/core/testing';
import { LotScene } from './lot-scene';

describe('LotScene', () => {
  function render(animated: boolean) {
    const fixture = TestBed.createComponent(LotScene);
    fixture.componentRef.setInput('animated', animated);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('is a still picture without controls by default', () => {
    const { el } = render(false);
    expect(el.classList).not.toContain('animated');
    expect(el.querySelector('button')).toBeNull();
    expect(el.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('describes the animation in text', () => {
    expect(render(true).el.querySelector('.sr-only')?.textContent).toContain('parking lot');
  });

  it('can be paused and played again', () => {
    const { fixture, el } = render(true);
    const button = el.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Pause animation');

    button.click();
    fixture.detectChanges();
    expect(el.classList).toContain('paused');
    expect(button.getAttribute('aria-label')).toBe('Play animation');

    button.click();
    fixture.detectChanges();
    expect(el.classList).not.toContain('paused');
  });
});
