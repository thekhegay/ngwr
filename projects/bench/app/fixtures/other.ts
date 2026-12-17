import { Component, inject, signal } from '@angular/core';

import { WrAffix } from 'ngwr/affix';
import { WrAnchor, type WrAnchorLink } from 'ngwr/anchor';
import { WrBackTop } from 'ngwr/back-top';
import { WrBusy } from 'ngwr/busy';
import { WrButton } from 'ngwr/button';
import { WrCollapse, WrCollapseGroup } from 'ngwr/collapse';
import { WrCompare } from 'ngwr/compare';
import { WrCopyValue } from 'ngwr/copy-value';
import { WrCountUp, WrCounter } from 'ngwr/counter';
import { WrDateStamp } from 'ngwr/date-stamp';
import { WrAutosize, WrClickOutside, WrCopyToClipboard, WrFitText, WrInView } from 'ngwr/directives';
import { WrHotkeyBinding } from 'ngwr/hotkey';
import { WrImageCropper } from 'ngwr/image-cropper';
import { WrLoadingBar, WrLoadingBarComponent } from 'ngwr/loading-bar';
import { WrProgress, type WrProgressMark } from 'ngwr/progress';
import { WrPullToRefresh } from 'ngwr/pull-to-refresh';
import { WrQr } from 'ngwr/qr';
import { WrResizable } from 'ngwr/resizable';
import { WrScrollFollow } from 'ngwr/scroll';
import { WrSpeedDial, type WrSpeedDialAction } from 'ngwr/speed-dial';
import { WrStatisticCountdown } from 'ngwr/statistic';
import { WrStorage } from 'ngwr/storage';
import { WrToolbar } from 'ngwr/toolbar';

import { click, drag, press, q, scroll, type } from '../dom';
import { type BenchFixture, fixture } from '../fixture';

function nth(root: ParentNode, selector: string, index: number): HTMLElement {
  const found = root.querySelectorAll<HTMLElement>(selector)[index];
  if (!found) throw new Error(`bench: nothing matches "${selector}" at ${index}`);
  return found;
}

function centre(target: Element): [number, number] {
  const { left, top, width, height } = target.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
}

@Component({
  selector: 'bench-affix',
  imports: [WrAffix],
  template: `
    <div class="bench-box bench-box--scroll">
      <header wrAffix style="padding: 12px; background: var(--wr-color-surface)" (wrAffixChange)="stuck.set($event)">
        Invoices {{ stuck() ? '(pinned)' : '' }}
      </header>
      <div style="height: 1600px; padding: 12px">Twenty pages of invoices.</div>
    </div>
  `,
})
class Affix {
  readonly stuck = signal(false);
}

const ANCHOR_LINKS: readonly WrAnchorLink[] = [
  { id: 'intro', label: 'Introduction' },
  { id: 'install', label: 'Installation', children: [{ id: 'install-npm', label: 'With npm' }] },
  { id: 'usage', label: 'Usage' },
  { id: 'api', label: 'API' },
];

@Component({
  selector: 'bench-anchor',
  imports: [WrAnchor],
  template: `
    <div #box class="bench-box bench-box--scroll">
      <wr-anchor style="position: sticky; top: 0; float: right; width: 200px" [links]="links" [container]="box" />
      @for (id of ids; track id) {
        <section [id]="id" style="height: 520px; padding: 12px">Section {{ id }}</section>
      }
    </div>
  `,
})
class Anchor {
  readonly links = ANCHOR_LINKS;
  readonly ids = ['intro', 'install', 'install-npm', 'usage', 'api'];
}

@Component({
  selector: 'bench-back-top',
  imports: [WrBackTop],
  template: `
    <div style="height: 3000px">Long page</div>
    <wr-back-top />
  `,
})
class BackTop {}

@Component({
  selector: 'bench-busy',
  imports: [WrBusy, WrButton],
  template: `
    <button wr-btn type="button" (click)="busy.set(!busy())">Toggle</button>
    <form style="width: 400px; padding: 16px" [wrBusy]="busy()">
      <label>Name <input type="text" /></label>
      <button wr-btn type="button">Save</button>
    </form>
  `,
})
class Busy {
  readonly busy = signal(false);
}

