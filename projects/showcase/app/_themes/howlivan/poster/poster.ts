import { CdkDrag } from '@angular/cdk/drag-drop';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { WrButton } from 'ngwr/button';
import { WrDropdown, WrDropdownItem, WrDropdownMenu } from 'ngwr/dropdown';
import { WrPlatform } from 'ngwr/platform';

import { Frame } from '../frame/frame';
import { Mines } from '../mines/mines';
import { Picture } from '../picture/picture';
import type { PictureName } from '../pictures';
import { Transfer } from '../transfer/transfer';

import { ROUTES, wrPath } from '#routes';

type PaneId = 'about' | 'moving' | 'mines';

interface Pane {
  readonly id: PaneId;
  readonly name: string;
  /** What is written under its icon on the desk. */
  readonly icon: string;
  readonly picture: PictureName;
}

const PANES: readonly Pane[] = [
  { id: 'about', name: 'About', icon: 'About', picture: 'page' },
  { id: 'moving', name: 'Moving files', icon: 'Postcards', picture: 'folder' },
  { id: 'mines', name: 'Mines', icon: 'Mines', picture: 'mine' },
];

const CLOCK = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hour12: false });

const without = (ids: readonly PaneId[], id: PaneId): readonly PaneId[] => ids.filter(other => other !== id);

/** The poster of the `howlivan` page: a desk with icons, three windows and a taskbar. */
@Component({
  selector: 'ngwr-howlivan-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [CdkDrag, Frame, Mines, Picture, RouterLink, Transfer, WrButton, WrDropdown, WrDropdownItem, WrDropdownMenu],
})
export class Poster {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly drags = viewChildren(CdkDrag);

  protected readonly panes = PANES;
  protected readonly guide = wrPath(ROUTES.guides, ROUTES.guides.themes, ROUTES.guides.themes.howlivan);
  protected readonly themes = wrPath(ROUTES.themes);
  protected readonly components = wrPath(ROUTES.reference, ROUTES.reference.components);

  /** The windows that show, the last one on top. */
  protected readonly shown = signal<readonly PaneId[]>(['moving', 'mines', 'about']);
  /** The windows with a place on the taskbar. */
  protected readonly running = signal<readonly PaneId[]>(['about', 'moving', 'mines']);
  protected readonly wide = signal<PaneId | null>(null);
  protected readonly live = computed(() => this.shown().at(-1));
  /** On a narrow screen the windows lie one under another and stay put. */
  protected readonly narrow = inject(WrPlatform).media('(width < 992px)');
  protected readonly now = signal('');

  protected readonly dyes = [
    { name: 'Title', use: 'The main action, what is chosen', tint: 'var(--wr-color-primary)' },
    { name: 'Desk', use: 'What lies behind the windows', tint: 'var(--wr-howlivan-desk)' },
    { name: 'Go', use: 'Done, growing', tint: 'var(--wr-color-success)' },
    { name: 'Folder', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Stop', use: 'An error, a removal', tint: 'var(--wr-color-danger)' },
    { name: 'Help', use: 'Help, something new', tint: 'var(--wr-color-info)' },
    { name: 'Panel', use: 'The page', tint: 'var(--wr-color-canvas)' },
  ];

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const tick = (): void => this.now.set(CLOCK.format(new Date()));
      tick();
      const timer = setInterval(tick, 10_000);
      destroyRef.onDestroy(() => clearInterval(timer));
    });
  }

  protected raise(id: PaneId): void {
    if (this.live() !== id && this.shown().includes(id)) this.shown.update(ids => [...without(ids, id), id]);
  }

  /** Opens a window, or brings it back, and takes the keyboard to it. */
  protected open(id: PaneId): void {
    if (!this.running().includes(id)) this.running.update(ids => [...ids, id]);
    this.shown.update(ids => [...without(ids, id), id]);
    this.focus(`[data-pane='${id}']`);
  }

  protected press(id: PaneId): void {
    if (this.live() === id) this.shown.update(ids => without(ids, id));
    else this.open(id);
  }

  protected minimize(id: PaneId): void {
    this.shown.update(ids => without(ids, id));
    this.focus(`[data-tab='${id}']`);
  }

  protected close(id: PaneId): void {
    this.shown.update(ids => without(ids, id));
    this.running.update(ids => without(ids, id));
    this.focus(`[data-icon='${id}']`);
  }

  protected widen(id: PaneId): void {
    if (this.narrow()) return;
    for (const drag of this.drags()) if (drag.data === id) drag.reset();
    this.wide.update(wide => (wide === id ? null : id));
  }

  private focus(target: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(target)?.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }
}
