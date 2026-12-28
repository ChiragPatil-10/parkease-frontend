import { Component, input } from '@angular/core';

/** The drawing itself, for use inside an svg: seen from above, 74 by 166, centred, front at the top. */
@Component({
  selector: 'svg:g[appCarBody]',
  template: `
    <svg:rect x="-41" y="-86" width="82" height="174" rx="26" fill="#000" opacity=".28" />
    <svg:path d="M-36-34l-8 5v7l8-3zM36-34l8 5v7l-8-3z" [attr.fill]="paint()" />
    <svg:path
      d="M-24-83Q0-88 24-83 35-80 36-64L37-20V40L35 68Q33 81 22 83H-22Q-33 81-35 68L-37 40V-20L-36-64Q-35-80-24-83z"
      [attr.fill]="paint()"
    />
    <svg:path d="M-23-79L-27-42M23-79L27-42" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1.5" />
    <svg:path d="M-29-36Q0-49 29-36L23-12Q0-18-23-12z" fill="#19202a" />
    <svg:path d="M-32-28L-26-8V30L-32 42zM32-28L26-8V30L32 42z" fill="#19202a" />
    <svg:path d="M-23 38Q0 43 23 38L28 56Q0 63-28 56z" fill="#19202a" />
    <svg:path d="M-23-12Q0-18 23-12V38Q0 43-23 38z" fill="#fff" opacity=".12" />
    <svg:path d="M-34-68Q-32-79-20-81L-22-75Q-30-73-31-65zM34-68Q32-79 20-81L22-75Q30-73 31-65z" fill="#fffbea" />
    <svg:path d="M-33 72L-19 79V82H-22Q-31 81-33 72zM33 72L19 79V82H22Q31 81 33 72z" fill="#a3262a" />
  `,
})
export class CarBody {
  readonly paint = input('#dfe3e8');
}
