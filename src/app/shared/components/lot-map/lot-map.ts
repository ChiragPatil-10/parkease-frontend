import {
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import type * as Leaflet from 'leaflet';

export interface MapLot {
  lotId: string;
  name: string;
  latitude: number;
  longitude: number;
  /** Text on the marker, such as "₹40". */
  label: string;
}

export interface MapPoint {
  latitude: number;
  longitude: number;
}

function hasPosition(point: MapPoint): boolean {
  return (
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    (point.latitude !== 0 || point.longitude !== 0)
  );
}

/**
 * OpenStreetMap with one price marker per lot. Everything on it is also in the list next to it, so the map is an
 * extra: when it cannot load, the page still works. Leaflet is loaded only when a map is shown.
 */
@Component({
  selector: 'app-lot-map',
  host: { class: 'block', role: 'region', 'aria-label': 'Map of parking lots' },
  template: `<div #box class="isolate h-full w-full bg-line" data-map></div>`,
  styleUrl: './lot-map.css',
})
export class LotMap {
  readonly lots = input.required<MapLot[]>();
  /** The driver's position and the search distance. Null when only a city was searched. */
  readonly here = input<MapPoint | null>(null);
  readonly radiusKm = input<number | null>(null);
  /** The lot to highlight, for example the one under the mouse in the list. */
  readonly activeId = input<string | null>(null);

  readonly picked = output<string>();

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly markers = new Map<string, Leaflet.Marker>();
  private leaflet: typeof Leaflet | null = null;
  private map: Leaflet.Map | null = null;
  private layer: Leaflet.LayerGroup | null = null;
  private destroyed = false;

  constructor() {
    effect(() => {
      const [lots, here, radius] = [this.lots(), this.here(), this.radiusKm()];
      void this.draw(lots, here, radius);
    });
    effect(() => this.highlight(this.activeId()));
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.map?.remove();
    });
  }

  private async draw(
    lots: MapLot[],
    here: MapPoint | null,
    radiusKm: number | null,
  ): Promise<void> {
    try {
      if (!this.leaflet) {
        const module = await import('leaflet');
        this.leaflet = (module as unknown as { default?: typeof Leaflet }).default ?? module;
      }
    } catch {
      return; // offline or blocked: the list has everything
    }
    // A newer draw may have run while Leaflet was loading.
    if (
      this.destroyed ||
      lots !== this.lots() ||
      here !== this.here() ||
      radiusKm !== this.radiusKm()
    )
      return;
    const L = this.leaflet;

    if (!this.map) {
      this.map = L.map(this.box().nativeElement, { zoomControl: false, scrollWheelZoom: false });
      L.control.zoom({ position: 'bottomright' }).addTo(this.map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(this.map);
      this.layer = L.layerGroup().addTo(this.map);
      this.map.setView([20.6, 78.9], 4);
    }
    const layer = this.layer!;
    layer.clearLayers();
    this.markers.clear();

    const shown = lots.filter(hasPosition);
    const points: Leaflet.LatLngTuple[] = shown.map((lot) => [lot.latitude, lot.longitude]);
    if (here) {
      const centre: Leaflet.LatLngTuple = [here.latitude, here.longitude];
      points.push(centre);
      if (radiusKm) {
        L.circle(centre, {
          radius: radiusKm * 1000,
          className: 'lot-radius',
          interactive: false,
        }).addTo(layer);
      }
      L.marker(centre, {
        icon: L.divIcon({ className: 'lot-here', iconSize: [20, 20] }),
        interactive: false,
        keyboard: false,
      }).addTo(layer);
    }
    for (const lot of shown) {
      const label = document.createElement('span');
      label.textContent = lot.label;
      const marker = L.marker([lot.latitude, lot.longitude], {
        icon: L.divIcon({ className: 'lot-pin', html: label, iconSize: [0, 0] }),
        title: lot.name,
        alt: lot.name,
      });
      marker.on('click', () => this.picked.emit(lot.lotId));
      marker.addTo(layer);
      this.markers.set(lot.lotId, marker);
    }

    this.map.invalidateSize();
    if (here && radiusKm) {
      this.map.fitBounds(L.latLng(here.latitude, here.longitude).toBounds(radiusKm * 2000), {
        padding: [10, 10],
      });
    } else if (points.length > 0) {
      this.map.fitBounds(L.latLngBounds(points), { padding: [60, 60], maxZoom: 15 });
    }
    this.highlight(this.activeId());
  }

  private highlight(activeId: string | null): void {
    for (const [lotId, marker] of this.markers) {
      const active = lotId === activeId;
      marker.getElement()?.classList.toggle('lot-pin-active', active);
      marker.setZIndexOffset(active ? 1000 : 0);
    }
  }
}
