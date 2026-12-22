import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { WrSwitch } from 'ngwr/switch';
import { WrTheme } from 'ngwr/theme';

import ButtonPreview from '../../../reference/components/buttons/button/button.preview';
import PaginationPreview from '../../../reference/components/data/pagination/pagination.preview';
import CheckboxPreview from '../../../reference/components/form/checkbox/checkbox.preview';
import InputPreview from '../../../reference/components/form/input/input.preview';
import InputOtpPreview from '../../../reference/components/form/input-otp/input-otp.preview';
import RadioPreview from '../../../reference/components/form/radio/radio.preview';
import SegmentedPreview from '../../../reference/components/form/segmented/segmented.preview';
import SelectPreview from '../../../reference/components/form/select/select.preview';
import SliderPreview from '../../../reference/components/form/slider/slider.preview';
import SwitchPreview from '../../../reference/components/form/switch/switch.preview';
import TextareaPreview from '../../../reference/components/form/textarea/textarea.preview';
import CardPreview from '../../../reference/components/layout/card/card.preview';
import DropdownPreview from '../../../reference/components/navigation/dropdown/dropdown.preview';
import TabsPreview from '../../../reference/components/navigation/tabs/tabs.preview';

import {
  DocCodeComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
  DocSnippetComponent,
} from '#core/components';

interface Change {
  readonly what: string;
  readonly how: string;
}

interface Corner {
  readonly where: string;
  readonly outer: string;
  readonly padding: string;
  readonly inner: string;
}

const NAME = 'ramsive';

@Component({
  selector: 'ngwr-gs-themes-ramsive-page',
  templateUrl: './ramsive.html',
  imports: [
    ButtonPreview,
    CardPreview,
    CheckboxPreview,
    DocCodeComponent,
    DocPageComponent,
    DocSectionComponent,
    DocSeeAlsoComponent,
    DocSnippetComponent,
    DropdownPreview,
    InputOtpPreview,
    InputPreview,
    PaginationPreview,
    RadioPreview,
    RouterLink,
    SegmentedPreview,
    SelectPreview,
    SliderPreview,
    SwitchPreview,
    TabsPreview,
    TextareaPreview,
    WrSwitch,
  ],
})
export default class ThemesRamsiveGuidePageComponent {
  private readonly theme = inject(WrTheme);

  /** Whether the site is wearing the theme right now. */
  protected readonly applied = computed(() => this.theme.name() === NAME);

  protected apply(on: boolean): void {
    this.theme.setName(on ? NAME : null);
  }

  protected readonly snippets = {
    styles: `// styles.scss
@use 'ngwr/theme' as wr;
@use 'ngwr/button';
@use 'ngwr/input';

@use 'ngwr/themes/ramsive';

// Optional: paint the page with the warm canvas.
@include wr.canvas;`,

    attribute: `<html lang="en" data-wr-theme="ramsive">`,

    runtime: `import { inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

inject(WrTheme).setName('ramsive');`,
  };

  protected readonly changes: readonly Change[] = [
    {
      what: 'Canvas, fills, hairlines',
      how: 'Warm grey in light. Surfaces stay white. Dark keeps the greys it has.',
    },
    { what: 'Buttons, keys, the selected segment', how: 'Raised: a soft gradient, a lit top edge, a drop shadow.' },
    { what: 'A pressed button', how: 'Moves down 1px and takes an inset shadow.' },
    { what: 'Filled buttons', how: 'A gradient of the intent itself, with a tinted glow.' },
    { what: 'Fields, tracks', how: 'Inset: a warm well with an inner shadow and no border.' },
    { what: 'An unchecked box, radio or switch', how: 'The same well with a thin edge, so it shows on any row.' },
    { what: 'A disabled field', how: 'A flat plate with no inner shadow.' },
    { what: 'A focused field', how: 'Turns to the surface, with a primary edge and the halo.' },
    { what: 'Switch and slider thumbs', how: 'Light raised knobs. The slider thumb has a centre dot.' },
    { what: 'Icon buttons', how: 'Round.' },
    { what: 'The knob', how: 'A turned metal cap inside its arc.' },
    {
      what: 'Tabs, the current page, a chosen row',
      how: 'In the text colour. Blue stays for the main action, the on state and focus.',
    },
    { what: 'Menus, the command palette', how: 'The active item is a primary fill with its contrast label.' },
    { what: 'Boxes and panels', how: 'Rounder: 14px, and 20px where the token layer uses the large radius.' },
    { what: 'Overlays', how: 'A softer, larger shadow.' },
  ];

  protected readonly corners: readonly Corner[] = [
    { where: 'Card', outer: '24px', padding: '-', inner: '-' },
    { where: 'Dialog, footer buttons', outer: '22px', padding: '12px', inner: '10px' },
    { where: 'Menu, items', outer: '14px', padding: '5px', inner: '9px' },
    { where: 'Select and cascader panels, options', outer: '14px', padding: '4px', inner: '10px' },
    { where: 'Date picker, days', outer: '20px', padding: '12px', inner: '8px' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Themes', url: ['/guides/themes', 'overview'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
