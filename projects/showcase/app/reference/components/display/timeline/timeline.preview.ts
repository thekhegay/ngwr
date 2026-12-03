import { Component } from '@angular/core';

import { WrTimeline, WrTimelineItem } from 'ngwr/timeline';

@Component({
  selector: 'ngwr-timeline-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrTimeline, WrTimelineItem],
  template: `
    <wr-timeline>
      <wr-timeline-item title="Created" time="2026-05-01">Initial commit.</wr-timeline-item>
      <wr-timeline-item title="Reviewed" time="2026-05-02" color="warning">Three changes requested.</wr-timeline-item>
      <wr-timeline-item title="Merged" time="2026-05-03" color="success">Squashed and merged.</wr-timeline-item>
    </wr-timeline>
  `,
})
export default class TimelinePreview {}
