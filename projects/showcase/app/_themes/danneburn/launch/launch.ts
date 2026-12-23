import { Component, computed, DestroyRef, type ElementRef, inject, signal, viewChild } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrSwitch } from 'ngwr/switch';

/** How long the way up takes on the page, and in the story it tells. */
const FLIGHT_MS = 6000;
const FLIGHT_SECONDS = 512;
const ORBIT_KM = 400;
const ORBIT_SPEED = 7670;
const GROUND = 300;
const ORBIT = 40;

/** A checklist and a flight. Nothing leaves the page. */
@Component({
  selector: 'ngwr-danneburn-launch',
  templateUrl: './launch.html',
  styleUrl: './launch.scss',
  imports: [WrButton, WrSwitch],
})
export class Launch {
  private readonly track = viewChild.required<ElementRef<SVGPathElement>>('track');
  private frame = 0;

  protected readonly path = `M84 ${GROUND}V210C84 110 190 ${ORBIT} 340 ${ORBIT}H700`;
  protected readonly checks = [
    { label: 'Fuel', on: signal(true) },
    { label: 'Radio', on: signal(true) },
    { label: 'Weather', on: signal(true) },
    { label: 'Crew', on: signal(false) },
  ];

  /** The part of the way flown, from 0 to 1. */
  protected readonly flown = signal(0);
  protected readonly ship = signal({ x: 84, y: GROUND });
  protected readonly flying = signal(false);

  protected readonly left = computed(() => this.checks.filter(check => !check.on()).length);
  protected readonly arrived = computed(() => this.flown() === 1);
  protected readonly status = computed(() => {
    if (this.flying()) return 'On the way';
    if (this.arrived()) return 'In orbit';
    return this.left() ? `${this.left()} to switch on` : 'Ready to go';
  });

  protected readonly time = computed(() => {
    const seconds = Math.round(this.flown() * FLIGHT_SECONDS);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });
  protected readonly height = computed(() => Math.round(((GROUND - this.ship().y) / (GROUND - ORBIT)) * ORBIT_KM));
  protected readonly speed = computed(() => Math.round(ORBIT_SPEED * this.flown() ** 1.4).toLocaleString('en-US'));

  constructor() {
    // Runs on the server too, where there is no frame to cancel.
    inject(DestroyRef).onDestroy(() => this.frame && cancelAnimationFrame(this.frame));
  }

  protected check(on: boolean, item: (typeof this.checks)[number]): void {
    item.on.set(on);
    this.place(0);
  }

  protected press(): void {
    if (!this.flying()) {
      this.launch();
      return;
    }
    cancelAnimationFrame(this.frame);
    this.flying.set(false);
    this.place(0);
  }

  private launch(): void {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = performance.now();
    const step = (now: number): void => {
      const part = calm ? 1 : Math.min(1, Math.max(0, now - from) / FLIGHT_MS);
      this.place(part * part * (3 - 2 * part));
      if (part < 1) this.frame = requestAnimationFrame(step);
      else this.flying.set(false);
    };
    this.flying.set(true);
    this.frame = requestAnimationFrame(step);
  }

  private place(flown: number): void {
    const track = this.track().nativeElement;
    const { x, y } = track.getPointAtLength(track.getTotalLength() * flown);
    this.flown.set(flown);
    this.ship.set({ x, y });
  }
}
