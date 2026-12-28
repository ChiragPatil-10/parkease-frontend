import { Component, input, signal } from '@angular/core';
import { CarBody } from './car-body';

interface SceneBay {
  id: string;
  x: number;
  /** Paint of the car that stays parked there, if any. */
  paint: string | null;
}

const BAY_WIDTH = 112;

function bays(row: string, paints: (string | null)[]): SceneBay[] {
  return paints.map((paint, i) => ({ id: `${row}${i + 1}`, x: 2 + i * BAY_WIDTH, paint }));
}

/**
 * A parking lot seen from above. Animated, it plays one booking in a 24 second loop: bay B5 is reserved, the car
 * arrives, checks in and leaves, while the car in A3 goes out and comes back. All timing is in lot-scene.css.
 * Without animation, or for people who asked for less motion, it shows the checked-in moment.
 */
@Component({
  selector: 'app-lot-scene',
  imports: [CarBody],
  host: { class: 'flex flex-col', '[class.animated]': 'animated()', '[class.paused]': 'paused()' },
  templateUrl: './lot-scene.html',
  styleUrl: './lot-scene.css',
})
export class LotScene {
  readonly animated = input(false);
  protected readonly paused = signal(false);

  // A3 and B5 have no fixed car: theirs move.
  protected readonly top = bays('A', ['#8f99a5', '#dfe3e8', null, null, '#4a5462', '#b5bdc7', null, '#6c7785']);
  protected readonly bottom = bays('B', ['#6c7785', null, '#b5bdc7', '#4a5462', null, '#8f99a5', null, '#dfe3e8']);
}
