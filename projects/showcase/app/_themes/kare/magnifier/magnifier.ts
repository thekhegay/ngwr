import { Component, computed, type ElementRef, signal, viewChild } from '@angular/core';

import { drawing, type Drawing, pixelPath, type Pixels } from '../pixels';

const SIDE = 16;
/** A cell of the magnified picture, in pixels. */
const CELL = 20;
const STEPS = 40;

interface Step {
  readonly index: number;
  readonly pixels: Pixels;
}

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Six drawings under a glass: a cell changes under the pointer or under Space. */
@Component({
  selector: 'ngwr-kare-magnifier',
  templateUrl: './magnifier.html',
  styleUrl: './magnifier.scss',
})
export class Magnifier {
  private readonly glass = viewChild.required<ElementRef<HTMLElement>>('glass');

  protected readonly names: readonly { readonly name: string; readonly key: Drawing }[] = [
    { name: 'Box', key: 'box' },
    { name: 'Cup', key: 'cup' },
    { name: 'House', key: 'home' },
    { name: 'Fish', key: 'fish' },
    { name: 'Page', key: 'doc' },
    { name: 'Bin', key: 'trash' },
  ];

  private readonly pictures = signal(this.names.map(({ key }) => drawing(key)));
  private readonly past = signal<readonly Step[]>([]);
  protected readonly current = signal(0);
  protected readonly cursor = signal<readonly [number, number]>([7, 7]);
  protected readonly said = signal('');

  protected readonly paths = computed(() => this.pictures().map(picture => pixelPath(picture)));
  protected readonly cells = computed(() =>
    this.pictures()
      [this.current()].flatMap((row, y) =>
        Array.from(row, (cell, x) =>
          cell === '1' ? `M${x * CELL + 1} ${y * CELL + 1}h${CELL - 1}v${CELL - 1}h${1 - CELL}z` : ''
        )
      )
      .join('')
  );

  readonly canUndo = computed(() => this.past().length > 0);

  /** What the pointer that is down now leaves behind: ink, paper or nothing. */
  private brush: boolean | null = null;

  undo(): void {
    const step = this.past().at(-1);
    if (!step) return;
    this.past.update(past => past.slice(0, -1));
    this.current.set(step.index);
    this.put(step.pixels);
  }

  flip(): void {
    this.redraw(row => [...row].reverse().join(''));
  }

  invert(): void {
    this.redraw(row => Array.from(row, cell => (cell === '1' ? '0' : '1')).join(''));
  }

  clear(): void {
    this.redraw(row => '0'.repeat(row.length));
  }

  /** An empty sheet with the keyboard already on it. */
  start(): void {
    this.clear();
    this.glass().nativeElement.focus();
  }

  protected press(event: PointerEvent): void {
    if (event.button !== 0) return;
    const [x, y] = this.at(event);
    this.glass().nativeElement.setPointerCapture(event.pointerId);
    this.remember();
    this.brush = !this.has(x, y);
    this.draw(x, y);
  }

  protected move(event: PointerEvent): void {
    if (this.brush === null) return;
    for (const point of event.getCoalescedEvents?.() ?? [event]) this.draw(...this.at(point));
  }

  protected release(): void {
    this.brush = null;
  }

  protected key(event: KeyboardEvent): void {
    const [x, y] = this.cursor();
    const arrow = ARROWS[event.key];
    if (arrow) {
      this.cursor.set([Math.min(Math.max(x + arrow[0], 0), SIDE - 1), Math.min(Math.max(y + arrow[1], 0), SIDE - 1)]);
    } else if (event.key === ' ' || event.key === 'Enter') {
      this.remember();
      this.brush = !this.has(x, y);
      this.draw(x, y);
      this.brush = null;
    } else return;

    event.preventDefault();
    const [column, row] = this.cursor();
    this.said.set(`Column ${column + 1}, row ${row + 1}, ${this.has(column, row) ? 'ink' : 'paper'}`);
  }

  private at(event: PointerEvent): readonly [number, number] {
    const box = this.glass().nativeElement.getBoundingClientRect();
    return [
      Math.floor(((event.clientX - box.left) / box.width) * SIDE),
      Math.floor(((event.clientY - box.top) / box.height) * SIDE),
    ];
  }

  private has(x: number, y: number): boolean {
    return this.pictures()[this.current()][y][x] === '1';
  }

  private draw(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= SIDE || y >= SIDE || this.has(x, y) === this.brush) return;
    const cell = this.brush ? '1' : '0';
    const rows = this.pictures()[this.current()];
    this.put(rows.map((row, i) => (i === y ? row.slice(0, x) + cell + row.slice(x + 1) : row)));
    this.cursor.set([x, y]);
  }

  private redraw(change: (row: string) => string): void {
    this.remember();
    this.put(this.pictures()[this.current()].map(change));
  }

  private put(pixels: Pixels): void {
    this.pictures.update(pictures => pictures.map((picture, i) => (i === this.current() ? pixels : picture)));
  }

  private remember(): void {
    const index = this.current();
    this.past.update(past => [...past, { index, pixels: this.pictures()[index] }].slice(-STEPS));
  }
}
