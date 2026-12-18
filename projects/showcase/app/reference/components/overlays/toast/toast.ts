import { Component, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCheckbox } from 'ngwr/checkbox';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrToast, type WrToastMode, WrToastOutlet, type WrToastPosition, type WrToastType } from 'ngwr/toast';

import ToastPreview from './toast.preview';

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

type Intent = Exclude<WrToastType, 'loading'>;

@Component({
  selector: 'ngwr-toast-page',
  templateUrl: './toast.html',
  imports: [
    ToastPreview,
    DocOverviewComponent,
    WrButton,
    WrCheckbox,
    WrSegmented,
    WrToastOutlet,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class ToastPageComponent {
  private readonly toast = inject(WrToast);

  protected readonly position = signal<WrToastPosition>('top-end');
  protected readonly mode = signal<WrToastMode>('stack');
  protected readonly showProgress = signal(true);
  protected readonly showCopy = signal(false);
  protected readonly files = signal<readonly string[]>(['Report.pdf', 'Photo.png', 'Notes.txt']);

  protected readonly modeOptions: readonly WrSegmentedOption<WrToastMode>[] = [
    { value: 'stack', label: 'Stack (Sonner)' },
    { value: 'list', label: 'List' },
  ];

  protected onModeChange(value: WrToastMode): void {
    this.mode.set(value);
    this.toast.setMode(value);
  }

  protected readonly positionOptions: readonly WrSegmentedOption<WrToastPosition>[] = [
    { value: 'top-start', label: 'Top start' },
    { value: 'top', label: 'Top' },
    { value: 'top-end', label: 'Top end' },
    { value: 'bottom-start', label: 'Bottom start' },
    { value: 'bottom', label: 'Bottom' },
    { value: 'bottom-end', label: 'Bottom end' },
  ];

  protected readonly positionRows: readonly (readonly WrSegmentedOption<WrToastPosition>[])[] = [
    this.positionOptions.slice(0, 3),
    this.positionOptions.slice(3),
  ];

  protected readonly snippets = {
    config: `import { bootstrapApplication } from '@angular/platform-browser';
import { provideWr } from 'ngwr';
import { withToast } from 'ngwr/toast';

import { AppComponent } from './app/app';

bootstrapApplication(AppComponent, {
  providers: [
    provideWr(
      withToast({
        position: 'bottom-end',
        duration: 5000,
        showProgress: true,
        showCopy: true,
        maxStack: 5,
        labels: {
          close: 'Закрыть',
          copy: 'Копировать',
          copied: 'Скопировано',
          closeAll: 'Закрыть все',
        },
      }),
    ),
  ],
});`,

    show: `this.toast.show({
  type: 'success',
  title: 'Saved',
  message: 'Profile updated.',
});`,

    shorthands: `this.toast.success('Profile updated.');
this.toast.danger('Network error', { title: 'Failed', duration: 0 });`,

    parts: `this.toast.show({ title: 'Saved', message: '' });
this.toast.show({ message: 'Link copied' });`,

    overrides: `this.toast.show({
  message: 'Permalink copied to clipboard',
  position: 'bottom',
  showCopy: true,
  duration: 6000,
});`,

    action: `const index = this.files().indexOf(file);
this.files.update(files => files.filter(f => f !== file));

this.toast.show({
  message: \`\${file} deleted\`,
  duration: 8000,
  action: {
    label: 'Undo',
    run: () => this.files.update(files => [...files.slice(0, index), file, ...files.slice(index)]),
  },
});`,

    persistent: `this.toast.show({
  type: 'danger',
  message: 'Network error',
  duration: 0, // no auto-dismiss
});`,

    update: `const ref = this.toast.loading('Saving');
ref.update({ type: 'success', message: 'Saved' });

const user = await this.toast.promise(this.save(), {
  loading: 'Saving',
  success: user => \`Saved \${user.name}\`,
  error: 'Not saved',
});`,

    repeats: `<wr-btn color="danger" (click)="failKeyed()">Fail again</wr-btn>
<wr-btn color="danger" outlined (click)="fail()">Fail again</wr-btn>`,

    repeatsTs: `private failures = 0;

protected failKeyed(): void {
  this.toast.danger(\`No connection (\${++this.failures})\`, { key: 'offline' });
}

protected fail(): void {
  this.toast.danger(\`No connection (\${++this.failures})\`);
}`,

    position: `this.toast.setPosition('bottom-end');`,

    outlet: `<div class="map" style="position: relative">
  <wr-toast-outlet name="alarms" position="top" [maxStack]="3" />
</div>`,

    outletShow: `this.toast.show({ type: 'danger', message: 'Door forced', outlet: 'alarms' });

this.toast.dismissAll('alarms');`,

    outletOrder: `wr-toast-outlet {
  z-index: 3; /* under a panel at 4, over the map */
}`,

    scope: `const ref = this.toast.show({ message: 'Uploading…', duration: 0 });
await this.upload();
ref.dismiss();`,
  };

  protected readonly serviceApi: readonly DocApiRow[] = [
    {
      name: 'show(options)',
      description:
        'Opens a toast and returns a handle (`update()`, `dismiss()`). With a `key` already in the stack, updates that toast.',
      type: '(WrToastOptions) => WrToastRef',
      default: '—',
    },
    {
      name: 'info(message, options?)',
      description: "`show()` with `type: 'info'`. `options` is `WrToastOptions` without `message` and `type`.",
      type: "(string, Omit<WrToastOptions, 'message' | 'type'>?) => WrToastRef",
      default: '—',
    },
    {
      name: 'success(message, options?)',
      description: "`show()` with `type: 'success'`.",
      type: "(string, Omit<WrToastOptions, 'message' | 'type'>?) => WrToastRef",
      default: '—',
    },
    {
      name: 'warning(message, options?)',
      description: "`show()` with `type: 'warning'`.",
      type: "(string, Omit<WrToastOptions, 'message' | 'type'>?) => WrToastRef",
      default: '—',
    },
    {
      name: 'danger(message, options?)',
      description: "`show()` with `type: 'danger'`.",
      type: "(string, Omit<WrToastOptions, 'message' | 'type'>?) => WrToastRef",
      default: '—',
    },
    {
      name: 'loading(message, options?)',
      description: "`show()` with `type: 'loading'`: a spinner, no auto-dismiss until updated to another type.",
      type: "(string, Omit<WrToastOptions, 'message' | 'type'>?) => WrToastRef",
      default: '—',
    },
    {
      name: 'promise(promise, messages, options?)',
      description:
        'A `loading` toast that becomes `success` or `danger` in place when the promise settles. Returns the same promise.',
      type: "(Promise<T>, WrToastPromiseMessages<T>, Omit<WrToastOptions, 'message' | 'type'>?) => Promise<T>",
      default: '—',
    },
    { name: 'dismiss(id)', description: 'Removes a single toast by id.', type: '(number) => void', default: '—' },
    {
      name: 'dismissAll(outlet?)',
      description: 'Removes every toast of the global stack, or of the named outlet. Never both.',
      type: '(string?) => void',
      default: '—',
    },
    {
      name: 'setPosition(position)',
      description: 'Move the stack to another corner.',
      type: '(WrToastPosition) => void',
      default: '—',
    },
    {
      name: 'setMode(mode)',
      description: 'Switch the stack layout.',
      type: '(WrToastMode) => void',
      default: '—',
    },
  ];

  protected readonly refApi: readonly DocApiRow[] = [
    { name: 'id', description: 'The id `dismiss(id)` takes.', type: 'number' },
    { name: 'options', description: 'What the toast shows now, updates applied.', type: 'WrToastOptions' },
    {
      name: 'update(patch)',
      description:
        'Changes the toast in place and starts its countdown again. Takes every option but `key`, `outlet` and `position`.',
      type: '(WrToastUpdate) => void',
    },
    { name: 'dismiss()', description: 'Removes the toast.', type: '() => void' },
  ];

  protected readonly optionsApi: readonly DocApiRow[] = [
    {
      name: 'type',
      description: 'Visual variant. `loading` draws a spinner and never closes on its own.',
      type: "'info' | 'success' | 'warning' | 'danger' | 'loading'",
      default: "'info'",
    },
    { name: 'title', description: 'Optional heading.', type: 'string', default: '—' },
    { name: 'message', description: "Body text. `''` for a title-only toast.", type: 'string', required: true },
    {
      name: 'duration',
      description: 'Auto-dismiss after N ms. 0 disables. Falls back to global config. Ignored while `loading`.',
      type: 'number',
      default: 'config.duration',
    },
    {
      name: 'action',
      description: 'A text button such as "Undo". Pressing it closes the toast and calls `run` once.',
      type: '{ label: string; run: () => void }',
    },
    { name: 'closable', description: 'Show close (×) button.', type: 'boolean', default: 'true' },
    {
      name: 'position',
      description: 'Corner of the stack. Moves the toasts already on screen too.',
      type: 'WrToastPosition',
      default: 'config.position',
    },
    {
      name: 'outlet',
      description: 'Name of the `<wr-toast-outlet>` that renders the toast. Omitted: the global stack.',
      type: 'string',
    },
    {
      name: 'key',
      description:
        'Names what the toast is about. While a toast with this key is in the same stack, `show()` updates it and adds none.',
      type: 'string',
    },
    {
      name: 'showProgress',
      description: 'Override the progress bar visibility.',
      type: 'boolean',
      default: 'config.showProgress',
    },
    {
      name: 'showCopy',
      description: 'Override the copy button visibility.',
      type: 'boolean',
      default: 'config.showCopy',
    },
    {
      name: 'class',
      description: "Extra classes on this toast's box, not the overlay pane.",
      type: 'WrClassInput',
    },
  ];

  protected readonly outletApi = API.WrToastOutlet;

  protected readonly configApi: readonly DocApiRow[] = [
    {
      name: 'position',
      description: 'Default corner the stack renders in.',
      type: 'WrToastPosition',
      default: "'top-end'",
    },
    {
      name: 'mode',
      description: 'Layout for several toasts: a cascade or a column.',
      type: 'WrToastMode',
      default: "'stack'",
    },
    { name: 'duration', description: 'Default auto-dismiss in ms. 0 disables.', type: 'number', default: '4000' },
    { name: 'showProgress', description: 'Render a countdown bar; pauses on hover.', type: 'boolean', default: 'true' },
    { name: 'showCopy', description: 'Render a copy-message button on each toast.', type: 'boolean', default: 'false' },
    {
      name: 'showCloseAll',
      description: 'Render a "Close all" button above the stack.',
      type: 'boolean',
      default: 'true',
    },
    {
      name: 'closeAllThreshold',
      description: 'Minimum stack size before "Close all" appears.',
      type: 'number',
      default: '2',
    },
    {
      name: 'maxStack',
      description: 'Max visible toasts. Extra toasts wait in a queue. 0 = unlimited.',
      type: 'number',
      default: '5',
    },
    {
      name: 'labels',
      description: 'UI strings. Override any one of them.',
      type: '{ close; copy; copied; closeAll }',
      default: '—',
    },
  ];

  protected fire(type: Intent): void {
    this.toast.show({
      type,
      title: this.titleFor(type),
      message: this.messageFor(type),
      showProgress: this.showProgress(),
      showCopy: this.showCopy(),
    });
  }

  protected fireShorthand(type: Intent): void {
    this.toast[type](this.messageFor(type), { showProgress: this.showProgress(), showCopy: this.showCopy() });
  }

  protected fireStack(): void {
    for (let i = 1; i <= 3; i++) {
      this.toast.show({
        type: 'info',
        title: `Notification #${i}`,
        message: 'Click "Close all" to dismiss the stack at once.',
        showProgress: this.showProgress(),
      });
    }
  }

  protected removeFile(file: string): void {
    const index = this.files().indexOf(file);
    this.files.update(files => files.filter(f => f !== file));
    this.toast.show({
      message: `${file} deleted`,
      duration: 8000,
      showProgress: this.showProgress(),
      action: {
        label: 'Undo',
        run: () => this.files.update(files => [...files.slice(0, index), file, ...files.slice(index)]),
      },
    });
  }

  protected fireUpdate(): void {
    const ref = this.toast.loading('Saving');
    setTimeout(() => ref.update({ type: 'success', message: 'Saved' }), 2000);
  }

  protected firePromise(ok: boolean): void {
    const work = new Promise<string>((resolve, reject) =>
      setTimeout(() => (ok ? resolve('Report.pdf') : reject(new Error('offline'))), 2000)
    );
    void this.toast.promise(work, {
      loading: 'Uploading',
      success: file => `${file} uploaded`,
      error: error => `Not uploaded: ${(error as Error).message}`,
    });
  }

  private failures = 0;

  protected failKeyed(): void {
    this.toast.danger(`No connection (${++this.failures})`, { key: 'offline' });
  }

  protected fail(): void {
    this.toast.danger(`No connection (${++this.failures})`);
  }

  protected firePersistent(): void {
    this.toast.show({
      type: 'warning',
      title: 'Read me',
      message: 'No timeout — dismiss me manually.',
      duration: 0,
    });
  }

  protected fireTitleOnly(): void {
    this.toast.show({
      type: 'success',
      title: 'Saved',
      message: '',
      showProgress: this.showProgress(),
      showCopy: this.showCopy(),
    });
  }

  protected fireMessageOnly(): void {
    this.toast.show({
      message: 'Link copied to clipboard',
      showProgress: this.showProgress(),
      showCopy: this.showCopy(),
    });
  }

  protected fireCopy(): void {
    this.toast.show({
      message: 'Permalink copied to clipboard. Try the copy button →',
      showCopy: true,
      showProgress: this.showProgress(),
    });
  }

  protected onPositionChange(value: WrToastPosition | null): void {
    if (!value) return;
    this.position.set(value);
    this.toast.setPosition(value);
  }

  protected firePosition(): void {
    this.toast.show({
      type: 'info',
      title: 'Positioned toast',
      message: `Fired at "${this.position()}".`,
      position: this.position(),
      showProgress: this.showProgress(),
    });
  }

  private alarm = 0;

  protected fireOutlet(count = 1): void {
    for (let i = 0; i < count; i++) {
      this.toast.show({ type: 'danger', message: `Alarm ${++this.alarm}`, outlet: 'demo' });
    }
  }

  protected fireGlobal(): void {
    this.toast.show({ message: 'A global toast, in the top layer.' });
  }

  protected dismissOutlet(): void {
    this.toast.dismissAll('demo');
  }

  protected dismissAll(): void {
    this.toast.dismissAll();
  }

  private titleFor(type: Intent): string {
    return { info: 'Heads up', success: 'Saved', warning: 'Careful', danger: 'Failed' }[type];
  }

  private messageFor(type: Intent): string {
    return {
      info: 'Just a friendly note.',
      success: 'Profile updated.',
      warning: 'This action will affect 3 items.',
      danger: 'Something went wrong. Try again.',
    }[type];
  }
}
