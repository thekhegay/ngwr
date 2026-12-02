import { Component, signal } from '@angular/core';

import { WrTree, type WrTreeNode } from 'ngwr/tree';

@Component({
  selector: 'ngwr-tree-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrTree],
  template: `<wr-tree ariaLabel="Project files" [nodes]="nodes" [(selected)]="selected" [(expanded)]="expanded" />`,
})
export default class TreePreview {
  protected readonly nodes: readonly WrTreeNode[] = [
    {
      id: 'src',
      label: 'src',
      children: [
        { id: 'src/app.ts', label: 'app.ts' },
        { id: 'src/main.ts', label: 'main.ts' },
      ],
    },
    { id: 'public', label: 'public', children: [{ id: 'public/logo.svg', label: 'logo.svg' }] },
    { id: 'package.json', label: 'package.json' },
  ];
  protected readonly selected = signal<readonly string[]>(['src/app.ts']);
  protected readonly expanded = signal<readonly string[]>(['src']);
}
