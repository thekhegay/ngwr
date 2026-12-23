import { Component, computed, DestroyRef, type ElementRef, inject, signal, viewChildren } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrPlatform } from 'ngwr/platform';

import { Picture } from '../picture/picture';

const SIDE = 9;
const MINES = 10;
const FIELD = Array.from({ length: SIDE * SIDE }, (_, cell) => cell);

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const inField = (x: number, y: number): boolean => x >= 0 && x < SIDE && y >= 0 && y < SIDE;

/** The cells round each cell. */
const AROUND = FIELD.map(cell => {
  const x = cell % SIDE;
  const y = (cell - x) / SIDE;
  return FIELD.filter(other => {
    const across = Math.abs((other % SIDE) - x);
    const down = Math.abs(Math.floor(other / SIDE) - y);
    return other !== cell && across < 2 && down < 2;
  });
});

/** Ten mines, none of them under the first cell or beside it. */
const lay = (first: number): ReadonlySet<number> => {
  const free = FIELD.filter(cell => cell !== first && !AROUND[first].includes(cell));
  const mines = new Set<number>();
  while (mines.size < MINES) mines.add(free[Math.floor(Math.random() * free.length)]);
  return mines;
};

type Face = 'closed' | 'open' | 'flag' | 'mine';

/** The game everybody knew: open the field and step on nothing. */
@Component({
  selector: 'ngwr-howlivan-mines',
  templateUrl: './mines.html',
  styleUrl: './mines.scss',
  imports: [Picture, WrButton],
})
export class Mines {
  private readonly buttons = viewChildren<ElementRef<HTMLElement>>('cell');

  private readonly finger = inject(WrPlatform).media('(pointer: coarse)');

  private readonly mines = signal<ReadonlySet<number> | null>(null);
  private readonly opened = signal<ReadonlySet<number>>(new Set());
  private readonly flags = signal<ReadonlySet<number>>(new Set());
  private timer: ReturnType<typeof setInterval> | undefined;

  /** The mine that was stepped on. */
  protected readonly hit = signal<number | null>(null);
  protected readonly seconds = signal(0);
  /** A press plants a flag, for a screen without a second button. */
  protected readonly planting = signal(false);
  /** The one cell Tab stops on. The arrows move it. */
  protected readonly current = signal(0);

  protected readonly left = computed(() => MINES - this.flags().size);
  private readonly won = computed(() => this.opened().size === FIELD.length - MINES);
  private readonly over = computed(() => this.won() || this.hit() !== null);

  protected readonly said = computed(() => {
    if (this.hit() !== null) return 'A mine. Try again.';
    if (this.won()) return `Clear in ${this.seconds()} s.`;
    return this.finger() ? 'The flag above marks the mines.' : 'The right button plants a flag.';
  });

  protected readonly cells = computed(() => {
    const mines = this.mines();
    return FIELD.map(cell => {
      const near = AROUND[cell].filter(other => mines?.has(other)).length;
      const face = this.face(cell);
      return { face, near: face === 'open' ? near : 0, label: this.label(cell, face, near) };
    });
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected press(cell: number): void {
    this.current.set(cell);
    if (this.planting()) this.plant(cell);
    else this.dig(cell);
  }

  protected plant(cell: number, event?: Event): void {
    event?.preventDefault();
    if (this.over() || this.opened().has(cell)) return;
    this.flags.update(flags => {
      const next = new Set(flags);
      if (!next.delete(cell)) next.add(cell);
      return next;
    });
  }

  protected move(event: KeyboardEvent): void {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    const x = (this.current() % SIDE) + step[0];
    const y = Math.floor(this.current() / SIDE) + step[1];
    if (!inField(x, y)) return;
    this.current.set(y * SIDE + x);
    this.buttons()[this.current()].nativeElement.focus();
  }

  restart(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.mines.set(null);
    this.opened.set(new Set());
    this.flags.set(new Set());
    this.hit.set(null);
    this.seconds.set(0);
  }

  private dig(cell: number): void {
    if (this.over() || this.flags().has(cell) || this.opened().has(cell)) return;

    const mines = this.mines() ?? lay(cell);
    this.mines.set(mines);
    this.timer ??= setInterval(() => this.seconds.update(seconds => Math.min(seconds + 1, 999)), 1000);

    if (mines.has(cell)) this.hit.set(cell);
    else this.opened.update(opened => this.spread(cell, mines, opened));
    if (this.over()) clearInterval(this.timer);
  }

  /** A cell with no mine beside it opens everything round it. */
  private spread(from: number, mines: ReadonlySet<number>, opened: ReadonlySet<number>): ReadonlySet<number> {
    const next = new Set(opened);
    const queue = [from];
    for (let cell = queue.pop(); cell !== undefined; cell = queue.pop()) {
      if (next.has(cell) || this.flags().has(cell)) continue;
      next.add(cell);
      if (!AROUND[cell].some(other => mines.has(other))) queue.push(...AROUND[cell]);
    }
    return next;
  }

  private face(cell: number): Face {
    if (this.hit() !== null && this.mines()?.has(cell)) return 'mine';
    if (this.opened().has(cell)) return 'open';
    return this.flags().has(cell) ? 'flag' : 'closed';
  }

  private label(cell: number, face: Face, near: number): string {
    const what = { closed: 'closed', flag: 'flag', mine: 'mine', open: near ? `mines near: ${near}` : 'empty' };
    return `Row ${Math.floor(cell / SIDE) + 1}, column ${(cell % SIDE) + 1}: ${what[face]}`;
  }
}
