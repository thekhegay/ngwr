import { Component, signal } from '@angular/core';

import { WrCalendar } from 'ngwr/calendar';
import { WrEventCalendar, type WrCalendarEvent, type WrCalendarView } from 'ngwr/event-calendar';
import { WrGraph, type WrGraphEdge, type WrGraphNode } from 'ngwr/graph';
import { WrList, WrListItem } from 'ngwr/list';
import { WrDragHandle, WrSortableItem, WrSortableList } from 'ngwr/sortable-list';
import { WrTable, type WrTableColumns } from 'ngwr/table';
import type { WrColor } from 'ngwr/theme';
import { WrTransfer } from 'ngwr/transfer';
import { WrTree, type WrTreeChildrenLoader, type WrTreeNode } from 'ngwr/tree';
import { WrVirtualScroll } from 'ngwr/virtual-scroll';

import { type BenchPerson, options, people } from '../data';
import { click, drag, press, q, scroll } from '../dom';
import { type BenchFixture, fixture } from '../fixture';

const PEOPLE = people(2000);

const COLUMNS: WrTableColumns<BenchPerson> = {
  id: { title: 'ID', sortable: true, width: 80, align: 'end' },
  name: { title: 'Name', sortable: true, width: 200 },
  email: { title: 'Email', width: 300 },
  role: { title: 'Role', sortable: true, width: 120 },
  team: { title: 'Team', sortable: true, width: 140 },
  seats: { title: 'Seats', sortable: true, width: 100, align: 'end' },
};

const SORT_NAME = 'thead tr:last-child th:nth-child(3) .wr-table__sort-btn';
const SORT_TEAM = 'thead tr:last-child th:nth-child(6) .wr-table__sort-btn';

@Component({
  selector: 'bench-table',
  imports: [WrTable],
  template: `<wr-table
    [columns]="columns"
    [items]="rows"
    rowKey="id"
    rowSelection="multiple"
    virtualScroll
    [rowHeight]="44"
    [viewportHeight]="480"
    [(selection)]="selection"
  />`,
})
class Table {
  protected readonly columns = COLUMNS;
  protected readonly rows = PEOPLE;
  protected readonly selection = signal<readonly unknown[]>([]);
}

@Component({
  selector: 'bench-table-paged',
  imports: [WrTable],
  template: `<wr-table
    [columns]="columns"
    [items]="rows"
    rowKey="id"
    rowSelection="multiple"
    [pageSize]="50"
    [(page)]="page"
    [(selection)]="selection"
  />`,
})
class TablePaged {
  protected readonly columns = COLUMNS;
  protected readonly rows = PEOPLE;
  protected readonly page = signal(1);
  protected readonly selection = signal<readonly unknown[]>([]);
}

const AREAS = ['Platform', 'Growth', 'Design', 'Data', 'Sales'];

