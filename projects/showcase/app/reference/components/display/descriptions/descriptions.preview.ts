import { Component } from '@angular/core';

import { WrDescriptionItem, WrDescriptions } from 'ngwr/descriptions';

@Component({
  selector: 'ngwr-descriptions-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrDescriptionItem, WrDescriptions],
  template: `
    <wr-descriptions title="Account">
      <wr-description-item label="Name">Ada Lovelace</wr-description-item>
      <wr-description-item label="Email">ada@example.com</wr-description-item>
      <wr-description-item label="Joined">2024-03-12</wr-description-item>
    </wr-descriptions>
  `,
})
export default class DescriptionsPreview {}
