import { Component, signal } from '@angular/core';

import { Bell, Check, CircleCheck, OctagonAlert, TriangleAlert } from 'lucide';
import { WrAvatar } from 'ngwr/avatar';
import { type WrBadgeShape, type WrTagSize, WrBadge, WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { wrLucideIcons, provideWrIcons } from 'ngwr/icon';
import { WR_COLORS } from 'ngwr/theme';

import BadgePreview from './badge.preview';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-badge-page',
  templateUrl: './badge.html',
  imports: [
    BadgePreview,
    DocOverviewComponent,
    WrBadge,
    WrTag,
    WrAvatar,
    WrButton,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
  providers: [
    provideWrIcons(
      wrLucideIcons({
        bell: Bell,
        checkmark: Check,
        'circle-check': CircleCheck,
        'octagon-alert': OctagonAlert,
        'triangle-alert': TriangleAlert,
      })
    ),
  ],
})
export default class BadgeComponent {
  protected readonly colors = WR_COLORS;
  protected readonly shapes: readonly WrBadgeShape[] = ['rounded', 'pill', 'squircle'];

  protected readonly tagSizes: readonly WrTagSize[] = ['sm', 'md', 'lg'];

  protected readonly allTopics = ['Angular', 'Signals', 'Forms'];
  protected readonly topics = signal(this.allTopics);

  protected readonly unread = signal(5);

  protected readonly filters = ['Open', 'Mine', 'Urgent'];
  protected readonly active = signal<readonly string[]>(['Open']);

  protected readonly snippets = {
    removable: `@for (topic of topics(); track topic) {
  <wr-tag closable outlined (removed)="drop(topic)">{{ topic }}</wr-tag>
}`,
    checkable: `@for (filter of filters; track filter) {
  <wr-tag
    outlined
    rounded
    [icon]="active().includes(filter) ? 'checkmark' : null"
    [selected]="active().includes(filter)"
    (selectedChange)="toggle(filter, $event)"
  >
    {{ filter }}
  </wr-tag>
}`,
    basic: `<wr-badge>New</wr-badge>`,
    colors: `<wr-badge color="primary">Primary</wr-badge>
<wr-badge color="success">Success</wr-badge>`,
    sizes: `<wr-badge size="sm">12</wr-badge>
<wr-badge size="md">12</wr-badge>
<wr-badge size="lg">12</wr-badge>`,
    shape: `<wr-badge color="primary">Beta</wr-badge>
<wr-badge color="primary" shape="pill">Beta</wr-badge>
<wr-badge color="primary" shape="squircle">Beta</wr-badge>`,
    outlined: `<wr-badge color="primary" outlined>Beta</wr-badge>`,
    count: `<wr-badge color="danger" shape="pill" [count]="unread()" />
<wr-badge color="danger" shape="pill" [count]="120" />
<wr-badge color="danger" shape="pill" [count]="0" showZero />`,
    dot: `<wr-badge dot color="success" ariaLabel="Online" />
<wr-badge dot color="danger" /> Build failed`,
    anchor: `<span class="wr-badge-anchor">
  <wr-btn icon="bell" outlined aria-label="Notifications" />
  <wr-badge anchor color="danger" size="sm" shape="pill" [count]="unread()" [ariaLabel]="\`\${unread()} unread\`" />
</span>

<span class="wr-badge-anchor">
  <wr-avatar name="Ada Lovelace" shape="circle" />
  <wr-badge anchor dot color="success" ariaLabel="Online" style="--wr-badge-anchor-offset-x: 14%; --wr-badge-anchor-offset-y: 14%" />
</span>`,
    tag: `<wr-tag color="success" icon="checkmark">Done</wr-tag>
<wr-tag color="primary" outlined rounded>Beta</wr-tag>
<wr-tag color="warning" loading>Saving</wr-tag>`,
    tagSizes: `<wr-tag size="sm" icon="checkmark" closable>Small</wr-tag>
<wr-tag size="md" icon="checkmark" closable>Medium</wr-tag>
<wr-tag size="lg" icon="checkmark" closable>Large</wr-tag>`,
    statusIcons: `import { CircleCheck, OctagonAlert, TriangleAlert } from 'lucide';
import { wrLucideIcons, provideWrIcons } from 'ngwr/icon';

@Component({
  providers: [provideWrIcons(wrLucideIcons({ 'circle-check': CircleCheck, 'octagon-alert': OctagonAlert, 'triangle-alert': TriangleAlert }))],
})
export class BuildStatus {}`,
    status: `<wr-tag color="success" icon="circle-check">Passed</wr-tag>
<wr-tag color="danger" icon="octagon-alert">Failed</wr-tag>
<wr-tag color="warning" icon="triangle-alert">Degraded</wr-tag>`,
  };

  protected readonly api = API.WrBadge;

  protected readonly tagApi: readonly DocApiRow[] = [
    {
      name: 'color',
      description: 'Intent colour. `null` is neutral gray.',
      type: 'WrColor | null',
      default: "'primary'",
    },
    { name: 'size', description: 'Height, padding and text: 20, 22 or 30px tall.', type: 'WrTagSize', default: "'md'" },
    {
      name: 'icon',
      description: 'Icon beside the label.',
      type: 'WrIconName | null',
      default: 'null',
    },
    { name: 'iconPosition', description: 'Which side the icon sits on.', type: `'start' | 'end'`, default: "'start'" },
    {
      name: 'outlined',
      description: 'Coloured text and ring on a light tint.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'transparent',
      description: 'Coloured text on a low-opacity tint, no border.',
      type: 'boolean',
      default: 'false',
    },
    { name: 'rounded', description: 'Pill radius instead of the default.', type: 'boolean', default: 'false' },
    { name: 'hoverable', description: 'Add a hover affordance.', type: 'boolean', default: 'false' },
    { name: 'loading', description: 'Swap the icon for a spinner.', type: 'boolean', default: 'false' },
    { name: 'closable', description: 'Add a remove button at the end.', type: 'boolean', default: 'false' },
    {
      name: 'removeLabel',
      description: "Name of the remove button. Falls back to `tag.remove` with the tag's text.",
      type: 'string | null',
      default: 'null',
    },
    {
      name: '[(selected)]',
      description:
        'Toggle state. A boolean makes the tag a toggle button with `aria-pressed`. Unset is a plain tag. Since v16.10.',
      type: 'boolean | undefined',
      default: 'undefined',
    },
    {
      name: '(removed)',
      description: 'The user removed the tag: the button, or Delete / Backspace on it. Drop the tag yourself.',
      type: 'void',
    },
  ];

  protected toggle(filter: string, on: boolean | undefined): void {
    this.active.update(all => (on ? [...all, filter] : all.filter(f => f !== filter)));
  }

  protected drop(topic: string): void {
    this.topics.update(all => all.filter(t => t !== topic));
  }
}
