import { Component, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrDialog } from 'ngwr/dialog';
import { WrIcon } from 'ngwr/icon';
import { WrList, WrListItem } from 'ngwr/list';
import { WrSwitch } from 'ngwr/switch';

import { Slide } from '../slide/slide';

/** The main shape of the theme, three times: rows with a switch, rows to choose from, and keys under a slide. */
@Component({
  selector: 'ngwr-chaudring-rows',
  templateUrl: './rows.html',
  styleUrl: './rows.scss',
  imports: [Slide, WrButton, WrIcon, WrList, WrListItem, WrSwitch],
})
export class Rows {
  private readonly dialog = inject(WrDialog);

  protected readonly delivery = [
    { label: 'Courier to the door', on: signal(true) },
    { label: 'Call an hour before', on: signal(true) },
    { label: 'Leave with neighbours', on: signal(false) },
  ];
  protected readonly cities = ['Almaty', 'Astana', 'Shymkent'];
  protected readonly city = signal<unknown>('Almaty');
  protected readonly said = signal('The order waits for you.');

  protected async cancel(): Promise<void> {
    const sure = await this.dialog.confirm({
      title: 'Cancel the order?',
      message: 'The teapot and two bowls go back on the shelf.',
      confirmLabel: 'Cancel it',
      cancelLabel: 'Keep it',
      intent: 'danger',
    });
    this.said.set(sure ? 'The order is cancelled.' : 'The order stays.');
  }
}
