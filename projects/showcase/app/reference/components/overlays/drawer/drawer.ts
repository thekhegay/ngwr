import { Component, DestroyRef, computed, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrDrawerClose, WrDrawer, WrDrawerContent, WrDrawerFooter, WrDrawerManager, WrDrawerTitle } from 'ngwr/drawer';
import { WrList, WrListItem } from 'ngwr/list';
import { WrPlatform } from 'ngwr/platform';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';

import { type ChatData, ChatDrawerComponent } from './chat-drawer';
import DrawerPreview from './drawer.preview';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-drawer-page',
  templateUrl: './drawer.html',
  imports: [
    DrawerPreview,
    DocOverviewComponent,
    WrButton,
    WrSegmented,
    WrList,
    WrListItem,
    WrDrawer,
    WrDrawerTitle,
    WrDrawerContent,
    WrDrawerFooter,
    WrDrawerClose,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class DrawerPageComponent {
  private readonly drawers = inject(WrDrawerManager);

  protected readonly open = signal(false);
  protected readonly panelOpen = signal(false);
  protected readonly position = signal<'left' | 'right' | 'top' | 'bottom'>('right');
  protected readonly phone = inject(WrPlatform).media('(max-width: 48rem)');
  protected readonly orders = [
    { id: 4821, client: 'Aster Logistics', total: '$1,240.00', status: 'Packed, leaves Friday' },
    { id: 4822, client: 'Birch & Co', total: '$310.50', status: 'Waiting for payment' },
    { id: 4823, client: 'Cedar Freight', total: '$2,075.00', status: 'Delivered' },
  ] as const;
  protected readonly orderId = signal<number | null>(null);
  protected readonly order = computed(() => this.orders.find(order => order.id === this.orderId()) ?? null);
  protected readonly lastResult = signal<string>('—');
  protected readonly savingOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal('');
  private attempts = 0;
  private timer?: ReturnType<typeof setTimeout>;

  protected readonly positionOptions: readonly WrSegmentedOption<'left' | 'right' | 'top' | 'bottom'>[] = [
    { value: 'left', label: 'Left' },
    { value: 'right', label: 'Right' },
    { value: 'top', label: 'Top' },
    { value: 'bottom', label: 'Bottom' },
  ];

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected readonly snippets = {
    docked: `<div class="orders">
  <wr-list class="orders__list">
    @for (order of orders; track order.id) {
      <wr-list-item interactive (click)="orderId.set(order.id)">{{ order.client }}</wr-list-item>
    }
  </wr-list>

  <wr-drawer
    [open]="order() !== null"
    (openChange)="orderId.set(null)"
    dockAt="(min-width: 80rem)"
    [hasBackdrop]="phone()"
    [width]="phone() ? '100vw' : '18rem'"
  >
    <h2 wrDrawerTitle>Order {{ order()?.id }}</h2>
    <div wrDrawerContent>…</div>
  </wr-drawer>
</div>`,
    dockedTs: `import { WrPlatform } from 'ngwr/platform';

export class Orders {
  protected readonly phone = inject(WrPlatform).media('(max-width: 48rem)');
  protected readonly orderId = signal<number | null>(null);
  protected readonly order = computed(() => this.orders.find(order => order.id === this.orderId()) ?? null);
}`,
    dockedScss: `.orders {
  display: flex;
}

.orders__list {
  flex: 1 1 0;
  min-inline-size: 0;
}`,
    keepOpen: `<wr-drawer [(open)]="open" [keepOpen]="saving()">
  <h2 wrDrawerTitle>Rename folder</h2>
  <div wrDrawerContent>
    @if (error()) {
      <p role="alert">{{ error() }}</p>
    }
  </div>
  <div wrDrawerFooter>
    <wr-btn wrDrawerClose>Cancel</wr-btn>
    <wr-btn color="primary" [loading]="saving()" (click)="save()">Save</wr-btn>
  </div>
</wr-drawer>`,
    keepOpenTs: `export class Folders {
  protected readonly open = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected async save(): Promise<void> {
    this.saving.set(true);
    this.error.set('');
    try {
      await this.api.rename(this.name());
      this.open.set(false);
    } catch {
      this.error.set('The server refused: this name is taken.');
    } finally {
      this.saving.set(false);
    }
  }
}`,
    closeOnPath: `// FiltersComponent writes each filter with router.navigate([], { queryParams }).
this.drawers.open(FiltersComponent, { closeOnNavigation: 'path' });`,

    toastsBelow: `this.drawers.open(FiltersComponent, { toasts: 'below' });

// <wr-drawer [(open)]="open" toasts="below">…</wr-drawer>`,
    basic: `<wr-btn (click)="open.set(true)">Open</wr-btn>

<wr-drawer [(open)]="open" position="right" width="22rem">
  <h2 wrDrawerTitle>Settings</h2>
  <div wrDrawerContent>…</div>
  <div wrDrawerFooter>
    <wr-btn wrDrawerClose>Close</wr-btn>
    <wr-btn color="primary" wrDrawerClose>Save</wr-btn>
  </div>
</wr-drawer>`,
    nonModal: `<wr-drawer [(open)]="open" [hasBackdrop]="false" width="18rem">
  <h2 wrDrawerTitle>Details</h2>
  <div wrDrawerContent>…</div>
</wr-drawer>`,
    service: `import { WrDrawerManager } from 'ngwr/drawer';

export class Inbox {
  private readonly drawers = inject(WrDrawerManager);

  async openChat(threadId: string): Promise<void> {
    const ref = this.drawers.open<ChatComponent, string, ChatData>(ChatComponent, {
      data: { thread: threadId },
      position: 'right',
      width: '24rem',
    });

    const sent = await ref.awaitClose(); // string | undefined
  }
}`,
    serviceContent: `import { WR_DRAWER_DATA, WrDrawerRef } from 'ngwr/drawer';

@Component({...})
export class ChatComponent {
  protected readonly data = inject<ChatData>(WR_DRAWER_DATA);
  private readonly ref = inject<WrDrawerRef<ChatComponent, string>>(WrDrawerRef);

  send(): void {
    this.store.send(this.draft());
    this.ref.close('sent');
  }
}`,
    autoFocus: `this.drawers.open(FiltersComponent, { autoFocus: 'first-tabbable' });

// <wr-drawer [(open)]="open" autoFocus="first-tabbable">…</wr-drawer>`,
    focus: `<wr-drawer [(open)]="open" position="right">
  <h2 wrDrawerTitle>Filters</h2>
  <div wrDrawerContent>
    <wr-form-field label="Search">
      <input wrInput cdkFocusInitial [value]="query()" (input)="onQuery($event)" />
    </wr-form-field>
  </div>
</wr-drawer>`,
  };

  protected readonly drawerApi: readonly DocApiRow[] = [
    { name: 'open', description: 'Open state. Two-way bindable.', type: 'boolean', default: 'false' },
    {
      name: 'position',
      description: 'Side the drawer slides in from.',
      type: "'left' | 'right' | 'top' | 'bottom'",
      default: "'right'",
    },
    { name: 'width', description: 'Width when position is left/right.', type: 'string', default: "'20rem'" },
    { name: 'height', description: 'Height when position is top/bottom.', type: 'string', default: "'16rem'" },
    {
      name: 'hasBackdrop',
      description: 'Show the dimming backdrop and make the drawer modal. `false` gives a non-modal panel.',
      type: 'boolean',
      default: 'true',
    },
    {
      name: 'dockAt',
      description:
        'A media query. While it matches, an open `left` or `right` drawer is a column in the page where the element stands, not an overlay.',
      type: 'string | null',
      default: 'null',
    },
    { name: 'closeOnBackdropClick', description: 'Close when backdrop is clicked.', type: 'boolean', default: 'true' },
    { name: 'closeOnEscape', description: 'Close on Escape.', type: 'boolean', default: 'true' },
    {
      name: 'keepOpen',
      description:
        'Holds the drawer while `true`: Escape, the backdrop, the ✕ and `[wrDrawerClose]` do nothing, and the ✕ is disabled. Setting `open` to `false` still closes.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'closable',
      description: 'Show the built-in dismiss (×) in the top-right corner.',
      type: 'boolean',
      default: 'true',
    },
    {
      name: 'closeLabel',
      description: 'Accessible name for the dismiss button. Falls back to the drawer.close catalog key.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'ariaLabel',
      description:
        'Accessible name for a drawer with no `[wrDrawerTitle]`, set as `aria-label` on the panel. A title wins.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'toasts',
      description: "`'below'` keeps the global toast stack under the drawer while it is open.",
      type: "'above' | 'below'",
      default: "'above'",
    },
    {
      name: 'autoFocus',
      description:
        "Where focus goes on open: the panel (`'dialog'`), the first tabbable element or nothing (`false`). `cdkFocusInitial` always wins.",
      type: "'first-tabbable' | 'dialog' | false",
      default: "'dialog'",
    },
  ];

  protected readonly serviceApi: readonly DocApiRow[] = [
    {
      name: 'open(component, options?)',
      description: 'Opens a component as a drawer. Returns a WrDrawerRef.',
      type: '(component, WrDrawerOptions) => WrDrawerRef',
      default: '—',
    },
  ];

  protected readonly optionsApi: readonly DocApiRow[] = [
    { name: 'data', description: 'Payload exposed to the content via WR_DRAWER_DATA.', type: 'D', default: '—' },
    {
      name: 'closeOnNavigation',
      description:
        "Close the drawer when the URL changes. `'path'` closes it only when the path changes, not the query string or the fragment.",
      type: "boolean | 'path'",
      default: 'true',
    },
    {
      name: 'position',
      description: 'Side the drawer slides in from.',
      type: "'left' | 'right' | 'top' | 'bottom'",
      default: "'right'",
    },
    { name: 'width', description: 'Width when position is left/right.', type: 'string', default: "'20rem'" },
    { name: 'height', description: 'Height when position is top/bottom.', type: 'string', default: "'16rem'" },
    { name: 'maxHeight', description: 'Height cap for top/bottom positions.', type: 'string | null', default: 'null' },
    { name: 'rounded', description: 'Round the leading corners.', type: 'boolean', default: 'false' },
    {
      name: 'safeArea',
      description: 'Pad the trailing edge with the safe-area inset.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'hasBackdrop',
      description: 'Show the dimming backdrop and make the drawer modal. `false` gives a non-modal panel.',
      type: 'boolean',
      default: 'true',
    },
    { name: 'closeOnBackdropClick', description: 'Close when backdrop is clicked.', type: 'boolean', default: 'true' },
    { name: 'closeOnEscape', description: 'Close on Escape.', type: 'boolean', default: 'true' },
    {
      name: 'closable',
      description: 'Show the built-in dismiss (×) in the top-right corner.',
      type: 'boolean',
      default: 'true',
    },
    {
      name: 'panelClass',
      description: 'Extra class(es) on the panel.',
      type: 'WrClassInput',
      default: 'null',
    },
    {
      name: 'closeLabel',
      description: 'Accessible name for the dismiss button. Falls back to the drawer.close catalog key.',
      type: 'string',
      default: '—',
    },
    {
      name: 'ariaLabel',
      description:
        'Accessible name for a drawer with no `[wrDrawerTitle]`, set as `aria-label` on the panel. A title wins.',
      type: 'string',
      default: '—',
    },
    {
      name: 'panelClass',
      description: 'Extra class(es) on the box that slides in, not the CDK pane.',
      type: 'WrClassInput',
      default: '—',
    },
    {
      name: 'toasts',
      description: "`'below'` keeps the global toast stack under the drawer while it is open.",
      type: "'above' | 'below'",
      default: "'above'",
    },
    {
      name: 'autoFocus',
      description:
        "Where focus goes on open: the panel (`'dialog'`), the first tabbable element or nothing (`false`). `cdkFocusInitial` always wins.",
      type: "'first-tabbable' | 'dialog' | false",
      default: "'dialog'",
    },
  ];

  protected readonly injectablesApi: readonly DocApiRow[] = [
    {
      name: 'WR_DRAWER_DATA',
      description: "The data payload passed to open(). undefined when you didn't pass any.",
      type: 'InjectionToken<D>',
      default: '—',
    },
    {
      name: 'WrDrawerRef',
      description:
        'The open drawer’s own ref — call close(result) to dismiss it from the content. `keepOpenWhile(source)` holds the drawer while `source` reads `true`; `close()` and navigation still close, and with several sources it is held while any is `true`. It returns a function that removes the source.',
      type: 'WrDrawerRef<unknown, unknown>',
      default: '—',
    },
    {
      name: 'WR_DRAWER_REF',
      description: 'The same ref, used by `[wrDrawerClose]`. Prefer `inject(WrDrawerRef)`.',
      type: 'InjectionToken<WrDrawerRef<C, R>>',
      default: '—',
    },
  ];

  protected readonly directivesApi: readonly DocApiRow[] = [
    { name: '[wrDrawerTitle]', description: 'Styles the title row.', type: 'directive', default: '—' },
    { name: '[wrDrawerContent]', description: 'Styles the scrollable body.', type: 'directive', default: '—' },
    {
      name: '[wrDrawerFooter]',
      description: 'Styles the footer row.',
      type: 'directive',
      default: '—',
    },
    {
      name: 'align',
      description: 'Horizontal alignment of the footer content.',
      type: "'start' | 'center' | 'end'",
      default: "'end'",
      sub: true,
    },
    {
      name: '[wrDrawerClose]="value?"',
      description:
        'Closes the drawer on click. The value is the close result of a service-opened drawer. Does nothing and is `aria-disabled` while the drawer is held open.',
      type: 'directive',
      default: '—',
    },
  ];

  // A stand-in for the request: 1.5 s, refused the first time.
  protected save(): void {
    this.saving.set(true);
    this.saveError.set('');
    this.timer = setTimeout(() => {
      this.saving.set(false);
      if (++this.attempts === 1) this.saveError.set('The server refused: this name is taken.');
      else this.savingOpen.set(false);
    }, 1500);
  }

  protected async openChat(): Promise<void> {
    const ref = this.drawers.open<ChatDrawerComponent, string, ChatData>(ChatDrawerComponent, {
      data: { thread: 'Dispatch #4821' },
      position: 'right',
      width: '24rem',
    });
    const sent = await ref.awaitClose();
    this.lastResult.set(sent ? `Sent: ${sent}` : 'Cancelled');
  }
}
