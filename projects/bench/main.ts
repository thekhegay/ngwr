import { installTracking } from './app/track';

installTracking();

// Loaded after the patches, so nothing Angular or ngwr creates goes uncounted.
void import('./app/boot').then(({ boot }) => boot());
