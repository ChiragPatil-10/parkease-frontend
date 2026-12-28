import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { LotScene } from '../lot-scene/lot-scene';
import type { CityStory, Frame } from './city-story';
import type { Renderer } from './renderer';

/** From this width there is text over the left side, and the scene moves to the right. */
const TEXT_BESIDE = 1024;
const LABEL_MARGIN = 8;

/**
 * A 3D city: compare prices, follow the route, park in the reserved bay. The 3D code is loaded only when it is
 * needed. Without WebGL 2, or for people who asked for less motion, it is the still picture of the parking lot.
 */
@Component({
  selector: 'app-city-scene',
  imports: [LotScene],
  host: { class: 'relative block overflow-hidden bg-border' },
  templateUrl: './city-scene.html',
})
export class CityScene {
  protected readonly mode = signal<'loading' | '3d' | 'still'>('loading');
  protected readonly paused = signal(false);
  protected readonly labelSlots = [0, 1, 2, 3];

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly veil = viewChild.required<ElementRef<HTMLElement>>('veil');
  private readonly labels = viewChildren<ElementRef<HTMLElement>>('label');

  private renderer: Renderer | null = null;
  private story: CityStory | null = null;
  private observer: IntersectionObserver | null = null;
  private visible = true;
  private destroyed = false;
  private request = 0;
  private last = 0;

  constructor() {
    afterNextRender(() => void this.start());
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.stop();
    });
  }

  private async start(): Promise<void> {
    if (
      !('WebGL2RenderingContext' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      this.mode.set('still');
      return;
    }
    try {
      const [{ Renderer }, { CityStory }] = await Promise.all([
        import('./renderer'),
        import('./city-story'),
      ]);
      if (this.destroyed) return;
      const canvas = this.canvas().nativeElement;
      const gl = canvas.getContext('webgl2', { antialias: true });
      if (!gl) throw new Error('No WebGL 2');
      canvas.addEventListener('webglcontextlost', () => this.fail());
      this.renderer = new Renderer(gl, canvas);
      this.story = new CityStory(this.renderer);
      this.watchVisibility();
      this.mode.set('3d');
      this.request = requestAnimationFrame((now) => this.tick(now));
    } catch {
      this.fail();
    }
  }

  /** The page works without the 3D scene, so the still picture is enough. */
  private fail(): void {
    if (this.destroyed) return;
    this.stop();
    this.mode.set('still');
  }

  private stop(): void {
    cancelAnimationFrame(this.request);
    this.observer?.disconnect();
    this.story = null;
    const renderer = this.renderer;
    this.renderer = null;
    renderer?.dispose();
  }

  /** No drawing while the scene is scrolled out of view. */
  private watchVisibility(): void {
    this.observer = new IntersectionObserver(([entry]) => (this.visible = entry.isIntersecting));
    this.observer.observe(this.host);
  }

  private tick(now: number): void {
    if (!this.story) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    // While paused it still draws, so that the picture fits when the window changes size.
    if (this.visible) {
      const shift = this.host.clientWidth >= TEXT_BESIDE ? 0.34 : 0;
      this.show(this.story.play(this.paused() ? 0 : dt, shift));
    }
    this.request = requestAnimationFrame((next) => this.tick(next));
  }

  /** Straight to the elements: this runs for every frame. */
  private show({ labels, fade }: Frame): void {
    this.veil().nativeElement.style.opacity = String(fade);
    this.labels().forEach(({ nativeElement: element }, i) => {
      const label = labels[i];
      const place = label && this.renderer?.project(label.at);
      element.hidden = !place;
      if (!label || !place) return;
      if (element.textContent !== label.text) element.textContent = label.text;
      element.classList.toggle('bg-accent', label.mine);
      element.classList.toggle('text-ink', label.mine);
      element.classList.toggle('bg-ink', !label.mine);
      element.classList.toggle('text-white', !label.mine);
      const half = element.offsetWidth / 2 + LABEL_MARGIN;
      const x = Math.max(half, Math.min(this.host.clientWidth - half, place.x));
      const y = Math.max(element.offsetHeight + LABEL_MARGIN, place.y);
      element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    });
  }
}
