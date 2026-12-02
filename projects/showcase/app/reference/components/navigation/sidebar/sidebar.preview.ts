import { Component } from '@angular/core';

import { BookOpen, Layers, Settings } from 'lucide';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';
import { WrSidebar, type WrSidebarEntry } from 'ngwr/sidebar';

@Component({
  selector: 'ngwr-sidebar-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrSidebar],
  providers: [provideWrIcons(wrLucideIcons({ book: BookOpen, layers: Layers, cog: Settings }))],
  template: `<wr-sidebar
    class="ngwr-demo-frame ngwr-demo-frame--outlined"
    ariaLabel="Workspace"
    [entries]="entries"
  />`,
})
export default class SidebarPreview {
  protected readonly entries: readonly WrSidebarEntry[] = [
    { title: 'Sidebar', icon: 'book', url: ['/reference/components', 'sidebar'] },
    {
      title: 'Projects',
      icon: 'layers',
      count: 2,
      countLabel: '2 projects',
      defaultOpen: true,
      children: [
        { title: 'Roadmap', action: () => undefined },
        { title: 'Releases', badge: { text: 'New', tone: 'primary' }, action: () => undefined },
      ],
    },
    { title: 'Settings', icon: 'cog', action: () => undefined },
  ];
}
