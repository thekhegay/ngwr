import { Component, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCascader, type WrCascaderOption } from 'ngwr/cascader';
import { WrColorPickerTrigger } from 'ngwr/color-picker';
import { WrCommandPalette, type WrCommandItem } from 'ngwr/command-palette';
import { WrContextMenu, WrContextMenuItem, WrContextMenuDivider, WrContextMenuPanel } from 'ngwr/context-menu';
import { WrDatePicker, WrDateRangePicker, type WrDateRange } from 'ngwr/date-picker';
import { WrDialog, WrDialogClose, WrDialogContent, WrDialogFooter, type WrDialogRef, WrDialogTitle } from 'ngwr/dialog';
import { WrDrawerClose, WrDrawerContent, WrDrawerFooter, WrDrawerManager, WrDrawerTitle } from 'ngwr/drawer';
import { WrDropdown, WrDropdownDivider, WrDropdownItem, WrDropdownMenu, WrDropdownSubmenu } from 'ngwr/dropdown';
import { WrInput } from 'ngwr/input';
import { WrLightbox } from 'ngwr/lightbox';
import { WrMention } from 'ngwr/mention';
import { WrPopconfirm } from 'ngwr/popconfirm';
import { WrPopover, WrTooltip } from 'ngwr/popover';
import { WrOption, WrSelect } from 'ngwr/select';
import { WrToast } from 'ngwr/toast';
import { WrTour } from 'ngwr/tour';
import { WrWindowManager, WrWindowTaskbar } from 'ngwr/window';

import { options, people } from '../data';
import { clear, click, hover, inOverlay, press, q, rightClick, type, unhover } from '../dom';
import { type BenchFixture, fixture } from '../fixture';

type Option = ReturnType<typeof options>[number];

function nth(selector: string, index: number): HTMLElement {
  const found = document.querySelectorAll<HTMLElement>(`.cdk-overlay-container ${selector}`)[index];
  if (!found) throw new Error(`bench: nothing matches "${selector}" at ${index}`);
  return found;
}

function lastIn(root: ParentNode, selector: string): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>(selector)].pop();
  if (!found) throw new Error(`bench: nothing matches "${selector}"`);
  return found;
}

const day = (n: number): HTMLElement => nth('.wr-calendar__day:not(.wr-calendar__day--out-of-month)', n - 1);

const PICTURES = [
  {
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOwbvoGAAKvAbS3T615AAAAAElFTkSuQmCC',
    alt: 'Harbour',
  },
  {
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGMQ2NkIAAInAUtFCRdxAAAAAElFTkSuQmCC',
    alt: 'Forest',
  },
  {
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4Oo8bAAQqAZ9sWGBkAAAAAElFTkSuQmCC',
    alt: 'Desert',
  },
] as const;

const REGIONS: readonly WrCascaderOption[] = [
  {
    value: 'eu',
    label: 'Europe',
    children: [
      {
        value: 'de',
        label: 'Germany',
        children: [
          { value: 'ber', label: 'Berlin' },
          { value: 'muc', label: 'Munich' },
        ],
      },
      {
        value: 'fr',
        label: 'France',
        children: [
          { value: 'par', label: 'Paris' },
          { value: 'lyo', label: 'Lyon' },
        ],
      },
    ],
  },
  {
    value: 'as',
    label: 'Asia',
    children: [
      {
        value: 'jp',
        label: 'Japan',
        children: [
          { value: 'tyo', label: 'Tokyo' },
          { value: 'osa', label: 'Osaka' },
        ],
      },
    ],
  },
];

const COMMANDS: readonly WrCommandItem[] = [
  { id: 'home', label: 'Go to dashboard', group: 'Navigate', icon: 'home', shortcut: 'G D' },
  { id: 'files', label: 'Open files', group: 'Navigate', icon: 'folder', shortcut: 'G F' },
  { id: 'profile', label: 'Open profile', group: 'Navigate', icon: 'user' },
  { id: 'settings', label: 'Open settings', group: 'Navigate', icon: 'settings', shortcut: 'G S' },
  { id: 'new-file', label: 'Create file', group: 'Actions', icon: 'plus', shortcut: 'N' },
  { id: 'rename', label: 'Rename file', group: 'Actions', icon: 'edit' },
  { id: 'star', label: 'Star project', group: 'Actions', icon: 'star' },
  { id: 'delete', label: 'Delete file', group: 'Actions', icon: 'trash', keywords: ['remove'] },
];

