import { Component } from '@angular/core';

import { WrBadge, WrTag } from 'ngwr/badge';

@Component({
  selector: 'ngwr-badge-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrBadge, WrTag],
  template: `
    <wr-badge>New</wr-badge>
    <wr-tag color="success" icon="checkmark">Done</wr-tag>
    <wr-tag color="primary" outlined rounded>Beta</wr-tag>
  `,
})
export default class BadgePreview {}
