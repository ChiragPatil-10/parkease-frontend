import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Car } from '../../shared/components/car/car';
import { Icon, IconName } from '../../shared/components/icon/icon';

interface Bay {
  id: string;
  taken: boolean;
}

const TAKEN = new Set(['A2', 'A3', 'A5', 'B1', 'B2', 'B6', 'C1', 'C3', 'C4', 'C6']);
const ROWS: Bay[][] = ['A', 'B', 'C'].map((row) =>
  Array.from({ length: 6 }, (_, i) => ({
    id: `${row}${i + 1}`,
    taken: TAKEN.has(`${row}${i + 1}`),
  })),
);

/** First page for visitors. The car park is a sample to try out; it does not come from the API. */
@Component({
  selector: 'app-landing',
  imports: [RouterLink, Car, Icon],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {
  protected readonly rows = ROWS;
  protected readonly picked = signal('B4');

  protected readonly ownerPoints: { icon: IconName; text: string }[] = [
    { icon: 'grid', text: 'Add many spots at once instead of one by one' },
    { icon: 'rupee', text: 'Set the price for each hour yourself' },
    { icon: 'calendar', text: 'See who is booked, checked in and gone' },
  ];
}
