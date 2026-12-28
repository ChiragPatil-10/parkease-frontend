import { TestBed } from '@angular/core/testing';
import { CityScene } from './city-scene';

describe('CityScene', () => {
  it('shows the still parking lot where 3D is not possible', async () => {
    const fixture = TestBed.createComponent(CityScene);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const picture = el.querySelector('app-lot-scene');
    expect(picture).not.toBeNull();
    expect(picture?.classList).not.toContain('animated');
    expect(el.querySelector('canvas')?.classList).toContain('hidden');
    expect(el.querySelector('button')).toBeNull();
  });
});
