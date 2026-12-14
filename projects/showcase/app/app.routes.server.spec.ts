import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { RenderMode } from '@angular/ssr';

import { describe, expect, it } from 'vitest';

import { serverRoutes } from './app.routes.server';

describe('client-rendered routes on Cloudflare Pages', () => {
  it('are all listed in scripts/build/pages.ts, or a real page answers 404', () => {
    const script = readFileSync(join(process.cwd(), 'scripts/build/pages.ts'), 'utf8');
    const list = /const CLIENT_ROUTES = \[([^\]]*)\]/.exec(script)?.[1] ?? '';
    const listed = [...list.matchAll(/'([^']+)'/g)].map(match => match[1]);

    const client = serverRoutes.filter(route => route.renderMode === RenderMode.Client).map(route => route.path);

    expect(client.length).toBeGreaterThan(0);
    expect(listed.sort()).toEqual(client.sort());
  });
});
