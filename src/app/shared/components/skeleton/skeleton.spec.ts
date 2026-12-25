import { TestBed } from '@angular/core/testing';
import { Skeleton } from './skeleton';

describe('Skeleton', () => {
  it('announces the label and hides the boxes from screen readers', () => {
    const fixture = TestBed.createComponent(Skeleton);
    fixture.componentRef.setInput('label', 'Loading lots…');
    fixture.componentRef.setInput('count', 4);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.getAttribute('aria-busy')).toBe('true');
    expect(el.querySelector('[role="status"]')?.textContent).toBe('Loading lots…');
    expect(el.querySelectorAll('[aria-hidden="true"] [data-skeleton]').length).toBe(4);
  });
});
