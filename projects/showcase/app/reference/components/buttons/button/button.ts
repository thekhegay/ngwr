import { Component, signal } from '@angular/core';

import { Copy, Download, Plus, Trash2, TriangleAlert } from 'lucide';
import { WrButton, type WrButtonShape } from 'ngwr/button';
import { wrLucideIcons, provideWrIcons } from 'ngwr/icon';
import { WrPopover } from 'ngwr/popover';
import { WR_COLORS } from 'ngwr/theme';
import { WrTypography } from 'ngwr/typography';

import ButtonPreview from './button.preview';

import {
  DocApiComponent,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-button-page',
  templateUrl: './button.html',
  imports: [
    ButtonPreview,
    DocOverviewComponent,
    WrButton,
    WrPopover,
    WrTypography,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
  styleUrl: './button.scss',
  providers: [
    provideWrIcons(
      wrLucideIcons({
        add: Plus,
        'copy-outline': Copy,
        download: Download,
        trash: Trash2,
        warning: TriangleAlert,
      })
    ),
  ],
})
export default class ButtonComponent {
  protected readonly colors = WR_COLORS;
  protected readonly shapes: readonly WrButtonShape[] = ['rounded', 'pill', 'squircle'];
  protected readonly loading = signal(false);
  protected readonly left = signal(3);

  protected readonly bold = signal<boolean | undefined>(false);

  protected readonly snippets = {
    basic: `<wr-btn>Default</wr-btn>
<button wr-btn type="button">Native button</button>
<a wr-btn href="/reference/components/button-group">Anchor</a>`,
    ghost: `<wr-btn ghost>Default</wr-btn>
<wr-btn color="primary" ghost>Primary</wr-btn>
<wr-btn ghost icon="add" aria-label="Add" />`,
    submit: `<form (ngSubmit)="save()">
  <!-- Submits -->
  <button wr-btn type="submit" color="primary">Save</button>

  <!-- Does not submit: bind the click -->
  <wr-btn (click)="save()" color="primary">Save</wr-btn>
</form>`,
    colors: `<wr-btn>Default</wr-btn>
<wr-btn color="primary">Primary</wr-btn>
<wr-btn color="success">Success</wr-btn>`,
    outlined: `<wr-btn outlined>Default</wr-btn>
<wr-btn color="primary" outlined>Outlined</wr-btn>`,
    sizes: `<wr-btn size="sm">Small</wr-btn>
<wr-btn size="md">Medium</wr-btn>
<wr-btn size="lg">Large</wr-btn>`,
    shape: `<wr-btn color="primary">Rounded (default)</wr-btn>
<wr-btn color="primary" shape="pill">Pill</wr-btn>
<wr-btn color="primary" shape="squircle">Squircle</wr-btn>`,
    block: `<wr-btn color="primary" block>Full width</wr-btn>`,
    icon: `<wr-btn icon="add" color="primary">Add</wr-btn>
<wr-btn icon="trash" color="danger" outlined>Delete</wr-btn>
<wr-btn icon="download" iconPosition="end">Download</wr-btn>`,
    iconOnly: `<!-- import { WrPopover } from 'ngwr/popover' -->
<wr-btn icon="trash" color="danger" outlined wrPopover="Delete" mode="tooltip" />
<wr-btn icon="copy-outline" outlined wrPopover="Copy" mode="tooltip" />
<wr-btn icon="download" wrPopover="Download" mode="tooltip" />

<!-- No tooltip: name it yourself -->
<wr-btn icon="add" color="primary" aria-label="Add" />`,
    disabled: `<wr-btn disabled>Disabled</wr-btn>`,
    focusable: `<wr-btn color="primary" focusableWhenDisabled [disabled]="left() === 0" (click)="left.set(left() - 1)">
  Use a credit ({{ left() }} left)
</wr-btn>`,
    pressed: `<button type="button" wr-btn [(pressed)]="bold">Bold</button>`,
    loading: `<wr-btn [loading]="loading()" [disabledWhenLoading]="false" color="primary" (click)="loading.set(!loading())">
  Click to toggle
</wr-btn>`,
  };

  protected readonly api = API.WrButton;
}
