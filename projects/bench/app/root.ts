import { ApplicationRef, Component, ViewContainerRef, afterNextRender, inject, viewChild } from '@angular/core';

import { type BenchDriver, createDriver } from './driver';
import { FIXTURES } from './registry';

declare global {
  interface Window {
    ngwrBench?: BenchDriver;
  }
}

@Component({
  selector: 'bench-root',
  template: '<main class="bench"><ng-container #outlet /></main>',
})
export class BenchRoot {
  private readonly app = inject(ApplicationRef);
  private readonly outlet = viewChild.required('outlet', { read: ViewContainerRef });

  constructor() {
    afterNextRender(() => {
      window.ngwrBench = createDriver(this.app, this.outlet(), FIXTURES);
    });
  }
}