function leaves(parent: string, count: number): WrTreeNode[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${parent}/file-${index + 1}.ts`,
    label: `file-${index + 1}.ts`,
  }));
}

const TREE_NODES: readonly WrTreeNode[] = [
  { id: 'archive', label: 'Archive', hasChildren: true },
  ...AREAS.map(area => ({
    id: area,
    label: area,
    children: Array.from({ length: 5 }, (_, index) => {
      const id = `${area}/module-${index + 1}`;
      return { id, label: `module-${index + 1}`, children: leaves(id, 11) };
    }),
  })),
];

@Component({
  selector: 'bench-tree',
  imports: [WrTree],
  template: `<wr-tree
    ariaLabel="Project files"
    [nodes]="nodes"
    [loadChildren]="load"
    [(selected)]="selected"
    [(expanded)]="expanded"
  />`,
})
class Tree {
  protected readonly nodes = TREE_NODES;
  protected readonly load: WrTreeChildrenLoader = node => Promise.resolve(leaves(node.id, 5));
  protected readonly selected = signal<readonly string[]>([]);
  protected readonly expanded = signal<readonly string[]>([]);
}

interface Task {
  readonly id: number;
  readonly label: string;
}

@Component({
  selector: 'bench-sortable-list',
  imports: [WrSortableList, WrSortableItem, WrDragHandle],
  template: `<wr-sortable-list ariaLabel="Backlog" style="width: 360px" [(items)]="tasks">
    @for (task of tasks(); track task.id) {
      <wr-sortable-item>
        <div style="display: flex; gap: 0.75rem; align-items: center; padding: 0.5rem 0.75rem; height: 40px">
          <span wrDragHandle>≡</span>
          <span>{{ task.label }}</span>
        </div>
      </wr-sortable-item>
    }
  </wr-sortable-list>`,
})
class SortableList {
  protected readonly tasks = signal<Task[]>(
    people(30).map(person => ({ id: person.id, label: `${person.name} - ${person.team}` }))
  );
}

const CONTACTS = options(200);

@Component({
  selector: 'bench-list',
  imports: [WrList, WrListItem],
  template: `<wr-list
    bordered
    dividers
    selection="multiple"
    ariaLabel="Contacts"
    style="width: 360px"
    [(value)]="picked"
  >
    @for (contact of contacts; track contact.value) {
      <wr-list-item [value]="contact.value">
        <span wrListItemLeading>{{ contact.value }}</span>
        {{ contact.label }}
        <span wrListItemTrailing>{{ contact.value % 40 }}</span>
      </wr-list-item>
    }
  </wr-list>`,
})
class List {
  protected readonly contacts = CONTACTS;
  protected readonly picked = signal<unknown>([]);
}

@Component({
  selector: 'bench-virtual-scroll',
  imports: [WrVirtualScroll],
  template: `<wr-virtual-scroll [items]="rows" [itemSize]="32" [height]="320" style="width: 420px">
    <ng-template let-row let-i="index">
      <div style="height: 32px; line-height: 32px; padding: 0 1rem">{{ i + 1 }}. {{ row.name }}</div>
    </ng-template>
  </wr-virtual-scroll>`,
})
class VirtualScroll {
  protected readonly rows = people(10000);
}

@Component({
  selector: 'bench-transfer',
  imports: [WrTransfer],
  template: `<wr-transfer sourceTitle="Everyone" targetTitle="Reviewers" [items]="items" [(value)]="value" />`,
})
class Transfer {
  protected readonly items = options(200);
  protected readonly value = signal<readonly unknown[]>([]);
}

const GRAPH_NODES: readonly WrGraphNode[] = Array.from({ length: 60 }, (_, index) => ({
  id: `n${index}`,
  label: `Service ${index + 1}`,
}));

const GRAPH_EDGES: readonly WrGraphEdge[] = [
  ...Array.from({ length: 59 }, (_, index) => ({ from: `n${Math.floor(index / 2)}`, to: `n${index + 1}` })),
  ...Array.from({ length: 28 }, (_, index) => ({ from: `n${index + 1}`, to: `n${index + 32}` })),
  { from: 'n0', to: 'n40' },
  { from: 'n0', to: 'n41' },
  { from: 'n0', to: 'n42' },
];

@Component({
  selector: 'bench-graph',
  imports: [WrGraph],
  template: `<div class="bench-box">
    <wr-graph
      ariaLabel="Service map"
      zoomable
      selectable
      [nodes]="nodes"
      [edges]="edges"
      [(selected)]="selected"
      [(zoom)]="zoom"
    />
  </div>`,
})
class Graph {
  protected readonly nodes = GRAPH_NODES;
  protected readonly edges = GRAPH_EDGES;
  protected readonly selected = signal<string | null>(null);
  protected readonly zoom = signal(1);
}

@Component({
  selector: 'bench-calendar',
  imports: [WrCalendar],
  template: `<wr-calendar [(date)]="date" />`,
})
class Calendar {
  protected readonly date = signal<Date | null>(new Date(2026, 7, 12));
}

const TEAM_EVENTS = people(80);

const EVENTS: readonly WrCalendarEvent[] = TEAM_EVENTS.map((person, index) => {
  const day = 20 + ((index * 7) % 48);
  const allDay = index % 10 === 0;
  const hour = 8 + (index % 9);
  const minutes = (index % 2) * 30;
  const colors: readonly WrColor[] = ['primary', 'success', 'warning', 'danger', 'info'];
  return {
    id: person.id,
    title: `${person.team} sync`,
    start: allDay ? new Date(2026, 6, day) : new Date(2026, 6, day, hour, minutes),
    end: allDay ? new Date(2026, 6, day + 1) : new Date(2026, 6, day, hour + 1, minutes),
    allDay,
    color: colors[index % colors.length],
  };
});

@Component({
  selector: 'bench-event-calendar',
  imports: [WrEventCalendar],
  template: `<wr-event-calendar style="width: 960px" [events]="events" [(view)]="view" [(date)]="date" />`,
})
class EventCalendar {
  protected readonly events = EVENTS;
  protected readonly view = signal<WrCalendarView>('month');
  protected readonly date = signal(new Date(2026, 7, 12));
}

const SOURCE = '.wr-transfer__pane:not(.wr-transfer__pane--target)';

const checkbox = (host: HTMLElement, selector: string): HTMLElement => q(host, `${selector} .wr-checkbox__input`);

export const DATA_FIXTURES: readonly BenchFixture[] = [
  fixture('data/table', Table, {
    sort: (_, host) => click(q(host, SORT_NAME)),
    sortAgain: (_, host) => click(q(host, SORT_NAME)),
    select: (_, host) => click(checkbox(host, '.wr-table__td--select')),
    selectAll: (_, host) => click(checkbox(host, '.wr-table__th--select')),
    scroll: (_, host) => scroll(q(host, '.wr-table__scroll'), 40000),
  }),
  fixture('data/table-paged', TablePaged, {
    next: (_, host) => click(q(host, '.wr-pagination__nav > .wr-pagination__nav-btn:last-child')),
    nextAgain: (_, host) => click(q(host, '.wr-pagination__nav > .wr-pagination__nav-btn:last-child')),
    sort: (_, host) => click(q(host, SORT_TEAM)),
  }),
  fixture('data/tree', Tree, {
    expand: (_, host) => click(q(host, '[data-tree-index="1"] .wr-tree__toggle')),
    expandNested: (_, host) => click(q(host, '[data-tree-index="2"] .wr-tree__toggle')),
    expandLazy: (_, host) => click(q(host, '[data-tree-index="0"] .wr-tree__toggle')),
    collapse: (_, host) => click(q(host, '[data-tree-index="0"] .wr-tree__toggle')),
    select: (_, host) => click(q(host, '[data-tree-index="3"]')),
    down: (_, host) => press('ArrowDown', q(host, '.wr-tree__list')),
    right: (_, host) => press('ArrowRight', q(host, '.wr-tree__list')),
    left: (_, host) => press('ArrowLeft', q(host, '.wr-tree__list')),
    up: (_, host) => press('ArrowUp', q(host, '.wr-tree__list')),
  }),
  fixture('data/sortable-list', SortableList, {
    grab: (_, host) => {
      q(host, 'wr-sortable-item').focus();
      press(' ', q(host, 'wr-sortable-item'));
    },
    moveDown: (_, host) => press('ArrowDown', q(host, '.wr-sortable-list__item--grabbed')),
    moveDownAgain: (_, host) => press('ArrowDown', q(host, '.wr-sortable-list__item--grabbed')),
    drop: (_, host) => press(' ', q(host, '.wr-sortable-list__item--grabbed')),
    drag: (_, host) => {
      const handle = q(host, '.wr-drag-handle');
      const { left, top, width, height } = handle.getBoundingClientRect();
      const x = left + width / 2;
      const y = top + height / 2;
      drag(handle, [x, y], [x, y + 120]);
    },
  }),
  fixture('data/list', List, {
    pick: (_, host) => click(q(host, 'wr-list-item')),
    down: () => press('ArrowDown'),
    toggle: () => press(' '),
    end: () => press('End'),
    pickLast: () => press(' '),
    home: () => press('Home'),
  }),
  fixture('data/virtual-scroll', VirtualScroll, {
    middle: (_, host) => scroll(q(host, '.wr-virtual-scroll__viewport'), 160000),
    end: (_, host) => scroll(q(host, '.wr-virtual-scroll__viewport'), 320000),
    top: (_, host) => scroll(q(host, '.wr-virtual-scroll__viewport'), 0),
  }),
  fixture('data/transfer', Transfer, {
    pick1: (_, host) => click(checkbox(host, `${SOURCE} .wr-transfer__item:nth-child(1)`)),
    pick2: (_, host) => click(checkbox(host, `${SOURCE} .wr-transfer__item:nth-child(2)`)),
    pick3: (_, host) => click(checkbox(host, `${SOURCE} .wr-transfer__item:nth-child(3)`)),
    moveRight: (_, host) => click(q(host, '.wr-transfer__move--to-target')),
    pickBack: (_, host) => click(checkbox(host, '.wr-transfer__pane--target .wr-transfer__item:nth-child(1)')),
    moveLeft: (_, host) => click(q(host, '.wr-transfer__move--to-source')),
  }),
  fixture('data/graph', Graph, {
    select: (_, host) => click(q(host, '.wr-graph__select')),
    zoomIn: (_, host) => click(q(host, '.wr-graph__control--zoom-in')),
    zoomOut: (_, host) => click(q(host, '.wr-graph__control--zoom-out')),
    fit: (_, host) => click(q(host, '.wr-graph__control--fit')),
    clear: (_, host) => press('Escape', q(host, '.wr-graph__select')),
  }),
  fixture('data/calendar', Calendar, {
    next: (_, host) => click(q(host, '.wr-calendar__nav--next')),
    pick: (_, host) =>
      click(q(host, '.wr-calendar__week:nth-child(3) .wr-calendar__day:not(.wr-calendar__day--out-of-month)')),
    openMonths: (_, host) => click(q(host, '.wr-calendar__label')),
    pickMonth: (_, host) => click(q(host, '.wr-calendar__chip')),
  }),
  fixture('data/event-calendar', EventCalendar, {
    next: (_, host) => click(q(host, '.wr-event-calendar__step--next')),
    week: (_, host) => click(q(host, '.wr-event-calendar__view:nth-child(2)')),
    nextWeek: (_, host) => click(q(host, '.wr-event-calendar__step--next')),
    day: (_, host) => click(q(host, '.wr-event-calendar__view:nth-child(3)')),
    today: (_, host) => click(q(host, '.wr-event-calendar__today')),
    month: (_, host) => click(q(host, '.wr-event-calendar__view:nth-child(1)')),
  }),
];
