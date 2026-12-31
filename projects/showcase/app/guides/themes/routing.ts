import type { Routes } from '@angular/router';

import { ROUTES } from '#routes';

const t = ROUTES.guides.themes;

export default [
  { path: '', pathMatch: 'full', redirectTo: t.overview.path },
  { path: t.overview.path, loadComponent: () => import('./overview/overview') },
  { path: t.ramsive.path, loadComponent: () => import('./ramsive/ramsive') },
  { path: t.brockinger.path, loadComponent: () => import('./brockinger/brockinger') },
  { path: t.rodkovsky.path, loadComponent: () => import('./rodkovsky/rodkovsky') },
  { path: t.danneburn.path, loadComponent: () => import('./danneburn/danneburn') },
  { path: t.tanakoike.path, loadComponent: () => import('./tanakoike/tanakoike') },
  { path: t.beckston.path, loadComponent: () => import('./beckston/beckston') },
  { path: t.ratzlaff.path, loadComponent: () => import('./ratzlaff/ratzlaff') },
  { path: t.kare.path, loadComponent: () => import('./kare/kare') },
  { path: t.tufte.path, loadComponent: () => import('./tufte/tufte') },
  { path: t.yamaeda.path, loadComponent: () => import('./yamaeda/yamaeda') },
  { path: t.imhof.path, loadComponent: () => import('./imhof/imhof') },
  { path: t.howlivan.path, loadComponent: () => import('./howlivan/howlivan') },
  { path: t.oxendrup.path, loadComponent: () => import('./oxendrup/oxendrup') },
  { path: t.dreybass.path, loadComponent: () => import('./dreybass/dreybass') },
  { path: t.wisskho.path, loadComponent: () => import('./wisskho/wisskho') },
  { path: t.chaudring.path, loadComponent: () => import('./chaudring/chaudring') },
  { path: t.herkins.path, loadComponent: () => import('./herkins/herkins') },
] satisfies Routes;
