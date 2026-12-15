import type { BenchFixture } from './fixture';
import { ANIMATION_FIXTURES } from './fixtures/animations';
import { CHART_FIXTURES } from './fixtures/charts';
import { DATA_FIXTURES } from './fixtures/data';
import { FORM_FIXTURES } from './fixtures/forms';
import { NAVIGATION_FIXTURES } from './fixtures/navigation';
import { OTHER_FIXTURES } from './fixtures/other';
import { OVERLAY_FIXTURES } from './fixtures/overlays';

/** Every fixture, in the order the check runs them. */
export const FIXTURES: readonly BenchFixture[] = [
  ...OVERLAY_FIXTURES,
  ...DATA_FIXTURES,
  ...FORM_FIXTURES,
  ...NAVIGATION_FIXTURES,
  ...CHART_FIXTURES,
  ...ANIMATION_FIXTURES,
  ...OTHER_FIXTURES,
];
