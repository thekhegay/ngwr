import { Component, signal } from '@angular/core';

import { WrCarousel, WrCarouselSlide } from 'ngwr/carousel';
import { WrPagination } from 'ngwr/pagination';
import { WrSidebar, type WrSidebarEntry } from 'ngwr/sidebar';
import { WrSplitter } from 'ngwr/splitter';
import { WrStep, WrStepper } from 'ngwr/stepper';
import { WrTab, WrTabs } from 'ngwr/tabs';

import { click, drag, press, q } from '../dom';
import { type BenchFixture, fixture } from '../fixture';

function nth(root: ParentNode, selector: string, index: number): HTMLElement {
  const found = root.querySelectorAll<HTMLElement>(selector)[index];
  if (!found) throw new Error(`bench: nothing matches "${selector}" at ${index}`);
  return found;
}

function last(root: ParentNode, selector: string): HTMLElement {
  const all = root.querySelectorAll<HTMLElement>(selector);
  const found = all[all.length - 1];
  if (!found) throw new Error(`bench: nothing matches "${selector}"`);
  return found;
}

const TAB_TITLES = [
  'Overview',
  'Activity',
  'Members',
  'Billing',
  'Invoices',
  'Usage',
  'Integrations',
  'Webhooks',
  'API keys',
  'Audit log',
  'Security',
  'Settings',
];

