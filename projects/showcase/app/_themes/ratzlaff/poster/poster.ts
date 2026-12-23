import { CdkDrag, CdkDragHandle } from '@angular/cdk/drag-drop';
import { afterNextRender, Component, type ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AppWindow, Blocks, BookOpen, ChartNoAxesColumn, Compass, Palette, Shapes, Sparkles, Trash2 } from 'lucide';
import { WrButton } from 'ngwr/button';
import { provideWrIcons, WrIcon, wrLucideIcons } from 'ngwr/icon';

import { Word } from '../word/word';

import { ROUTES, wrPath } from '#routes';

/** Where the window is: on the desk, or put away in a place of the dock. */
type Place = 'desk' | 'dock' | 'bin';

const ORB = 52;
const ORB_GROWTH = 40;
/** How far from the pointer an orb still grows. */
const REACH = 170;

/** The poster of the `ratzlaff` page: a desk with one window, and a dock of gel under it. */
@Component({
  selector: 'ngwr-ratzlaff-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [CdkDrag, CdkDragHandle, RouterLink, Word, WrButton, WrIcon],
  providers: [
    provideWrIcons(
      wrLucideIcons({
        window: AppWindow,
        components: Blocks,
        docs: BookOpen,
        charts: ChartNoAxesColumn,
        guides: Compass,
        themes: Palette,
        icons: Shapes,
        animations: Sparkles,
        bin: Trash2,
      })
    ),
  ],
})
export class Poster {
  private readonly injector = inject(Injector);
  private readonly window = viewChild.required<ElementRef<HTMLElement>>('window');
  private readonly red = viewChild.required<ElementRef<HTMLElement>>('red');
  private readonly dock = viewChild.required<ElementRef<HTMLElement>>('dock');
  private readonly drag = viewChild.required(CdkDrag);

  protected readonly guide = wrPath(ROUTES.guides, ROUTES.guides.themes, ROUTES.guides.themes.ratzlaff);
  protected readonly orbs = [
    { name: 'Docs', icon: 'docs', tint: 'var(--wr-chart-1)', url: wrPath(ROUTES.docs, ROUTES.docs.introduction) },
    {
      name: 'Components',
      icon: 'components',
      tint: 'var(--wr-chart-2)',
      url: wrPath(ROUTES.reference, ROUTES.reference.components),
    },
    { name: 'Charts', icon: 'charts', tint: 'var(--wr-chart-3)', url: wrPath(ROUTES.charts, ROUTES.charts.barChart) },
    { name: 'Icons', icon: 'icons', tint: 'var(--wr-chart-4)', url: wrPath(ROUTES.icons, ROUTES.icons.overview) },
    { name: 'Animations', icon: 'animations', tint: 'var(--wr-chart-6)', url: wrPath(ROUTES.animations) },
    { name: 'Guides', icon: 'guides', tint: 'var(--wr-chart-5)', url: wrPath(ROUTES.guides, ROUTES.guides.theming) },
    { name: 'Themes', icon: 'themes', tint: '#8a939d', url: wrPath(ROUTES.themes) },
  ] as const;

  protected readonly dyes = [
    { name: 'Blue', use: 'The main action, the chosen one', tint: 'var(--wr-color-primary)' },
    { name: 'Teal', use: 'Help, something new', tint: 'var(--wr-color-info)' },
    { name: 'Green', use: 'Done, growing', tint: 'var(--wr-color-success)' },
    { name: 'Amber', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Red', use: 'An error, a removal', tint: 'var(--wr-color-danger)' },
  ];

  protected readonly place = signal<Place>('desk');
  protected readonly wide = signal(false);
  protected readonly pressed = signal('');

  protected putAway(place: Exclude<Place, 'desk'>): void {
    this.place.set(place);
    afterNextRender(
      () => {
        const target = this.dock().nativeElement.querySelector<HTMLElement>(`[data-place='${place}']`);
        if (!target) return;
        const window = this.window().nativeElement;
        const to = target.getBoundingClientRect();
        const from = window.getBoundingClientRect();
        // The drag shrinks along with the window, down to next to nothing.
        const { x, y } = this.drag().getFreeDragPosition();
        window.style.setProperty('--to-x', `${to.left + to.width / 2 - from.left - from.width / 2 + x}px`);
        window.style.setProperty('--to-y', `${to.top + to.height / 2 - from.top - from.height / 2 + y}px`);
        target.focus({ preventScroll: true });
      },
      { injector: this.injector }
    );
  }

  protected takeBack(): void {
    this.place.set('desk');
    afterNextRender(() => this.red().nativeElement.focus({ preventScroll: true }), { injector: this.injector });
  }

  protected zoom(): void {
    this.drag().reset();
    this.wide.update(wide => !wide);
  }

  /** The nearer the pointer, the bigger the orb. */
  protected grow(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const orb of this.allOrbs()) {
      const { left, width } = orb.getBoundingClientRect();
      const near = Math.max(0, 1 - Math.abs(event.clientX - left - width / 2) / REACH);
      orb.style.setProperty('--size', `${ORB + ORB_GROWTH * Math.sin((near * Math.PI) / 2) ** 1.5}px`);
    }
  }

  protected shrink(): void {
    for (const orb of this.allOrbs()) orb.style.removeProperty('--size');
  }

  private allOrbs(): NodeListOf<HTMLElement> {
    return this.dock().nativeElement.querySelectorAll('.ngwr-poster__orb');
  }
}
