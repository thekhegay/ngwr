import { provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import { provideWrIcons } from 'ngwr/icon';

import { BENCH_ICONS } from './icons';
import { BenchRoot } from './root';

export function boot(): Promise<unknown> {
  return bootstrapApplication(BenchRoot, {
    providers: [
      provideZonelessChangeDetection(),
      provideBrowserGlobalErrorListeners(),
      provideWrIcons([...BENCH_ICONS]),
    ],
  });
}