const MENTIONABLE = people(60).map(person => ({ label: person.name }));
const MENU_ITEMS = [
  'New',
  'Open',
  'Open recent',
  'Save',
  'Save as',
  'Duplicate',
  'Rename',
  'Export',
  'Print',
  'Share',
  'Archive',
];

const OPTIONS = options(1000);
const optionAt = (index: number): HTMLElement => nth('[role="option"]', index);
const optionLabel = (option: Option): string => option.label;
const optionValue = (option: Option): number => option.value;

@Component({
  selector: 'bench-select-single',
  imports: [WrSelect],
  template: `<wr-select
    virtualScroll
    placeholder="Assignee"
    [options]="options"
    [displayWith]="label"
    [valueWith]="id"
    [(value)]="value"
  />`,
})
class SelectSingle {
  protected readonly options = OPTIONS;
  protected readonly label = optionLabel;
  protected readonly id = optionValue;
  protected readonly value = signal<number | readonly number[] | null>(null);
}

@Component({
  selector: 'bench-select-search',
  imports: [WrSelect],
  template: `<wr-select
    mode="search"
    placeholder="Find a person"
    [options]="options"
    [displayWith]="label"
    [valueWith]="id"
    [(value)]="value"
  />`,
})
class SelectSearch {
  protected readonly options = OPTIONS;
  protected readonly label = optionLabel;
  protected readonly id = optionValue;
  protected readonly value = signal<number | readonly number[] | null>(null);
}

@Component({
  selector: 'bench-select-search-virtual',
  imports: [WrSelect],
  template: `<wr-select
    mode="search"
    virtualScroll
    placeholder="Find a person"
    [options]="options"
    [displayWith]="label"
    [valueWith]="id"
    [(value)]="value"
  />`,
})
class SelectSearchVirtual {
  protected readonly options = OPTIONS;
  protected readonly label = optionLabel;
  protected readonly id = optionValue;
  protected readonly value = signal<number | readonly number[] | null>(null);
}

const PROJECTED = options(300);

// Mounts empty: the driver's own mount runs outside what script time counts,
// so creating the options is a step.
@Component({
  selector: 'bench-select-projected-search',
  imports: [WrSelect, WrOption],
  template: `@if (shown()) {
    <wr-select mode="search" placeholder="Find a person" [(value)]="value">
      @for (option of options; track option.value) {
        <wr-option [value]="option.value">{{ option.label }}</wr-option>
      }
    </wr-select>
  }`,
})
class SelectProjectedSearch {
  protected readonly options = PROJECTED;
  protected readonly value = signal<number | readonly number[] | null>(null);
  readonly shown = signal(false);
}

@Component({
  selector: 'bench-dialog-body',
  imports: [WrButton, WrDialogTitle, WrDialogContent, WrDialogFooter, WrDialogClose],
  template: `
    <h2 wrDialogTitle>Delete the workspace?</h2>
    <div wrDialogContent>Its 14 projects and 230 files go with it. This cannot be undone.</div>
    <div wrDialogFooter>
      <button wr-btn outlined type="button" [wrDialogClose]="false">Cancel</button>
      <button wr-btn color="danger" type="button" [wrDialogClose]="true">Delete</button>
    </div>
  `,
})
class DialogBody {}

@Component({
  selector: 'bench-dialog',
  imports: [WrButton],
  template: `<button wr-btn type="button" (click)="open()">Delete workspace</button>`,
})
class Dialog {
  private readonly dialog = inject(WrDialog);
  private ref: WrDialogRef<DialogBody, boolean> | null = null;

  protected open(): void {
    this.ref = this.dialog.open<DialogBody, boolean>(DialogBody, { size: 'sm' });
  }
}

@Component({
  selector: 'bench-select-multi',
  imports: [WrSelect],
  template: `<wr-select
    mode="multi"
    clearable
    virtualScroll
    placeholder="Assignees"
    [options]="options"
    [displayWith]="label"
    [valueWith]="id"
    [(value)]="value"
  />`,
})
class SelectMulti {
  protected readonly options = OPTIONS;
  protected readonly label = optionLabel;
  protected readonly id = optionValue;
  protected readonly value = signal<number | readonly number[] | null>([]);
}