@Component({
  selector: 'bench-collapse',
  imports: [WrCollapse, WrCollapseGroup],
  template: `
    <wr-collapse-group style="width: 480px" [accordion]="true">
      @for (title of titles; track title) {
        <wr-collapse [title]="title">
          <p>{{ title }}: the answer is in the settings, under the workspace tab.</p>
        </wr-collapse>
      }
    </wr-collapse-group>
  `,
})
class Collapse {
  readonly titles = ['Billing', 'Members', 'Security', 'Exports'];
}

@Component({
  selector: 'bench-compare',
  imports: [WrCompare],
  template: `
    <wr-compare style="display: block; width: 600px; height: 320px" [(position)]="position">
      <div wrCompareBefore style="width: 100%; height: 100%; background: #c9d6ff">Before</div>
      <div wrCompareAfter style="width: 100%; height: 100%; background: #ffd6c9">After</div>
    </wr-compare>
  `,
})
class Compare {
  readonly position = signal(50);
}

@Component({
  selector: 'bench-copy-value',
  imports: [WrCopyValue],
  template: `<wr-copy-value value="INV-2026-000481" />`,
})
class CopyValue {}

@Component({
  selector: 'bench-counter',
  imports: [WrCounter],
  template: `<wr-counter style="font-size: 32px" prefix="$" [value]="value()" />`,
})
class Counter {
  readonly value = signal(1280);
}

@Component({
  selector: 'bench-counter-tween',
  imports: [WrCounter],
  template: `<wr-counter style="font-size: 32px" mode="tween" suffix=" users" [value]="value()" />`,
})
class CounterTween {
  readonly value = signal(1280);
}

@Component({
  selector: 'bench-count-up',
  imports: [WrCountUp],
  template: `<wr-count-up style="font-size: 32px" suffix="+" [to]="to()" />`,
})
class CountUp {
  readonly to = signal(2400);
}

@Component({
  selector: 'bench-date-stamp',
  imports: [WrDateStamp],
  template: `
    <p><wr-date-stamp [relative]="true" [value]="value()" /></p>
    <p><wr-date-stamp [value]="value()" /></p>
  `,
})
class DateStamp {
  readonly value = signal(new Date(2026, 7, 12));
}

