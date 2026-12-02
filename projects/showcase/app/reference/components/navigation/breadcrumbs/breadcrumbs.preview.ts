import { Component } from '@angular/core';

import { Folder, Home } from 'lucide';
import { WrBreadcrumbs, WrBreadcrumbsItem } from 'ngwr/breadcrumbs';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';

@Component({
  selector: 'ngwr-breadcrumbs-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrBreadcrumbs, WrBreadcrumbsItem],
  providers: [provideWrIcons(wrLucideIcons({ home: Home, folder: Folder }))],
  template: `
    <wr-breadcrumbs>
      <wr-breadcrumbs-item icon="home" routerLink="/">Home</wr-breadcrumbs-item>
      <wr-breadcrumbs-item icon="folder" routerLink="/reference/components">Components</wr-breadcrumbs-item>
      <wr-breadcrumbs-item>Breadcrumbs</wr-breadcrumbs-item>
    </wr-breadcrumbs>
  `,
})
export default class BreadcrumbsPreview {}