@Component({
  selector: 'bench-select-tag',
  imports: [WrSelect],
  template: `<wr-select mode="tag" placeholder="Labels" [(value)]="tags" />`,
})
class SelectTag {
  protected readonly tags = signal<string | readonly string[] | null>(['design']);
}

@Component({
  selector: 'bench-date-picker',
  imports: [WrDatePicker],
  template: `<wr-date-picker placeholder="Due date" [(value)]="value" />`,
})
class DatePicker {
  readonly value = signal<Date | null>(new Date(2026, 7, 12));
}

@Component({
  selector: 'bench-date-picker-datetime',
  imports: [WrDatePicker],
  template: `<wr-date-picker mode="datetime" placeholder="Starts at" [(value)]="value" />`,
})
class DatePickerDatetime {
  readonly value = signal<Date | null>(new Date(2026, 7, 12, 9, 30));
}

@Component({
  selector: 'bench-date-range-picker',
  imports: [WrDateRangePicker],
  template: `<wr-date-range-picker startPlaceholder="Start" endPlaceholder="End" [(value)]="value" />`,
})
class DateRangePicker {
  protected readonly value = signal<WrDateRange | null>([new Date(2026, 7, 3), new Date(2026, 7, 10)]);
}

@Component({
  selector: 'bench-dropdown',
  imports: [WrButton, WrDropdown, WrDropdownMenu, WrDropdownItem, WrDropdownDivider, WrDropdownSubmenu],
  template: `
    <button wr-btn type="button" [wrDropdown]="menu">File</button>

    <wr-dropdown-menu #menu>
      @for (item of items; track item) {
        <wr-dropdown-item>{{ item }}</wr-dropdown-item>
      }
      <wr-dropdown-divider />
      <wr-dropdown-item [wrDropdownSubmenu]="moveTo">Move to</wr-dropdown-item>
    </wr-dropdown-menu>

    <wr-dropdown-menu #moveTo>
      <wr-dropdown-item icon="folder">Projects</wr-dropdown-item>
      <wr-dropdown-item icon="star">Favourites</wr-dropdown-item>
      <wr-dropdown-item icon="file">Drafts</wr-dropdown-item>
      <wr-dropdown-item icon="trash">Trash</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class Dropdown {
  protected readonly items = MENU_ITEMS;
}

@Component({
  selector: 'bench-context-menu',
  imports: [WrContextMenu, WrContextMenuPanel, WrContextMenuItem, WrContextMenuDivider],
  template: `
    <div [wrContextMenu]="menu" tabindex="0" style="width: 24rem; height: 8rem">Right-click for actions</div>

    <wr-context-menu #menu>
      <wr-context-menu-item>Copy</wr-context-menu-item>
      <wr-context-menu-item>Paste</wr-context-menu-item>
      <wr-context-menu-item>Rename</wr-context-menu-item>
      <wr-context-menu-divider />
      <wr-context-menu-item>Delete</wr-context-menu-item>
    </wr-context-menu>
  `,
})
class ContextMenu {}

@Component({
  selector: 'bench-popover',
  imports: [WrButton, WrPopover],
  template: `
    <button wr-btn type="button" [wrPopover]="info">Details</button>

    <ng-template #info>
      <div style="padding: 1rem; max-width: 18rem">
        <p style="margin: 0 0 0.375rem; font-weight: 600">Billing</p>
        <p style="margin: 0">Seats are charged per active member, once a month. Changes apply from the next cycle.</p>
      </div>
    </ng-template>
  `,
})
class Popover {}

@Component({
  selector: 'bench-tooltip',
  imports: [WrButton, WrTooltip],
  template: `<button wr-btn type="button" wrTooltip="Save changes" position="bottom">Save</button>`,
})
class Tooltip {}

@Component({
  selector: 'bench-popconfirm',
  imports: [WrButton, WrPopconfirm],
  template: `<button
    wr-btn
    type="button"
    color="danger"
    wrPopconfirm="Delete this item?"
    confirmText="Delete"
    cancelText="Keep"
    confirmColor="danger"
  >
    Delete
  </button>`,
})
class Popconfirm {}

@Component({
  selector: 'bench-drawer-body',
  imports: [WrButton, WrDrawerTitle, WrDrawerContent, WrDrawerFooter, WrDrawerClose],
  template: `
    <h2 wrDrawerTitle>Filters</h2>
    <div wrDrawerContent>Narrow the list by team, role and seat count. Filters apply as you change them.</div>
    <div wrDrawerFooter>
      <button wr-btn outlined type="button" wrDrawerClose>Close</button>
    </div>
  `,
})
class DrawerBody {}

@Component({
  selector: 'bench-drawer',
  imports: [WrButton],
  template: `<button wr-btn type="button" (click)="open()">Filters</button>`,
})
class Drawer {
  private readonly drawers = inject(WrDrawerManager);

  protected open(): void {
    this.drawers.open(DrawerBody, { position: 'right', width: '24rem' });
  }
}

@Component({
  selector: 'bench-window-body',
  template: `<p style="margin: 0; padding: 1rem">Meeting notes: ship the billing changes on Friday.</p>`,
})
class WindowBody {}

@Component({
  selector: 'bench-window',
  imports: [WrButton],
  template: `<button wr-btn type="button" (click)="open()">Open notes</button>`,
})
class FloatingWindow {
  private readonly windows = inject(WrWindowManager);

  protected open(): void {
    this.windows.open(WindowBody, { title: 'Notes', x: 80, y: 60, width: 480, height: 320 });
  }
}

@Component({
  selector: 'bench-window-taskbar',
  imports: [WrButton, WrWindowTaskbar],
  template: `
    <button wr-btn type="button" (click)="open()">Open notes</button>
    <wr-window-taskbar />
  `,
})
class WindowTaskbar {
  private readonly windows = inject(WrWindowManager);

  protected open(): void {
    this.windows.open(WindowBody, {
      title: 'Notes',
      x: 80,
      y: 60,
      width: 480,
      height: 320,
      showMinimize: true,
    });
  }
}

@Component({
  selector: 'bench-toast',
  imports: [WrButton],
  template: `<button wr-btn type="button" (click)="show()">Show toasts</button>`,
})
class Toast {
  private readonly toast = inject(WrToast);

  protected show(): void {
    this.toast.show({ type: 'success', title: 'Exported', message: 'Report saved to Files', duration: 0 });
    this.toast.show({ type: 'info', message: 'Three teammates joined the workspace', duration: 0 });
    this.toast.show({ type: 'warning', message: 'Storage is 90% full', duration: 0 });
  }
}

@Component({
  selector: 'bench-command-palette',
  imports: [WrButton, WrCommandPalette],
  template: `
    <button wr-btn type="button" (click)="open.set(true)">Search</button>
    <wr-command-palette [items]="items" [trigger]="null" [(open)]="open" />
  `,
})
class CommandPalette {
  protected readonly items = COMMANDS;
  protected readonly open = signal(false);
}

@Component({
  selector: 'bench-cascader',
  imports: [WrCascader],
  template: `<wr-cascader placeholder="Pick a city" [options]="options" [(value)]="value" />`,
})
class Cascader {
  protected readonly options = REGIONS;
  protected readonly value = signal<unknown>([]);
}

@Component({
  selector: 'bench-color-picker',
  imports: [WrButton, WrColorPickerTrigger],
  template: `<button wr-btn type="button" wrColorPickerTrigger [swatches]="swatches" [(value)]="color">
    {{ color() }}
  </button>`,
})
class ColorPicker {
  protected readonly swatches = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6'];
  protected readonly color = signal('#3b82f6');
}

@Component({
  selector: 'bench-mention',
  imports: [WrInput, WrMention],
  template: `<textarea
    wrInput
    wrMention
    rows="3"
    aria-label="Comment"
    style="width: 24rem"
    [wrMentionItems]="users"
  ></textarea>`,
})
class Mention {
  protected readonly users = MENTIONABLE;
}

@Component({
  selector: 'bench-tour',
  imports: [WrButton],
  template: `
    <div style="display: flex; gap: 1rem">
      <button wr-btn type="button" (click)="start()">Start tour</button>
      <button wr-btn type="button" class="bench-tour-invite">Invite</button>
      <button wr-btn type="button" class="bench-tour-settings">Settings</button>
      <button wr-btn type="button" class="bench-tour-help">Help</button>
    </div>
  `,
})
class Tour {
  private readonly tour = inject(WrTour);

  protected start(): void {
    this.tour.start([
      { target: '.bench-tour-invite', title: 'Invite', content: 'Add teammates to the workspace.' },
      { target: '.bench-tour-settings', title: 'Settings', content: 'Billing and roles live here.' },
      { target: '.bench-tour-help', title: 'Help', content: 'Ask a question or read the guides.' },
    ]);
  }
}

@Component({
  selector: 'bench-lightbox',
  imports: [WrLightbox],
  template: `
    <div style="display: flex; gap: 1rem">
      @for (picture of pictures; track picture.alt) {
        <wr-lightbox
          group="trip"
          aspectRatio="3 / 2"
          style="width: 12rem"
          [src]="picture.src"
          [alt]="picture.alt"
          [caption]="picture.alt"
        />
      }
    </div>
  `,
})
class Lightbox {
  protected readonly pictures = PICTURES;
}

export const OVERLAY_FIXTURES: readonly BenchFixture[] = [
  fixture('overlays/select-single', SelectSingle, {
    open: (_, host) => click(q(host, '.wr-select__trigger')),
    scroll: () => void (inOverlay('.wr-select-panel__vlist').scrollTop = 12000),
    pick: () => click(inOverlay('[role="option"]')),
    reopen: (_, host) => click(q(host, '.wr-select__trigger')),
    close: () => press('Escape'),
  }),
  fixture('overlays/select-search', SelectSearch, {
    type: (_, host) => type(q<HTMLInputElement>(host, '.wr-select__search-input'), 'mira'),
    pick: () => click(inOverlay('[role="option"]')),
  }),
  fixture('overlays/select-search-virtual', SelectSearchVirtual, {
    type: (_, host) => type(q<HTMLInputElement>(host, '.wr-select__search-input'), 'mira'),
    pick: () => click(inOverlay('[role="option"]')),
  }),
  fixture('overlays/select-projected-search', SelectProjectedSearch, {
    render: bench => bench.shown.set(true),
    open: (_, host) => q<HTMLInputElement>(host, '.wr-select__search-input').focus(),
    type: (_, host) => type(q<HTMLInputElement>(host, '.wr-select__search-input'), 'mira'),
    pick: () => click(inOverlay('[role="option"]')),
  }),
  fixture('overlays/select-multi', SelectMulti, {
    open: (_, host) => click(q(host, '.wr-select__trigger')),
    pickFirst: () => click(optionAt(0)),
    pickSecond: () => click(optionAt(1)),
    pickThird: () => click(optionAt(2)),
    close: () => press('Escape'),
    clear: (_, host) => click(q(host, '.wr-select__clear')),
  }),
  fixture('overlays/select-tag', SelectTag, {
    typeFirst: (_, host) => type(q<HTMLInputElement>(host, '.wr-select__tag-input'), 'urgent'),
    addFirst: (_, host) => press('Enter', q(host, '.wr-select__tag-input')),
    typeSecond: (_, host) => type(q<HTMLInputElement>(host, '.wr-select__tag-input'), 'billing'),
    addSecond: (_, host) => press('Enter', q(host, '.wr-select__tag-input')),
    removeSecond: (_, host) => click(lastIn(host, '.wr-select__chip-remove')),
    removeFirst: (_, host) => click(lastIn(host, '.wr-select__chip-remove')),
  }),
  fixture('overlays/date-picker', DatePicker, {
    open: (_, host) => click(q(host, '.wr-date-picker__trigger')),
    nextMonth: () => click(inOverlay('.wr-calendar__nav--next')),
    pick: () => click(day(15)),
    reset: instance => instance.value.set(new Date(2026, 7, 12)),
  }),
  fixture('overlays/date-picker-datetime', DatePickerDatetime, {
    open: (_, host) => click(q(host, '.wr-date-picker__trigger')),
    nextMonth: () => click(inOverlay('.wr-calendar__nav--next')),
    pick: () => click(day(15)),
    hour: () => click(inOverlay('.wr-time-picker__step--up')),
    close: () => press('Escape'),
    reset: instance => instance.value.set(new Date(2026, 7, 12, 9, 30)),
  }),
  fixture('overlays/date-range-picker', DateRangePicker, {
    open: (_, host) => click(q(host, '.wr-date-picker__trigger')),
    pickStart: () => click(day(5)),
    pickEnd: () => click(day(12)),
  }),
  fixture('overlays/dropdown', Dropdown, {
    open: (_, host) => click(q(host, 'button')),
    submenu: () => click(inOverlay('.wr-dropdown-submenu-trigger')),
    closeSubmenu: () => press('Escape'),
    close: () => press('Escape'),
  }),
  fixture('overlays/context-menu', ContextMenu, {
    open: (_, host) => rightClick(q(host, '.wr-context-menu-host')),
    close: () => press('Escape'),
  }),
  fixture('overlays/popover', Popover, {
    open: (_, host) => click(q(host, 'button')),
    close: () => press('Escape'),
  }),
  fixture('overlays/tooltip', Tooltip, {
    hover: (_, host) => hover(q(host, 'button')),
    unhover: (_, host) => unhover(q(host, 'button')),
  }),
  fixture('overlays/popconfirm', Popconfirm, {
    open: (_, host) => click(q(host, 'button')),
    cancel: () => click(inOverlay('.wr-popconfirm__action--cancel')),
  }),
  fixture('overlays/dialog', Dialog, {
    open: (_, host) => click(q(host, 'button')),
    close: () => press('Escape'),
  }),
  fixture('overlays/drawer', Drawer, {
    open: (_, host) => click(q(host, 'button')),
    close: () => press('Escape'),
  }),
  fixture('overlays/window', FloatingWindow, {
    open: (_, host) => click(q(host, 'button')),
    close: () => click(q(document, '.wr-window__chrome-action--close')),
  }),
  fixture('overlays/window-taskbar', WindowTaskbar, {
    open: (_, host) => click(q(host, 'button')),
    minimise: () => click(q(document, '.wr-window__chrome-action--minimize')),
    resize: () => window.dispatchEvent(new Event('resize')),
    restore: () => click(q(document, '.wr-window-taskbar__tab-restore')),
    close: () => click(q(document, '.wr-window__chrome-action--close')),
  }),
  fixture('overlays/toast', Toast, {
    show: (_, host) => click(q(host, 'button')),
    dismiss: () => {
      for (const button of document.querySelectorAll('.wr-toast__action--close')) click(button);
    },
  }),
  fixture('overlays/command-palette', CommandPalette, {
    open: (_, host) => click(q(host, 'button')),
    type: () => type(q<HTMLInputElement>(document, '.wr-command-palette__search input'), 'file'),
    close: () => press('Escape', q(document, '.wr-command-palette__panel')),
  }),
  fixture('overlays/cascader', Cascader, {
    open: (_, host) => click(q(host, '.wr-cascader__trigger')),
    firstLevel: () => click(q(nth('.wr-cascader__col', 0), '.wr-cascader__opt')),
    secondLevel: () => click(q(nth('.wr-cascader__col', 1), '.wr-cascader__opt')),
    pick: () => click(q(nth('.wr-cascader__col', 2), '.wr-cascader__opt')),
  }),
  fixture('overlays/color-picker', ColorPicker, {
    open: (_, host) => click(q(host, 'button')),
    hue: () => {
      const slider = inOverlay('.wr-color-picker__slider--hue');
      for (let step = 0; step < 10; step++) press('ArrowRight', slider);
    },
    hueBack: () => {
      const slider = inOverlay('.wr-color-picker__slider--hue');
      for (let step = 0; step < 10; step++) press('ArrowLeft', slider);
    },
    close: () => press('Escape'),
  }),
  fixture('overlays/mention', Mention, {
    type: (_, host) => type(q<HTMLTextAreaElement>(host, 'textarea'), '@mi'),
    pick: () => click(inOverlay('.wr-mention-panel__option')),
    clear: (_, host) => clear(q<HTMLTextAreaElement>(host, 'textarea')),
  }),
  fixture('overlays/tour', Tour, {
    start: (_, host) => click(q(host, 'button')),
    next: () => click(q(document, '.wr-tour-popup__action--next')),
    nextAgain: () => click(q(document, '.wr-tour-popup__action--next')),
    finish: () => click(q(document, '.wr-tour-popup__action--next')),
  }),
  fixture('overlays/lightbox', Lightbox, {
    open: (_, host) => click(q(host, '.wr-lightbox__trigger')),
    next: () => click(inOverlay('.wr-lightbox-viewer__nav--next')),
    close: () => click(inOverlay('.wr-lightbox-viewer__close')),
  }),
  fixture('overlays/select-destroyed-open', SelectSingle, {
    open: (_, host) => click(q(host, '.wr-select__trigger')),
  }),
  fixture('overlays/popover-destroyed-open', Popover, {
    open: (_, host) => click(q(host, 'button')),
  }),
];