const CROP_SOURCE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#7aa2f7"/><circle cx="400" cy="250" r="140" fill="#f7768e"/></svg>'
)}`;

@Component({
  selector: 'bench-image-cropper',
  imports: [WrImageCropper],
  template: `<wr-image-cropper style="display: block; width: 480px" [src]="src" [(zoom)]="zoom" />`,
})
class ImageCropper {
  readonly src = CROP_SOURCE;
  readonly zoom = signal(1);
}

@Component({
  selector: 'bench-loading-bar',
  imports: [WrLoadingBarComponent],
  template: `<wr-loading-bar />`,
})
class LoadingBar {
  readonly bar = inject(WrLoadingBar);
}

const PROGRESS_MARKS: readonly WrProgressMark[] = [
  { value: 0, label: 'Queued' },
  { value: 25, label: 'Uploading' },
  { value: 50, label: 'Processing' },
  { value: 75, label: 'Publishing' },
  { value: 100, label: 'Done' },
];

@Component({
  selector: 'bench-progress',
  imports: [WrProgress],
  template: `<wr-progress style="display: block; width: 600px" ariaLabel="Upload" [marks]="marks" [value]="value()" />`,
})
class Progress {
  readonly marks = PROGRESS_MARKS;
  readonly value = signal(10);
}

@Component({
  selector: 'bench-resizable',
  imports: [WrResizable],
  template: `
    <div style="display: flex; width: 800px; height: 300px">
      <aside wrResizable edge="end" [defaultSize]="240" [minSize]="120" [maxSize]="480" [(size)]="size">
        Navigation
      </aside>
      <main style="flex: 1; padding: 12px">Content</main>
    </div>
  `,
})
class Resizable {
  readonly size = signal<number | null>(null);
}

const DIAL_ACTIONS: readonly WrSpeedDialAction[] = [
  { id: 'edit', label: 'Edit', icon: 'edit' },
  { id: 'copy', label: 'Copy', icon: 'copy' },
  { id: 'delete', label: 'Delete', icon: 'trash' },
];

@Component({
  selector: 'bench-speed-dial',
  imports: [WrSpeedDial],
  template: `
    <div class="bench-box">
      <wr-speed-dial
        style="position: absolute; right: 24px; bottom: 24px"
        [actions]="actions"
        [closeOnOutsideClick]="true"
        [(open)]="open"
      />
    </div>
  `,
})
class SpeedDial {
  readonly actions = DIAL_ACTIONS;
  readonly open = signal(false);
}

@Component({
  selector: 'bench-statistic-countdown',
  imports: [WrStatisticCountdown],
  template: `<wr-statistic-countdown label="Launch in" format="D days HH:mm:ss" [target]="target" />`,
})
class StatisticCountdown {
  readonly target = new Date(2030, 0, 1);
}

@Component({
  selector: 'bench-toolbar',
  imports: [WrToolbar, WrButton],
  template: `
    <wr-toolbar style="width: 720px" [responsive]="true" [arrowKeys]="true">
      <div wrToolbarStart>
        <strong>Reports</strong>
      </div>
      <div wrToolbarCenter>
        <button wr-btn type="button">Day</button>
        <button wr-btn type="button">Week</button>
        <button wr-btn type="button">Month</button>
        <button wr-btn type="button">Quarter</button>
      </div>
      <div wrToolbarEnd>
        <button wr-btn type="button">Export</button>
        <button wr-btn type="button" color="primary">New report</button>
      </div>
    </wr-toolbar>
  `,
})
class Toolbar {}

@Component({
  selector: 'bench-in-view',
  imports: [WrInView],
  template: `
    <div class="bench-box bench-box--scroll">
      <div style="height: 1200px">Above the fold</div>
      <p wrInView [wrInViewThreshold]="0.5" (wrInView)="seen.set($event)">Seen: {{ seen() }}</p>
      <div style="height: 400px"></div>
    </div>
  `,
})
class InView {
  readonly seen = signal(false);
}

@Component({
  selector: 'bench-fit-text',
  imports: [WrFitText],
  template: `
    <div style="width: 420px">
      <p wrFitText style="font-size: 20px">{{ text() }}</p>
    </div>
  `,
})
class FitText {
  readonly text = signal('Quarterly revenue grew faster than the plan, led by the new self-serve tier');
}

@Component({
  selector: 'bench-scroll-follow',
  imports: [WrScrollFollow, WrButton],
  template: `
    <div wrScrollFollow #log="wrScrollFollow" style="height: 240px; width: 480px; overflow: auto">
      @for (line of lines(); track line) {
        <p>{{ line }}</p>
      }
    </div>
    @if (!log.following()) {
      <button wr-btn type="button" (click)="log.toEnd()">Jump to latest</button>
    }
  `,
})
class ScrollFollow {
  readonly lines = signal(Array.from({ length: 30 }, (_, index) => `Build step ${index + 1} finished`));

  add(): void {
    this.lines.update(lines => [
      ...lines,
      ...Array.from({ length: 5 }, (_, index) => `Build step ${lines.length + index + 1} finished`),
    ]);
  }
}

@Component({
  selector: 'bench-click-outside',
  imports: [WrClickOutside],
  template: ` <div style="width: 300px; padding: 24px" (wrClickOutside)="outside.set(outside() + 1)">Menu panel</div> `,
})
class ClickOutside {
  readonly outside = signal(0);
}

@Component({
  selector: 'bench-autosize',
  imports: [WrAutosize],
  template: `<textarea wrAutosize style="width: 400px" [minRows]="2" [maxRows]="6"></textarea>`,
})
class Autosize {}

@Component({
  selector: 'bench-copy-to-clipboard',
  imports: [WrCopyToClipboard, WrButton],
  template: `<button wr-btn type="button" wrCopyToClipboard="sk_test_4f9a1c7e">Copy token</button>`,
})
class CopyToClipboard {}

@Component({
  selector: 'bench-hotkey',
  imports: [WrHotkeyBinding],
  template: `
    <div wrHotkey="g" hotkeyLabel="Go to inbox" (wrHotkeyMatch)="global.set(global() + 1)">Global: {{ global() }}</div>
    <div tabindex="0" wrHotkey="s" [scoped]="true" (wrHotkeyMatch)="scoped.set(scoped() + 1)">
      Scoped: {{ scoped() }}
    </div>
  `,
})
class Hotkey {
  readonly global = signal(0);
  readonly scoped = signal(0);
}

@Component({
  selector: 'bench-pull-to-refresh',
  imports: [WrPullToRefresh],
  template: `
    <wr-pull-to-refresh style="height: 12rem" [refreshing]="refreshing()" (refresh)="reload()">
      @for (row of rows; track row) {
        <div style="padding: 0.5rem 1rem">Notification {{ row }}</div>
      }
    </wr-pull-to-refresh>
  `,
})
class PullToRefresh {
  protected readonly rows = Array.from({ length: 20 }, (_, index) => index + 1);
  protected readonly refreshing = signal(false);

  protected reload(): void {
    this.refreshing.set(true);
    window.setTimeout(() => this.refreshing.set(false), 300);
  }
}

const STORAGE_KEY = 'bench-storage-visits';

@Component({
  selector: 'bench-storage',
  imports: [WrButton],
  template: ` <button wr-btn type="button" (click)="visits.set(visits() + 1)">Visits: {{ visits() }}</button> `,
})
class Storage {
  protected readonly visits = inject(WrStorage).signal(STORAGE_KEY, 0);
}

@Component({
  selector: 'bench-qr',
  imports: [WrQr],
  template: `<wr-qr [value]="value()" [level]="level()" [size]="180" />`,
})
class Qr {
  readonly value = signal('https://ngwr.dev/docs/installation');
  readonly level = signal<'L' | 'M' | 'Q' | 'H'>('M');
}

/** A touch event with the fields the component reads: the browser builds no `Touch` without a target. */
function touch(target: Element, type: string, y: number): void {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, { touches: type === 'touchend' ? [] : [{ clientY: y }] });
  target.dispatchEvent(event);
}

export const OTHER_FIXTURES: readonly BenchFixture[] = [
  fixture('other/affix', Affix, {
    scroll: (_, host) => scroll(q(host, '.bench-box'), 400),
    top: (_, host) => scroll(q(host, '.bench-box'), 0),
  }),
  fixture('other/anchor', Anchor, {
    scroll: (_, host) => scroll(q(host, '.bench-box'), 700),
    click: (_, host) => click(nth(host, '.wr-anchor__link', 3)),
    top: (_, host) => scroll(q(host, '.bench-box'), 0),
  }),
  fixture('other/back-top', BackTop, {
    scroll: () => scroll(document.documentElement, 900),
    click: (_, host) => click(q(host, '.wr-back-top__button')),
    top: () => scroll(document.documentElement, 0),
  }),
  fixture('other/busy', Busy, {
    on: (_, host) => click(q(host, 'button')),
    off: (_, host) => click(q(host, 'button')),
  }),
  fixture('other/collapse', Collapse, {
    first: (_, host) => click(nth(host, '.wr-collapse__header', 0)),
    second: (_, host) => click(nth(host, '.wr-collapse__header', 1)),
    close: (_, host) => click(nth(host, '.wr-collapse__header', 1)),
  }),
  fixture('other/compare', Compare, {
    drag: (_, host) => {
      const surface = q(host, '.wr-compare__surface');
      const from = centre(surface);
      drag(surface, from, [from[0] + 150, from[1]]);
    },
    'arrow-right': (_, host) => press('ArrowRight', q(host, '.wr-compare__surface')),
    'arrow-left': (_, host) => press('ArrowLeft', q(host, '.wr-compare__surface')),
    end: (_, host) => press('End', q(host, '.wr-compare__surface')),
  }),
  fixture('other/copy-value', CopyValue, {
    copy: (_, host) => click(q(host, '.wr-copy-value__button')),
  }),
  fixture('other/counter', Counter, {
    up: instance => instance.value.set(4096),
    down: instance => instance.value.set(980),
  }),
  fixture('other/counter-tween', CounterTween, {
    up: instance => instance.value.set(4096),
    down: instance => instance.value.set(980),
  }),
  fixture('other/count-up', CountUp, {
    change: instance => instance.to.set(5200),
  }),
  fixture('other/date-stamp', DateStamp, {
    change: instance => instance.value.set(new Date(2026, 7, 13)),
  }),
  fixture('other/image-cropper', ImageCropper, {
    drag: (_, host) => {
      const crop = q(host, '.wr-image-cropper__window');
      const from = centre(crop);
      drag(crop, from, [from[0] + 30, from[1] + 20]);
    },
    'arrow-right': (_, host) => press('ArrowRight', q(host, '.wr-image-cropper__window')),
    'zoom-in': instance => instance.zoom.set(1.5),
    'zoom-out': instance => instance.zoom.set(1),
  }),
  fixture('other/loading-bar', LoadingBar, {
    start: instance => instance.bar.start(),
    complete: instance => instance.bar.complete(),
  }),
  fixture('other/progress', Progress, {
    half: instance => instance.value.set(50),
    done: instance => instance.value.set(100),
    narrow: (_, host) => void (q(host, 'wr-progress').style.width = '260px'),
    widen: (_, host) => void (q(host, 'wr-progress').style.width = '600px'),
  }),
  fixture('other/resizable', Resizable, {
    drag: (_, host) => {
      const handle = q(host, '.wr-resizable__handle');
      const from = centre(handle);
      drag(handle, from, [from[0] + 80, from[1]]);
    },
    'arrow-right': (_, host) => press('ArrowRight', q(host, '.wr-resizable__handle')),
    'arrow-left': (_, host) => press('ArrowLeft', q(host, '.wr-resizable__handle')),
    reset: (_, host) => press('Enter', q(host, '.wr-resizable__handle')),
  }),
  fixture('other/speed-dial', SpeedDial, {
    open: (_, host) => click(q(host, '.wr-speed-dial__trigger')),
    outside: () => click(document.body),
    reopen: (_, host) => click(q(host, '.wr-speed-dial__trigger')),
    pick: (_, host) => click(nth(host, '.wr-speed-dial__action', 1)),
  }),
  fixture('other/statistic-countdown', StatisticCountdown, {}, { clocked: true }),
  fixture('other/toolbar', Toolbar, {
    focus: (_, host) => click(nth(host, 'button', 0)),
    'arrow-right': () => press('ArrowRight'),
    end: () => press('End'),
    narrow: (_, host) => void (q(host, 'wr-toolbar').style.width = '320px'),
    widen: (_, host) => void (q(host, 'wr-toolbar').style.width = '720px'),
  }),
  fixture('other/in-view', InView, {
    scroll: (_, host) => scroll(q(host, '.bench-box'), 1000),
    top: (_, host) => scroll(q(host, '.bench-box'), 0),
  }),
  fixture('other/fit-text', FitText, {
    change: instance => instance.text.set('Net revenue retention stayed above one hundred and twenty percent'),
    narrow: (_, host) => void (q(host, 'div').style.width = '260px'),
    widen: (_, host) => void (q(host, 'div').style.width = '420px'),
  }),
  fixture('other/scroll-follow', ScrollFollow, {
    add: instance => instance.add(),
    'scroll-up': (_, host) => scroll(q(host, '[wrScrollFollow]'), 0),
    'add-while-reading': instance => instance.add(),
    jump: (_, host) => click(q(host, 'button')),
  }),
  fixture('other/click-outside', ClickOutside, {
    inside: (_, host) => click(q(host, 'div')),
    outside: () => click(document.body),
  }),
  fixture('other/autosize', Autosize, {
    type: (_, host) =>
      type(q<HTMLTextAreaElement>(host, 'textarea'), 'First line\nSecond line\nThird line\nFourth line'),
  }),
  fixture('other/copy-to-clipboard', CopyToClipboard, {
    copy: (_, host) => click(q(host, 'button')),
  }),
  fixture('other/hotkey', Hotkey, {
    global: () => press('g', document.body),
    scoped: (_, host) => press('s', q(host, '[tabindex]')),
  }),
  fixture('other/pull-to-refresh', PullToRefresh, {
    start: (_, host) => touch(q(host, 'wr-pull-to-refresh'), 'touchstart', 0),
    pull: (_, host) => {
      const box = q(host, 'wr-pull-to-refresh');
      for (const y of [40, 90, 140, 200]) touch(box, 'touchmove', y);
    },
    release: (_, host) => touch(q(host, 'wr-pull-to-refresh'), 'touchend', 200),
  }),
  fixture('other/storage', Storage, {
    write: (_, host) => click(q(host, 'button')),
    writeAgain: (_, host) => click(q(host, 'button')),
    otherTab: () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 41 }));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, storageArea: localStorage }));
    },
    removedElsewhere: () => {
      localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent('storage', { key: STORAGE_KEY, newValue: null, storageArea: localStorage })
      );
    },
  }),
  fixture('other/qr', Qr, {
    change: instance => instance.value.set('https://ngwr.dev/reference/components/qr'),
    changeLevel: instance => instance.level.set('H'),
  }),
];
