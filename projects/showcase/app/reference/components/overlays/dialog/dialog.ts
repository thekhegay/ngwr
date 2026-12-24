import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { WrButton } from 'ngwr/button';
import { WrDialog, type WrDialogIntent, type WrDialogSize } from 'ngwr/dialog';
import { type WrUnsavedChanges, wrUnsavedChangesGuard, wrWarnBeforeUnload } from 'ngwr/dialog/router';

import { ConfirmDialogComponent, type ConfirmData } from './confirm-dialog';
import DialogPreview from './dialog.preview';
import { SavingDialogComponent } from './saving-dialog';
import { SizedDialogComponent } from './sized-dialog';
import { WaitingDialogComponent } from './waiting-dialog';

import {
  DocApiComponent,
  type DocApiRow,
  type DocCodeFile,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

const UNSAVED_GUARD = wrUnsavedChangesGuard({
  title: 'Leave without saving?',
  message: 'The change you made on this page will be lost.',
  confirmLabel: 'Leave',
  cancelLabel: 'Stay',
});

@Component({
  selector: 'ngwr-dialog-page',
  templateUrl: './dialog.html',
  imports: [
    RouterLink,
    DialogPreview,
    DocOverviewComponent,
    WrButton,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class DialogPageComponent implements WrUnsavedChanges {
  private readonly dialog = inject(WrDialog);

  /** The demo's "form": what the guard on this page's own route asks about. */
  protected readonly edited = signal(false);
  readonly wrHasUnsavedChanges = this.edited.asReadonly();

  constructor() {
    // An app writes the guard in its route, as the snippet shows. This page
    // adds it to its own route here, because the showcase's `routing.ts` files
    // stay plain data that build scripts import.
    const route = inject(ActivatedRoute).routeConfig;
    if (route) route.canDeactivate ??= [UNSAVED_GUARD];
    wrWarnBeforeUnload(this.wrHasUnsavedChanges);
  }

  protected readonly lastResult = signal<string>('—');
  protected readonly lastAnswer = signal<string>('-');
  protected readonly lastSignalResult = signal<string>('-');
  protected readonly lastSaveResult = signal<string>('-');

  protected readonly snippets = {
    open: `const ref = dialog.open(ConfirmComponent, {
  data: { title: 'Delete', message: 'Are you sure?' },
  width: '24rem',
});

const ok = await ref.awaitClose();`,
    size: `// 'sm', 'md' or 'lg': the width, the scale and the buttons inside.
this.dialog.open(RenameLampComponent, { size: 'lg' });

// confirm() and alert() take it per call.
await this.dialog.confirm({ title: 'Delete lamp?', size: 'sm' });

// A fixed height: the content scrolls, the footer stays in place.
this.dialog.open(LampListComponent, { size: 'lg', height: '60vh', minWidth: '20rem' });

// Every open() in the app.
provideWr(withDialog({ size: 'sm' }));`,
    sheet: `// A bottom sheet while the screen is 40rem wide or less.
this.dialog.open(RenameLampComponent, { size: 'sm', sheetAt: '(max-width: 40rem)' });

// Every dialog in the app, confirm() and alert() included.
provideWr(withDialog({ sheetAt: '(max-width: 40rem)' }));`,
    fullscreen: `// The whole screen while it is 40rem wide or less.
this.dialog.open(EditLampComponent, { fullscreenAt: '(max-width: 40rem)' });

// Every dialog in the app, confirm() and alert() included.
provideWr(withDialog({ fullscreenAt: '(max-width: 40rem)' }));`,
    template: `<!-- Inside the opened component.
     imports: [WrDialogTitle, WrDialogContent, WrDialogFooter, WrDialogClose] -->
<h2 wrDialogTitle>Delete</h2>
<div wrDialogContent>Are you sure?</div>
<div wrDialogFooter>
  <wr-btn wrDialogClose>Cancel</wr-btn>
  <wr-btn color="danger" [wrDialogClose]="true">Delete</wr-btn>
</div>`,
    selfClose: `import { WR_DIALOG_DATA, WrDialogRef } from 'ngwr/dialog';

@Component({...})
export class EditUserComponent {
  private readonly ref = inject<WrDialogRef<EditUserComponent, boolean>>(WrDialogRef);
  protected readonly data = inject<EditUserData>(WR_DIALOG_DATA);

  save(): void {
    this.store.saveUser(this.form.value);
    this.ref.close(true);
  }
}`,
    injects: `import { WR_DIALOG_DATA, WrDialog } from 'ngwr/dialog';

// OrdersStore comes from the route's providers: the page has it.
@Component({...})
export class OrdersPage {
  private readonly dialog = inject(WrDialog);
  private readonly store = inject(OrdersStore);

  edit(): void {
    this.dialog.open(EditOrder, { data: { store: this.store } });
  }
}

// inject(OrdersStore) would throw here.
@Component({...})
export class EditOrder {
  private readonly store = inject<EditOrderData>(WR_DIALOG_DATA).store;
}`,
    closeButton: `dialog.open(EditUserComponent, { closable: false });
dialog.open(EditUserComponent, { closeLabel: 'Discard changes' });`,
    ariaLabel: `// PhotoViewer renders an image and no [wrDialogTitle].
dialog.open(PhotoViewer, { ariaLabel: 'Photo viewer' });`,
    lifetime: `@Component({...})
export class MyComponent {
  private readonly dialog = inject(WrDialog);
  private readonly destroyRef = inject(DestroyRef);

  async confirmDelete(): Promise<void> {
    const ref = this.dialog.open<ConfirmComponent, boolean>(ConfirmComponent);
    const stop = this.destroyRef.onDestroy(() => ref.close());

    const ok = await ref.awaitClose();
    stop();
    if (ok) this.store.remove();
  }
}

// Or subscribe:
ref.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => { … });`,
    autoFocus: `// One dialog
this.dialog.open(RenameDialog, { autoFocus: 'first-tabbable' });

// The whole app
provideWr(withDialog({ autoFocus: 'first-tabbable' }));`,
    focus: `<!-- cdkFocusInitial needs no import. -->
<h2 wrDialogTitle>Rename project</h2>
<div wrDialogContent>
  <wr-form-field label="Name">
    <input wrInput cdkFocusInitial [(value)]="name" />
  </wr-form-field>
</div>
<div wrDialogFooter>
  <wr-btn wrDialogClose>Cancel</wr-btn>
  <wr-btn color="primary" [wrDialogClose]="name()">Save</wr-btn>
</div>`,
    refResult: `const ref = this.dialog.open<ConfirmComponent, 'saved' | 'discarded'>(ConfirmComponent);

const result = await ref.awaitClose(); // 'saved' | 'discarded' | undefined
if (result === undefined) return;      // dismissed`,
    confirm: `const ok = await this.dialog.confirm({
  title: 'Delete this item?',
  message: 'This cannot be undone.',
  confirmLabel: 'Delete',
  confirmColor: 'danger',
});
if (ok) this.store.remove(item);`,
    alert: `await this.dialog.alert({
  title: 'Range too large',
  message: 'Pick at most 31 days to export.',
  okLabel: 'Close',
  intent: 'danger',
});`,
    intent: `const ok = await this.dialog.confirm({
  title: 'Delete this layer?',
  message: 'Its 12 markers go with it.',
  confirmLabel: 'Delete',
  intent: 'danger', // also confirmColor: 'danger', so with autoFocus: 'first-tabbable' focus starts on cancel
});`,
    tabTitle: `// One dialog.
this.dialog.open(EditLampComponent, { tabTitle: true });

// Every dialog. The option on open() or confirm() still wins.
provideWr(withDialog({ tabTitle: true }));

// The joiner comes from ngwr/meta. The default is ' - '.
provideWr(withDialog({ tabTitle: true }), withMeta({ titleSeparator: ' · ' }));`,
    toastsBelow: `this.dialog.open(EditComponent, { toasts: 'below' });
this.dialog.confirm({ title: 'Discard changes?', toasts: 'below' });`,
    unsavedTranslated: `canDeactivate: [
  wrUnsavedChangesGuard(() => {
    const t = inject(Translations);
    return { title: t('unsaved.title'), confirmLabel: t('unsaved.leave'), cancelLabel: t('unsaved.stay') };
  }),
]`,
    closeWhen: `const ref = this.dialog.open(UploadingComponent);
ref.closeWhen(this.upload.isDone, 'uploaded');

const result = await ref.awaitClose(); // 'uploaded', or undefined when dismissed first`,
  };

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'open(component, options?)',
      description: 'Opens a dialog. Returns a WrDialogRef.',
      type: '(component, WrDialogOptions) => WrDialogRef',
      default: '—',
    },
    {
      name: 'confirm(options)',
      description:
        'Asks a question. `true` only for the confirm button; Escape, the backdrop, cancel, a navigation and app teardown resolve `false`. On the server it resolves `false` at once.',
      type: '(WrDialogConfirmOptions) => Promise<boolean>',
      default: '-',
    },
    {
      name: 'alert(options)',
      description:
        'Shows a message with one button. Resolves with no value from the button, Escape, the backdrop, a navigation and app teardown. On the server it resolves at once.',
      type: '(WrDialogAlertOptions) => Promise<void>',
      default: '-',
    },
    {
      name: 'withDialog(defaults)',
      description:
        'App-wide defaults, as a feature of `provideWr()`. Takes `tabTitle`, `autoFocus`, `size`, `sheetAt` and `fullscreenAt`.',
      type: '(WrDialogDefaults) => WrFeature',
      default: '-',
    },
  ];

  protected readonly keepOpenFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'angular-html',
      code: `<h2 wrDialogTitle>Rename folder</h2>
<div wrDialogContent>
  @if (error()) {
    <wr-alert type="danger" [message]="error()" />
  } @else {
    <p>Press Save, then try Escape, the backdrop and ✕. The first save is refused.</p>
  }
</div>
<div wrDialogFooter>
  <wr-btn wrDialogClose>Cancel</wr-btn>
  <wr-btn color="primary" [loading]="saving()" (click)="save()">Save</wr-btn>
</div>`,
    },
    {
      label: 'TS',
      language: 'angular-ts',
      code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

import { WrAlert } from 'ngwr/alert';
import { WrButton } from 'ngwr/button';
import { WrDialogClose, WrDialogContent, WrDialogFooter, WrDialogRef, WrDialogTitle } from 'ngwr/dialog';

@Component({
  selector: 'app-saving-dialog',
  templateUrl: './saving-dialog.html',
  imports: [WrAlert, WrButton, WrDialogTitle, WrDialogContent, WrDialogFooter, WrDialogClose],
})
export class SavingDialogComponent {
  private readonly ref = inject<WrDialogRef<SavingDialogComponent, string>>(WrDialogRef);

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  private attempts = 0;

  // A stand-in for the request: 1.5 s, refused the first time.
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.ref.keepOpenWhile(this.saving);
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected save(): void {
    this.saving.set(true);
    this.error.set('');
    this.timer = setTimeout(() => {
      this.saving.set(false);
      if (++this.attempts === 1) this.error.set('The server refused: this name is taken.');
      else this.ref.close('saved');
    }, 1500);
  }
}`,
    },
  ];

  protected readonly unsavedFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'angular-html',
      code: `<wr-btn color="primary" (click)="edited.set(true)">Make a change</wr-btn>
<wr-btn (click)="edited.set(false)">Save</wr-btn>
<span>Unsaved changes: {{ edited() ? 'yes' : 'no' }}</span>`,
    },
    {
      label: 'TS',
      language: 'angular-ts',
      code: `import { Component, signal } from '@angular/core';
import type { Routes } from '@angular/router';

import { WrButton } from 'ngwr/button';
import { type WrUnsavedChanges, wrUnsavedChangesGuard, wrWarnBeforeUnload } from 'ngwr/dialog/router';

@Component({
  selector: 'app-editor',
  templateUrl: './editor.html',
  imports: [WrButton],
})
export class Editor implements WrUnsavedChanges {
  protected readonly edited = signal(false);
  // With a form: computed(() => this.order().dirty())
  readonly wrHasUnsavedChanges = this.edited.asReadonly();

  constructor() {
    // Optional: closing or reloading the tab asks too.
    wrWarnBeforeUnload(this.wrHasUnsavedChanges);
  }
}

export const routes: Routes = [
  {
    path: 'edit',
    component: Editor,
    canDeactivate: [
      wrUnsavedChangesGuard({
        title: 'Leave without saving?',
        message: 'The change you made on this page will be lost.',
        confirmLabel: 'Leave',
        cancelLabel: 'Stay',
      }),
    ],
  },
];`,
    },
  ];

  protected readonly unsavedApi: readonly DocApiRow[] = [
    {
      name: 'wrUnsavedChangesGuard(question)',
      description:
        "The guard, for a route's `canDeactivate`. `question` is the options of `confirm()`, or a function returning them that runs in the guard's injection context each time it asks. On the server a page with unsaved changes stays.",
      type: '(WrDialogConfirmOptions | (() => WrDialogConfirmOptions)) => CanDeactivateFn<WrUnsavedChanges>',
      default: '-',
    },
    {
      name: 'WrUnsavedChanges',
      description:
        'What the routed component implements: whether leaving now would lose something. A `computed` satisfies it.',
      type: '{ wrHasUnsavedChanges(): boolean }',
      default: '-',
    },
    {
      name: 'wrWarnBeforeUnload(unsaved)',
      description:
        'Makes the browser ask before the tab is closed or reloaded while `unsaved()` is `true`. Reads signals; the `beforeunload` listener is attached only while it is `true` and removed with the injection context. Needs an injection context. Does nothing on the server.',
      type: '(unsaved: () => boolean) => void',
      default: '-',
    },
  ];

  protected readonly confirmApi: readonly DocApiRow[] = [
    {
      name: 'WrDialogConfirmOptions',
      description:
        'Argument of `confirm()`. Also takes `size`, `width`, `maxWidth`, `panelClass`, `closeOnBackdropClick`, `closeOnEscape`, `closeOnNavigation`, `tabTitle`, `autoFocus`, `toasts`, `sheetAt` and `fullscreenAt` from `WrDialogOptions`.',
      type: 'interface',
      default: '-',
    },
    { name: 'title', description: 'The question. Names the dialog.', type: 'string', default: '-', sub: true },
    {
      name: 'message',
      description: 'Plain text under the title, never HTML. Describes the dialog.',
      type: 'string',
      default: '-',
      sub: true,
    },
    {
      name: 'confirmLabel',
      description: 'Confirm button text. Falls back to the common.ok catalog key.',
      type: 'string',
      default: '-',
      sub: true,
    },
    {
      name: 'cancelLabel',
      description: 'Cancel button text. Falls back to the common.cancel catalog key.',
      type: 'string',
      default: '-',
      sub: true,
    },
    {
      name: 'confirmColor',
      description:
        'Color of the confirm button. `danger` also puts initial focus on cancel under `autoFocus: "first-tabbable"`.',
      type: 'WrColor',
      default: "'primary', or the `intent` when that is `danger` or `warning`",
      sub: true,
    },
    {
      name: 'intent',
      description:
        'A decorative icon before the title. `danger` and `warning` also color the confirm button unless `confirmColor` is set.',
      type: 'WrDialogIntent',
      default: '-',
      sub: true,
    },
  ];

  protected readonly alertApi: readonly DocApiRow[] = [
    {
      name: 'WrDialogAlertOptions',
      description:
        'Argument of `alert()`. Also takes `size`, `width`, `maxWidth`, `panelClass`, `closeOnBackdropClick`, `closeOnEscape`, `closeOnNavigation`, `tabTitle`, `autoFocus`, `toasts`, `sheetAt` and `fullscreenAt` from `WrDialogOptions`.',
      type: 'interface',
      default: '-',
    },
    { name: 'title', description: 'The headline. Names the dialog.', type: 'string', default: '-', sub: true },
    {
      name: 'message',
      description: 'Plain text under the title, never HTML. Describes the dialog.',
      type: 'string',
      default: '-',
      sub: true,
    },
    {
      name: 'okLabel',
      description: 'Button text. Falls back to the common.ok catalog key.',
      type: 'string',
      default: '-',
      sub: true,
    },
    {
      name: 'intent',
      description: 'A decorative icon before the title.',
      type: "'info' | 'success' | 'warning' | 'danger'",
      default: '-',
      sub: true,
    },
  ];

  protected readonly refApi: readonly DocApiRow[] = [
    {
      name: 'WrDialogRef<C, R>',
      description: 'Returned by `open()` and injectable inside the dialog. `C` is the component, `R` the result.',
      type: 'class',
    },
    {
      name: 'close(result?)',
      description: 'Close the dialog, optionally with a result. A second call does nothing.',
      type: '(result?: R) => void',
      sub: true,
    },
    {
      name: 'awaitClose()',
      description: 'Resolves with the close result.',
      type: '() => Promise<R | undefined>',
      sub: true,
    },
    {
      name: 'closeWhen(source, result?)',
      description:
        'Closes with `result` once `source` reads `true`. The watcher dies with the dialog, so nothing leaks and no injection context is needed.',
      type: '(Signal<boolean>, R?) => void',
      sub: true,
    },
    {
      name: 'keepOpenWhile(source)',
      description:
        'Holds the dialog while `source` reads `true`: Escape, the backdrop, the ✕ and `[wrDialogClose]` do nothing, and the ✕ is disabled. `close()`, `closeWhen()` and navigation still close. Several sources: held while any is `true`. Returns a function that removes the source.',
      type: '(Signal<boolean>) => () => void',
      sub: true,
    },
    {
      name: 'closed',
      description: 'The same result as an Observable. Emits once, then completes; a late subscriber still gets it.',
      type: 'ReplaySubject<R | undefined>',
      sub: true,
    },
    {
      name: 'componentInstance',
      description: 'The opened component. Throws if read from its own constructor.',
      type: 'C',
      sub: true,
    },
    {
      name: 'overlayRef',
      description: 'The underlying CDK `OverlayRef`. Never dispose it; call `close()`.',
      type: 'OverlayRef',
      sub: true,
    },
  ];

  protected readonly optionsApi: readonly DocApiRow[] = [
    {
      name: 'WrDialogOptions',
      description: 'Second argument of `open()`. Every field is optional.',
      type: 'interface',
      default: '—',
    },
    {
      name: 'data',
      description: 'Payload exposed to the content via WR_DIALOG_DATA.',
      type: 'D',
      default: '—',
      sub: true,
    },
    {
      name: 'role',
      description: 'An `alertdialog` is also described by its `[wrDialogContent]`.',
      type: "'dialog' | 'alertdialog'",
      default: "'dialog'",
      sub: true,
    },
    {
      name: 'size',
      description:
        'Width step, read from `--wr-dialog-width-<size>`, and the scale of the dialog and of the `wr-btn`s inside. The default comes from `withDialog()`, for `open()` only.',
      type: "'sm' | 'md' | 'lg'",
      default: '—',
      sub: true,
    },
    {
      name: 'sheetAt',
      description:
        'A media query. While it matches, the dialog is a bottom sheet: full width, on the bottom edge. `null` turns off the default from `withDialog()`.',
      type: 'string | null',
      default: '—',
      sub: true,
    },
    {
      name: 'fullscreenAt',
      description:
        'A media query. While it matches, the dialog takes the whole viewport. Wins over `sheetAt`. `null` turns off the default from `withDialog()`.',
      type: 'string | null',
      default: '-',
      sub: true,
    },
    {
      name: 'width',
      description: 'Panel width — any CSS length. Wins over the width of a `size`.',
      type: 'string',
      default: '—',
      sub: true,
    },
    {
      name: 'minWidth',
      description: 'Panel minimum width, in place of `--wr-dialog-min-width`. It wins over the viewport gutter.',
      type: 'string',
      default: '—',
      sub: true,
    },
    { name: 'maxWidth', description: 'Panel maximum width.', type: 'string', default: '—', sub: true },
    {
      name: 'height',
      description: 'Panel height — any CSS length. `[wrDialogContent]` scrolls inside it.',
      type: 'string',
      default: '—',
      sub: true,
    },
    {
      name: 'maxHeight',
      description: 'Panel maximum height, in place of the viewport gutter.',
      type: 'string',
      default: '—',
      sub: true,
    },
    {
      name: 'closeOnBackdropClick',
      description: 'Close when the backdrop is clicked.',
      type: 'boolean',
      default: 'true',
      sub: true,
    },
    { name: 'closeOnEscape', description: 'Close on Escape.', type: 'boolean', default: 'true', sub: true },
    {
      name: 'closeOnNavigation',
      description:
        "Close when the URL changes. `'path'` closes only when the path changes, not the query string or the fragment.",
      type: "boolean | 'path'",
      default: 'true',
      sub: true,
    },
    {
      name: 'closable',
      description: 'Show the built-in dismiss (×) in the top-right corner.',
      type: 'boolean',
      default: 'true',
      sub: true,
    },
    {
      name: 'closeLabel',
      description: 'Accessible name for the dismiss button. Falls back to the dialog.close catalog key.',
      type: 'string',
      default: '—',
      sub: true,
    },
    {
      name: 'ariaLabel',
      description:
        'Accessible name for a dialog with no `[wrDialogTitle]`, set as `aria-label` on the panel. A title wins.',
      type: 'string',
      default: '—',
      sub: true,
    },
    {
      name: 'panelClass',
      description: 'Extra class(es) on the panel.',
      type: 'string | readonly string[]',
      default: '—',
      sub: true,
    },
    {
      name: 'tabTitle',
      description:
        'The browser tab reads the dialog title in front of the page title while the dialog is open. The default comes from `withDialog()`.',
      type: 'boolean',
      default: 'false',
      sub: true,
    },
    {
      name: 'toasts',
      description: "`'below'` keeps the global toast stack under this dialog while it is open.",
      type: "'above' | 'below'",
      default: "'above'",
      sub: true,
    },
  ];

  protected readonly injectablesApi: readonly DocApiRow[] = [
    {
      name: 'WR_DIALOG_DATA',
      description: "The data payload passed to open(). undefined when you didn't pass any.",
      type: 'InjectionToken<D>',
      default: '—',
    },
    {
      name: 'WrDialogRef',
      description: 'The open dialog’s own ref — call close(result) to dismiss it from the content.',
      type: 'WrDialogRef<unknown, unknown>',
      default: '—',
    },
    {
      name: 'WR_DIALOG_REF',
      description: 'The same ref, used by `[wrDialogClose]`. Prefer `inject(WrDialogRef)`.',
      type: 'InjectionToken<WrDialogRef<C, R>>',
      default: '—',
    },
  ];

  protected readonly directivesApi: readonly DocApiRow[] = [
    {
      name: '[wrDialogTitle]',
      description: 'Styles the title row, and supplies the panel’s `aria-labelledby`. Import `WrDialogTitle`.',
      type: 'directive',
      default: '—',
    },
    {
      name: '[wrDialogContent]',
      description: 'Styles the scrollable body. Import `WrDialogContent`.',
      type: 'directive',
      default: '—',
    },
    {
      name: 'id',
      description: 'The element id, which an `alertdialog` names in `aria-describedby`.',
      type: 'string',
      // eslint-disable-next-line no-template-curly-in-string -- `check:api-docs` compares this with the source
      default: '`wr-dialog-content-${++uid}`',
      sub: true,
    },
    {
      name: '[wrDialogFooter]',
      description: 'Styles the footer. Import `WrDialogFooter`.',
      type: 'directive',
      default: '—',
    },
    {
      name: 'align',
      description: 'Footer alignment.',
      type: "'start' | 'center' | 'end'",
      default: "'end'",
      sub: true,
    },
    {
      name: '[wrDialogClose]',
      description:
        'Closes the dialog when clicked. Does nothing and is `aria-disabled` while `keepOpenWhile()` holds the dialog. Import `WrDialogClose`.',
      type: 'directive',
      default: '—',
    },
    {
      name: 'wrDialogClose',
      description: 'Value passed to `close()`. Bare attribute closes with `undefined`.',
      type: 'R | undefined',
      default: 'undefined',
      sub: true,
    },
  ];

  protected async openConfirm(): Promise<void> {
    const ref = this.dialog.open<ConfirmDialogComponent, boolean, ConfirmData>(ConfirmDialogComponent, {
      data: { title: 'Delete item?', message: 'This action cannot be undone.' },
      width: '24rem',
    });
    const result = await ref.awaitClose();
    this.lastResult.set(result === true ? 'Confirmed' : 'Cancelled');
  }

  protected openSized(size: WrDialogSize): void {
    this.dialog.open<SizedDialogComponent, boolean, WrDialogSize>(SizedDialogComponent, { data: size, size });
  }

  protected openSheet(): void {
    this.dialog.open<SizedDialogComponent, boolean, WrDialogSize>(SizedDialogComponent, {
      data: 'sm',
      size: 'sm',
      sheetAt: '(max-width: 40rem)',
    });
  }

  protected openFullscreen(): void {
    this.dialog.open<SizedDialogComponent, boolean, WrDialogSize>(SizedDialogComponent, {
      data: 'md',
      fullscreenAt: '(max-width: 40rem)',
    });
  }

  protected openNamed(): void {
    this.dialog.open<ConfirmDialogComponent, boolean, ConfirmData>(ConfirmDialogComponent, {
      data: { title: 'Delete item?', message: 'The tab is named after this dialog until it closes.' },
      width: '24rem',
      tabTitle: true,
    });
  }

  protected async ask(): Promise<void> {
    const ok = await this.dialog.confirm({
      title: 'Save changes?',
      message: 'The draft is kept either way.',
      confirmLabel: 'Save',
    });
    this.lastAnswer.set(String(ok));
  }

  protected async askDanger(): Promise<void> {
    const ok = await this.dialog.confirm({
      title: 'Delete this item?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
      confirmColor: 'danger',
    });
    this.lastAnswer.set(String(ok));
  }

  protected async exportRange(): Promise<void> {
    await this.dialog.alert({
      title: 'Range too large',
      message: 'Pick at most 31 days to export.',
      okLabel: 'Close',
      intent: 'danger',
    });
  }

  protected async askIntent(intent: WrDialogIntent): Promise<void> {
    const copy: Record<WrDialogIntent, { title: string; message: string; confirmLabel: string }> = {
      danger: { title: 'Delete this layer?', message: 'Its 12 markers go with it.', confirmLabel: 'Delete' },
      warning: { title: 'Overwrite the file?', message: 'export.csv already exists.', confirmLabel: 'Overwrite' },
      info: { title: 'Share this map?', message: 'Anyone with the link can view it.', confirmLabel: 'Share' },
      success: { title: 'Publish this map?', message: 'Every check has passed.', confirmLabel: 'Publish' },
    };
    const ok = await this.dialog.confirm({ ...copy[intent], intent });
    this.lastAnswer.set(String(ok));
  }

  protected async openSaving(): Promise<void> {
    const ref = this.dialog.open<SavingDialogComponent, string>(SavingDialogComponent, { width: '24rem' });
    this.lastSaveResult.set((await ref.awaitClose()) ?? 'dismissed');
  }

  protected async openUntilDone(): Promise<void> {
    const done = signal(false);
    const ref = this.dialog.open<WaitingDialogComponent, string>(WaitingDialogComponent, { width: '24rem' });
    ref.closeWhen(done, 'uploaded');
    setTimeout(() => done.set(true), 3000);
    const result = await ref.awaitClose();
    this.lastSignalResult.set(result ?? 'dismissed');
  }
}
