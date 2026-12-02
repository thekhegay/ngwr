import { Component } from '@angular/core';

import { Plus, Trash } from 'lucide';
import { wrLucideIcons, provideWrIcons, WrIcon } from 'ngwr/icon';

import IconPreview from './icon.preview';

import {
  DocApiComponent,
  DocCodeComponent,
  DocInstallComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-icon-page',
  templateUrl: './icon.html',
  imports: [
    IconPreview,
    DocOverviewComponent,
    WrIcon,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocInstallComponent,
    DocApiComponent,
    DocSeeAlsoComponent,
  ],
  providers: [provideWrIcons(wrLucideIcons({ plus: Plus, trash: Trash }))],
})
export default class IconComponent {
  protected readonly snippets = {
    register: `import { Plus, Trash } from 'lucide';
import { wrLucideIcons, provideWrIcons } from 'ngwr/icon';

bootstrapApplication(AppComponent, {
  providers: [provideWrIcons(wrLucideIcons({ plus: Plus, trash: Trash }))],
});`,

    use: `import { WrIcon } from 'ngwr/icon';

@Component({ imports: [WrIcon], templateUrl: './my.html' })
export class MyComponent {}

<wr-icon name="plus" />
<wr-icon name="trash" />`,

    custom: `import { wrSvgIcon, provideWrIcons } from 'ngwr/icon';

provideWrIcons([
  wrSvgIcon('brand', '<svg viewBox="0 0 24 24"><path d="…"/></svg>'),
]);`,
  };

  protected readonly api = API.WrIcon;

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Icons', url: ['/icons'], description: 'Browse the icon sets.' },
    {
      kind: 'Guide',
      title: 'ng g ngwr:icon-set',
      url: ['/docs', 'installation'],
      description: 'Scaffold an icon barrel.',
    },
  ];
}
