import { Component } from '@angular/core';

import { WrGraph, type WrGraphEdge, type WrGraphNode } from 'ngwr/graph';

@Component({
  selector: 'ngwr-graph-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrGraph],
  template: `<wr-graph ariaLabel="Writing workflow overview" nodeWidth="104" [nodes]="nodes" [edges]="edges" />`,
})
export default class GraphPreview {
  protected readonly nodes: readonly WrGraphNode[] = [
    { id: 'idea', label: 'Idea' },
    { id: 'sketch', label: 'Sketch' },
    { id: 'outline', label: 'Outline' },
    { id: 'draft', label: 'Draft' },
  ];
  protected readonly edges: readonly WrGraphEdge[] = [
    { from: 'idea', to: 'sketch' },
    { from: 'idea', to: 'outline' },
    { from: 'sketch', to: 'draft' },
    { from: 'outline', to: 'draft' },
  ];
}
