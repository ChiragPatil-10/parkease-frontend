import { TestBed } from '@angular/core/testing';
import { LotMap, MapLot } from './lot-map';

const LOTS: MapLot[] = [
  { lotId: 'a', name: 'Lot A', latitude: 12.97, longitude: 77.59, label: '₹40' },
  { lotId: 'b', name: '<b>Lot B</b>', latitude: 12.98, longitude: 77.6, label: '<i>₹55</i>' },
];

describe('LotMap', () => {
  async function render(lots: MapLot[], activeId: string | null = null) {
    const fixture = TestBed.createComponent(LotMap);
    fixture.componentRef.setInput('lots', lots);
    fixture.componentRef.setInput('activeId', activeId);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() =>
      expect(el.querySelector('.leaflet-container, .leaflet-map-pane')).not.toBeNull(),
    );
    return { fixture, el, pins: () => Array.from(el.querySelectorAll<HTMLElement>('.lot-pin')) };
  }

  it('shows one marker with the label for each lot, and credits OpenStreetMap', async () => {
    const { el, pins } = await render(LOTS);
    expect(pins().map((pin) => pin.textContent)).toEqual(['₹40', '<i>₹55</i>']);
    expect(el.querySelector('.leaflet-control-attribution')?.textContent).toContain(
      'OpenStreetMap',
    );
  });

  it('writes labels as text, never as HTML', async () => {
    const { el } = await render(LOTS);
    expect(el.querySelector('.lot-pin i')).toBeNull();
  });

  it('leaves out lots without a position', async () => {
    const { pins } = await render([LOTS[0], { ...LOTS[1], latitude: 0, longitude: 0 }]);
    expect(pins().length).toBe(1);
  });

  it('emits the lot id when a marker is clicked', async () => {
    const { fixture, pins } = await render(LOTS);
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((id) => picked.push(id));
    pins()[1].click();
    expect(picked).toEqual(['b']);
  });

  it('highlights only the active lot, and follows a change', async () => {
    const { fixture, pins } = await render(LOTS, 'a');
    const active = () => pins().map((pin) => pin.classList.contains('lot-pin-active'));
    expect(active()).toEqual([true, false]);
    fixture.componentRef.setInput('activeId', 'b');
    fixture.detectChanges();
    expect(active()).toEqual([false, true]);
  });

  it('draws new markers when the lots change', async () => {
    const { fixture, pins } = await render(LOTS);
    fixture.componentRef.setInput('lots', [LOTS[0]]);
    fixture.detectChanges();
    await vi.waitFor(() => expect(pins().length).toBe(1));
  });
});
