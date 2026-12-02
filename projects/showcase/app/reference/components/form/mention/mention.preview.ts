import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { WrInput } from 'ngwr/input';
import { WrMention, type WrMentionItem } from 'ngwr/mention';

type User = WrMentionItem & { readonly label: string };

@Component({
  selector: 'ngwr-mention-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [FormsModule, WrInput, WrMention],
  template: `
    <textarea
      wrInput
      wrMention
      aria-label="Message with @mentions"
      rows="3"
      [wrMentionItems]="users"
      [displayWith]="display"
      [(ngModel)]="text"
    ></textarea>
  `,
})
export default class MentionPreview {
  protected readonly users: readonly User[] = [
    { label: 'Ada Lovelace' },
    { label: 'Alan Turing' },
    { label: 'Grace Hopper' },
  ];
  protected readonly text = signal('Thanks @Ada Lovelace, shipping it today.');
  protected readonly display = (user: User): string => user.label;
}
