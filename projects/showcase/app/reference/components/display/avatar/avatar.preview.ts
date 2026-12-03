import { Component } from '@angular/core';

import { WrAvatar, WrAvatarGroup } from 'ngwr/avatar';

@Component({
  selector: 'ngwr-avatar-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrAvatar, WrAvatarGroup],
  template: `
    <wr-avatar-group label="Assignees">
      @for (name of people; track name) {
        <wr-avatar shape="circle" tint [size]="40" [name]="name" />
      }
    </wr-avatar-group>
  `,
})
export default class AvatarPreview {
  protected readonly people = ['Mira Okafor', 'Tomas Lindqvist', 'Lena Brandt', 'Yara Castell'];
}