@Component({
  selector: 'bench-tabs',
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs style="width: 480px" [(active)]="active">
      @for (title of titles; track title; let index = $index) {
        <wr-tab [key]="'tab-' + index" [title]="title">
          <p>{{ title }} for the Acme workspace: {{ index + 3 }} changes since the last review.</p>
        </wr-tab>
      }
    </wr-tabs>
  `,
})
class Tabs {
  readonly titles = TAB_TITLES;
  readonly active = signal<string | null>(null);
}

@Component({
  selector: 'bench-stepper',
  imports: [WrStepper, WrStep],
  template: `
    <wr-stepper [(active)]="active">
      <wr-step label="Account"><p>Create the workspace owner.</p></wr-step>
      <wr-step label="Profile" description="Name and avatar"><p>Tell your team who you are.</p></wr-step>
      <wr-step label="Team"><p>Invite four colleagues.</p></wr-step>
      <wr-step label="Billing"><p>Pick a plan.</p></wr-step>
      <wr-step label="Review"><p>Check everything and finish.</p></wr-step>
    </wr-stepper>
  `,
})
class Stepper {
  readonly active = signal(0);
}

const SLIDES = ['Plan', 'Build', 'Review', 'Ship', 'Measure', 'Repeat'];

@Component({
  selector: 'bench-carousel',
  imports: [WrCarousel, WrCarouselSlide],
  template: `
    <wr-carousel style="display: block; width: 600px; height: 240px" [(active)]="active">
      @for (slide of slides; track slide) {
        <wr-carousel-slide>
          <div style="display: flex; align-items: center; justify-content: center; height: 100%">{{ slide }}</div>
        </wr-carousel-slide>
      }
    </wr-carousel>
  `,
})
class Carousel {
  readonly slides = SLIDES;
  readonly active = signal(0);
}

@Component({
  selector: 'bench-carousel-autoplay',
  imports: [WrCarousel, WrCarouselSlide],
  template: `
    <wr-carousel
      style="display: block; width: 600px; height: 240px"
      [autoplay]="true"
      [intervalMs]="2000"
      [(active)]="active"
    >
      @for (slide of slides; track slide) {
        <wr-carousel-slide>
          <div style="display: flex; align-items: center; justify-content: center; height: 100%">{{ slide }}</div>
        </wr-carousel-slide>
      }
    </wr-carousel>
  `,
})
class CarouselAutoplay {
  readonly slides = SLIDES;
  readonly active = signal(0);
}

@Component({
  selector: 'bench-pagination',
  imports: [WrPagination],
  template: `<wr-pagination
    [total]="500"
    [showTotal]="true"
    [showJumper]="true"
    [(page)]="page"
    [(pageSize)]="size"
  />`,
})
class Pagination {
  readonly page = signal(1);
  readonly size = signal(10);
}

const GROUP_TITLES = ['Projects', 'Reports', 'People', 'Admin'];

function actionRow(title: string, icon: string): WrSidebarEntry {
  return { title, icon, action: () => undefined };
}

const SIDEBAR_ENTRIES: readonly WrSidebarEntry[] = [
  actionRow('Home', 'home'),
  actionRow('Inbox', 'bell'),
  ...GROUP_TITLES.map((title, index): WrSidebarEntry => ({
    title,
    icon: 'folder',
    count: index + 3,
    defaultOpen: index === 0,
    children: [
      actionRow(`${title} overview`, 'file'),
      actionRow(`${title} recent`, 'star'),
      actionRow(`${title} archived`, 'file'),
      {
        title: `${title} settings`,
        icon: 'settings',
        badge: { text: 'New', tone: 'primary' },
        action: () => undefined,
      },
    ],
  })),
  actionRow('Favourites', 'star'),
  actionRow('Settings', 'settings'),
];

@Component({
  selector: 'bench-sidebar',
  imports: [WrSidebar],
  template: `<wr-sidebar style="display: block; width: 280px" ariaLabel="Workspace" [entries]="entries" />`,
})
class Sidebar {
  readonly entries = SIDEBAR_ENTRIES;
}

@Component({
  selector: 'bench-splitter',
  imports: [WrSplitter],
  template: `
    <wr-splitter style="height: 320px; width: 800px" [(position)]="outer">
      <div wrSplitterStart style="padding: 12px">Files</div>
      <div wrSplitterEnd style="height: 100%">
        <wr-splitter style="height: 100%" [(position)]="inner">
          <div wrSplitterStart style="padding: 12px">Editor</div>
          <div wrSplitterEnd style="padding: 12px">Preview</div>
        </wr-splitter>
      </div>
    </wr-splitter>
  `,
})
class Splitter {
  readonly outer = signal(25);
  readonly inner = signal(60);
}

export const NAVIGATION_FIXTURES: readonly BenchFixture[] = [
  fixture('navigation/tabs', Tabs, {
    'select-third': (_, host) => click(nth(host, '.wr-tabs__tab', 2)),
    'arrow-right': () => press('ArrowRight'),
    'arrow-right-again': () => press('ArrowRight'),
    end: () => press('End'),
    narrow: (_, host) => void (q(host, 'wr-tabs').style.width = '240px'),
    widen: (_, host) => void (q(host, 'wr-tabs').style.width = '480px'),
    home: () => press('Home'),
  }),
  fixture('navigation/stepper', Stepper, {
    next: (_, host) => click(nth(host, '.wr-stepper__header-button', 1)),
    'next-again': (_, host) => click(nth(host, '.wr-stepper__header-button', 2)),
    back: (_, host) => click(nth(host, '.wr-stepper__header-button', 1)),
  }),
  fixture('navigation/carousel', Carousel, {
    next: (_, host) => click(q(host, '.wr-carousel__nav--next')),
    'next-again': (_, host) => click(q(host, '.wr-carousel__nav--next')),
    prev: (_, host) => click(q(host, '.wr-carousel__nav--prev')),
    dot: (_, host) => click(nth(host, '.wr-carousel__dot', 4)),
  }),
  fixture('navigation/carousel-autoplay', CarouselAutoplay, {}, { clocked: true }),
  fixture('navigation/pagination', Pagination, {
    next: (_, host) => click(nth(host, '.wr-pagination__nav-btn', 1)),
    page: (_, host) => click(nth(host, '.wr-pagination__page', 2)),
    last: (_, host) => click(last(host, '.wr-pagination__page')),
    first: (_, host) => click(nth(host, '.wr-pagination__page', 0)),
  }),
  fixture('navigation/sidebar', Sidebar, {
    collapse: (_, host) => click(nth(host, 'button[aria-expanded]', 0)),
    expand: (_, host) => click(nth(host, 'button[aria-expanded]', 0)),
    'open-group': (_, host) => click(nth(host, 'button[aria-expanded]', 2)),
    'close-group': (_, host) => click(nth(host, 'button[aria-expanded]', 2)),
  }),
  fixture('navigation/splitter', Splitter, {
    drag: (_, host) => {
      const divider = q(host, '.wr-splitter__divider');
      const { left, top, width, height } = divider.getBoundingClientRect();
      const from: [number, number] = [left + width / 2, top + height / 2];
      drag(divider, from, [from[0] + 120, from[1]]);
    },
    'arrow-right': (_, host) => press('ArrowRight', q(host, '.wr-splitter__divider')),
    'arrow-left': (_, host) => press('ArrowLeft', q(host, '.wr-splitter__divider')),
    end: (_, host) => press('End', q(host, '.wr-splitter__divider')),
    home: (_, host) => press('Home', q(host, '.wr-splitter__divider')),
  }),
];
