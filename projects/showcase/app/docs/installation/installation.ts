import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { NGWR_PACKAGE } from '../package-spec';

import { COMPATIBILITY } from './compatibility';

import { DocCodeComponent, DocInstallComponent, DocPageComponent, DocSectionComponent } from '#core/components';

/** A stylesheet ngwr ships that no component needs. */
interface OptionalSheet {
  readonly use: string;
  readonly what: string;
  readonly link?: string;
}

/** A schematic and what it does, in one line. */
interface SchematicRow {
  readonly command: string;
  readonly does: string;
}

@Component({
  selector: 'ngwr-installation-page',
  templateUrl: './installation.html',
  imports: [DocPageComponent, DocSectionComponent, DocCodeComponent, DocInstallComponent, RouterLink],
})
export default class InstallationPageComponent {
  protected readonly packages = `${NGWR_PACKAGE} @angular/cdk`;

  protected readonly compatibility = COMPATIBILITY;

  protected readonly optionalSheets: readonly OptionalSheet[] = [
    {
      use: "@use 'ngwr/density';",
      what: 'The density scale. Needed for withDensity() and [wrDensity]',
      link: '/guides/tokens/density',
    },
    { use: "@use 'ngwr/reset';", what: 'A modern CSS reset, optionally in a cascade layer' },
    { use: "@use 'ngwr/grid';", what: 'A 12-column grid and container', link: '/guides/grid' },
    {
      use: "@use 'ngwr/typography-utilities';",
      what: 'Text utility classes',
      link: '/guides/typography/styles',
    },
    { use: "@use 'ngwr/animations';", what: 'Keyframes and animation classes' },
    { use: "@use 'ngwr/breakpoints' as bp;", what: 'Breakpoint mixins for your own SCSS', link: '/guides/grid' },
  ];

  protected readonly schematics: readonly SchematicRow[] = [
    {
      command: `ng add ${NGWR_PACKAGE}`,
      does: 'Installs peers, adds the theme to styles, prints the providers to paste',
    },
    { command: `ng add ${NGWR_PACKAGE} --styles=theme --density=lg`, does: 'The same without prompts' },
    { command: 'ng g ngwr:use WrButton --path <file>', does: 'Adds the import and puts it in the component imports' },
    {
      command: 'ng g ngwr:provider <name>',
      does: 'Adds a provider to app.config.ts: density, toast, storage or theme inside provideWr(), icons, i18n or loading-bar-router as a call of its own',
    },
    {
      command: 'ng g ngwr:component-style <name>',
      does: "Adds @use 'ngwr/<name>' to global styles, below the theme line",
    },
    { command: 'ng g ngwr:icon-set', does: 'Writes a tree-shaken icon barrel' },
    { command: 'ng g ngwr:page', does: 'Scaffolds a form, table or dashboard page' },
    {
      command: 'ng g ngwr:eject <entry>',
      does: "Copies a component's source into the app, where ng update no longer reaches it",
    },
    {
      command: 'ng g ngwr:value-input',
      does: 'Moves (input) handlers on wrInput elements to (valueInput), and lists what it left alone',
    },
    { command: `ng update ${NGWR_PACKAGE}`, does: 'Updates from any earlier major and runs its migrations' },
  ];

  protected readonly snippets = {
    ngAdd: `ng add ${NGWR_PACKAGE}`,
    styles: `@use 'ngwr/theme';
@use 'ngwr/button';
@use 'ngwr/select';`,
    resetLayer: `@use 'ngwr/theme';
@use 'ngwr/reset' with ($layer: 'reset');
@use 'ngwr/select';`,
    usage: `import { Component } from '@angular/core';
import { WrButton } from 'ngwr/button';

@Component({
  selector: 'app-root',
  imports: [WrButton],
  template: \`<wr-btn color="primary">Save</wr-btn>\`,
})
export class App {}`,
    icons: `import type { ApplicationConfig } from '@angular/core';
import { Check } from 'lucide';
import { wrLucideIcons, provideWrIcons } from 'ngwr/icon';

export const appConfig: ApplicationConfig = {
  providers: [provideWrIcons(wrLucideIcons({ check: Check }))],
};`,
    configure: `import type { ApplicationConfig } from '@angular/core';
import { provideWr } from 'ngwr';
import { withDensity } from 'ngwr/density';
import { withToast } from 'ngwr/toast';

export const appConfig: ApplicationConfig = {
  providers: [provideWr(withDensity(), withToast({ duration: 6000 }))],
};`,
  };
}
