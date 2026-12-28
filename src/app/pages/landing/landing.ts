import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CityScene } from '../../shared/components/city-scene/city-scene';
import { Icon, IconName } from '../../shared/components/icon/icon';


/** First page for visitors. All names, prices and spots on it are samples; nothing comes from the API. */
@Component({
  selector: 'app-landing',
  imports: [RouterLink, Icon, CityScene],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {
  protected readonly sampleLots = [
    { name: 'Central Station Parking', distance: '0.6 km', price: '₹40/hr' },
    { name: 'Deccan Corner Lot', distance: '1.2 km', price: '₹30/hr' },
    { name: 'Koregaon Park Garage', distance: '1.8 km', price: '₹55/hr' },
  ];
  protected readonly sampleSpots = [
    { id: 'B1', state: 'taken' },
    { id: 'B2', state: 'free' },
    { id: 'B3', state: 'taken' },
    { id: 'B4', state: 'taken' },
    { id: 'B5', state: 'chosen' },
    { id: 'B6', state: 'taken' },
    { id: 'B7', state: 'free' },
    { id: 'B8', state: 'taken' },
  ];
  protected readonly booking = [
    { label: 'Spot', value: 'B5' },
    { label: 'Vehicle', value: 'MH 12 AB 1234' },
    { label: 'From', value: '10:00' },
    { label: 'Until', value: '13:00' },
    { label: 'Amount', value: '₹120.00' },
  ];
  protected readonly ownerPoints: { icon: IconName; text: string }[] = [
    { icon: 'grid', text: 'Add many spots at once instead of one by one' },
    { icon: 'rupee', text: 'Set the price for each hour yourself' },
    { icon: 'calendar', text: 'See who is booked, checked in and gone' },
  ];
}
