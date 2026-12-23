import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it } from 'vitest';

import { ThemeStyles } from './theme-styles';

import { SITE_THEMES } from '#core/constants/themes';

const links = (): HTMLLinkElement[] => Array.from(document.head.querySelectorAll('link[href^="theme-"]'));

describe('ThemeStyles', () => {
  afterEach(() => links().forEach(link => link.remove()));

  it('links a stylesheet once, ahead of the styles of the site', async () => {
    const site = document.head.appendChild(document.createElement('style'));
    const styles = TestBed.inject(ThemeStyles);
    const first = styles.load('ramsive');
    const second = styles.load('ramsive');
    expect(links().map(link => link.getAttribute('href'))).toEqual(['theme-ramsive.css']);
    expect(document.head.querySelector('link[href^="theme-"] ~ style:last-of-type')).toBe(site);
    expect(styles.has('ramsive')).toBe(false);

    links()[0].dispatchEvent(new Event('load'));
    await Promise.all([first, second]);
    expect(styles.has('ramsive')).toBe(true);
    site.remove();
  });

  it('settles on a stylesheet that does not load, so the pick still goes through', async () => {
    const styles = TestBed.inject(ThemeStyles);
    const loading = styles.load('ramsive');
    links()[0].dispatchEvent(new Event('error'));
    await loading;
    expect(styles.has('ramsive')).toBe(true);
  });

  it('has a bundle for every theme the site offers, under the name it asks for', () => {
    const workspace = JSON.parse(readFileSync(join(process.cwd(), 'angular.json'), 'utf8')) as {
      projects: { showcase: { architect: { build: { options: { styles: unknown[] } } } } };
    };
    const bundles = workspace.projects.showcase.architect.build.options.styles.filter(
      style => typeof style === 'object'
    );
    const names = SITE_THEMES.flatMap(theme => theme.value ?? []);

    expect(names.length).toBeGreaterThan(0);
    expect(bundles).toEqual(
      names.map(name => ({
        input: `projects/showcase/styles/themes/${name}.scss`,
        bundleName: `theme-${name}`,
        inject: false,
      }))
    );
    for (const name of names) {
      expect(existsSync(join(process.cwd(), `projects/showcase/styles/themes/${name}.scss`)), name).toBe(true);
    }
  });
});
