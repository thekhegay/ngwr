import type { Type } from '@angular/core';

/** One page's preview: the small component its catalog card and its overview both render. */
export interface DocPreview {
  /** Lazy, so the catalog ships no preview until its card is on screen. */
  readonly load: () => Promise<{ readonly default: Type<unknown> }>;
  /**
   * The width the preview is laid out at in a card, in px, when {@link PREVIEW_WIDTH}
   * does not suit it. A wider one is scaled down whole to fit. A preview that
   * measures its own box declares one narrower than any card instead, because
   * a scaled box reports a smaller size than the one it is laid out at.
   */
  readonly width?: number;
  /** Takes the whole card box, with no padding and no scaling: an animated background. */
  readonly fill?: boolean;
}

/** The layout width of a preview that declares none: about one card. */
export const PREVIEW_WIDTH = 240;

/**
 * Route to preview, for every component and animation page. Keyed by the URL
 * the sidebar row carries; `previews.spec.ts` holds the two lists together.
 */
export const PREVIEWS: Readonly<Record<string, DocPreview>> = {
  // Buttons
  '/reference/components/button': {
    load: () => import('../../reference/components/buttons/button/button.preview'),
    width: 300,
  },
  '/reference/components/button-group': {
    load: () => import('../../reference/components/buttons/button-group/button-group.preview'),
  },
  '/reference/components/locale-switch': {
    load: () => import('../../reference/components/buttons/locale-switch/locale-switch.preview'),
  },
  '/reference/components/speed-dial': {
    load: () => import('../../reference/components/buttons/speed-dial/speed-dial.preview'),
    width: 280,
  },
  '/reference/components/theme-switch': {
    load: () => import('../../reference/components/buttons/theme-switch/theme-switch.preview'),
  },
  // Data
  '/reference/components/pagination': {
    load: () => import('../../reference/components/data/pagination/pagination.preview'),
    width: 500,
  },
  '/reference/components/table': {
    load: () => import('../../reference/components/data/table/table.preview'),
    width: 500,
  },
  '/reference/components/virtual-scroll': {
    load: () => import('../../reference/components/data/virtual-scroll/virtual-scroll.preview'),
    width: 320,
  },
  '/reference/components/sortable-list': {
    load: () => import('../../reference/components/data/sortable-list/sortable-list.preview'),
    width: 360,
  },
  '/reference/components/event-calendar': {
    load: () => import('../../reference/components/data/event-calendar/event-calendar.preview'),
    width: 560,
  },
  '/reference/components/tree': { load: () => import('../../reference/components/data/tree/tree.preview') },
  '/reference/components/graph': {
    load: () => import('../../reference/components/data/graph/graph.preview'),
    width: 440,
  },
  // Display
  '/reference/components/avatar': { load: () => import('../../reference/components/display/avatar/avatar.preview') },
  '/reference/components/badge': { load: () => import('../../reference/components/display/badge/badge.preview') },
  '/reference/components/comment': {
    load: () => import('../../reference/components/display/comment/comment.preview'),
    width: 420,
  },
  '/reference/components/compare': {
    load: () => import('../../reference/components/display/compare/compare.preview'),
    width: 360,
  },
  '/reference/components/copy-value': {
    load: () => import('../../reference/components/display/copy-value/copy-value.preview'),
  },
  '/reference/components/counter': { load: () => import('../../reference/components/display/counter/counter.preview') },
  '/reference/components/date-stamp': {
    load: () => import('../../reference/components/display/date-stamp/date-stamp.preview'),
  },
  '/reference/components/keyboard': {
    load: () => import('../../reference/components/display/keyboard/keyboard.preview'),
  },
  '/reference/components/descriptions': {
    load: () => import('../../reference/components/display/descriptions/descriptions.preview'),
    width: 420,
  },
  '/reference/components/divider': { load: () => import('../../reference/components/display/divider/divider.preview') },
  '/reference/components/icon': { load: () => import('../../reference/components/display/icon/icon.preview') },
  '/reference/components/lightbox': {
    load: () => import('../../reference/components/display/lightbox/lightbox.preview'),
  },
  '/reference/components/image-cropper': {
    load: () => import('../../reference/components/display/image-cropper/image-cropper.preview'),
    width: 136,
  },
  '/reference/components/qrcode': { load: () => import('../../reference/components/display/qr/qr.preview') },
  '/reference/components/statistic': {
    load: () => import('../../reference/components/display/statistic/statistic.preview'),
    width: 320,
  },
  '/reference/components/timeline': {
    load: () => import('../../reference/components/display/timeline/timeline.preview'),
    width: 320,
  },
  // Feedback
  '/reference/components/alert': {
    load: () => import('../../reference/components/feedback/alert/alert.preview'),
    width: 380,
  },
  '/reference/components/empty': { load: () => import('../../reference/components/feedback/empty/empty.preview') },
  '/reference/components/load-state': {
    load: () => import('../../reference/components/feedback/load-state/load-state.preview'),
    width: 380,
  },
  '/reference/components/pull-to-refresh': {
    load: () => import('../../reference/components/feedback/pull-to-refresh/pull-to-refresh.preview'),
    width: 320,
  },
  '/reference/components/progress': {
    load: () => import('../../reference/components/feedback/progress/progress.preview'),
  },
  '/reference/components/result': {
    load: () => import('../../reference/components/feedback/result/result.preview'),
    width: 360,
  },
  '/reference/components/skeleton': {
    load: () => import('../../reference/components/feedback/skeleton/skeleton.preview'),
  },
  '/reference/components/spinner': {
    load: () => import('../../reference/components/feedback/spinner/spinner.preview'),
  },
  // Form
  '/reference/components/calendar': {
    load: () => import('../../reference/components/form/calendar/calendar.preview'),
    width: 340,
  },
  '/reference/components/cascader': { load: () => import('../../reference/components/form/cascader/cascader.preview') },
  '/reference/components/checkbox': { load: () => import('../../reference/components/form/checkbox/checkbox.preview') },
  '/reference/components/color-picker': {
    load: () => import('../../reference/components/form/color-picker/color-picker.preview'),
    width: 320,
  },
  '/reference/components/date-picker': {
    load: () => import('../../reference/components/form/date-picker/date-picker.preview'),
  },
  '/reference/components/file-upload': {
    load: () => import('../../reference/components/form/file-upload/file-upload.preview'),
    width: 400,
  },
  '/reference/components/form': { load: () => import('../../reference/components/form/form/form.preview'), width: 360 },
  '/reference/components/form-field': {
    load: () => import('../../reference/components/form/form-field/form-field.preview'),
  },
  '/reference/components/input': { load: () => import('../../reference/components/form/input/input.preview') },
  '/reference/components/input-number': {
    load: () => import('../../reference/components/form/input-number/input-number.preview'),
  },
  '/reference/components/input-otp': {
    load: () => import('../../reference/components/form/input-otp/input-otp.preview'),
    width: 370,
  },
  '/reference/components/knob': { load: () => import('../../reference/components/form/knob/knob.preview') },
  '/reference/components/mention': { load: () => import('../../reference/components/form/mention/mention.preview') },
  '/reference/components/radio': { load: () => import('../../reference/components/form/radio/radio.preview') },
  '/reference/components/rating': { load: () => import('../../reference/components/form/rating/rating.preview') },
  '/reference/components/schema-form': {
    load: () => import('../../reference/components/form/schema-form/schema-form.preview'),
    width: 460,
  },
  '/reference/components/segmented': {
    load: () => import('../../reference/components/form/segmented/segmented.preview'),
    width: 280,
  },
  '/reference/components/select': { load: () => import('../../reference/components/form/select/select.preview') },
  '/reference/components/slider': { load: () => import('../../reference/components/form/slider/slider.preview') },
  '/reference/components/switch': { load: () => import('../../reference/components/form/switch/switch.preview') },
  '/reference/components/textarea': { load: () => import('../../reference/components/form/textarea/textarea.preview') },
  '/reference/components/transfer': {
    load: () => import('../../reference/components/form/transfer/transfer.preview'),
    width: 500,
  },
  '/reference/components/editor': {
    load: () => import('../../reference/components/form/editor/editor.preview'),
    width: 500,
  },
  // Layout
  '/reference/components/card': {
    load: () => import('../../reference/components/layout/card/card.preview'),
    width: 360,
  },
  '/reference/components/carousel': {
    load: () => import('../../reference/components/layout/carousel/carousel.preview'),
    width: 360,
  },
  '/reference/components/collapse': {
    load: () => import('../../reference/components/layout/collapse/collapse.preview'),
    width: 400,
  },
  '/reference/components/layout': {
    load: () => import('../../reference/components/layout/layout/layout.preview'),
    width: 420,
  },
  '/reference/components/list': {
    load: () => import('../../reference/components/layout/list/list.preview'),
    width: 360,
  },
  '/reference/components/page-header': {
    load: () => import('../../reference/components/layout/page-header/page-header.preview'),
    width: 500,
  },
  '/reference/components/resizable': {
    load: () => import('../../reference/components/layout/resizable/resizable.preview'),
    width: 440,
  },
  '/reference/components/splitter': {
    load: () => import('../../reference/components/layout/splitter/splitter.preview'),
    width: 380,
  },
  '/reference/components/toolbar': {
    load: () => import('../../reference/components/layout/toolbar/toolbar.preview'),
    width: 600,
  },
  // Navigation
  '/reference/components/anchor': { load: () => import('../../reference/components/navigation/anchor/anchor.preview') },
  '/reference/components/back-top': {
    load: () => import('../../reference/components/navigation/back-top/back-top.preview'),
  },
  '/reference/components/bottom-nav': {
    load: () => import('../../reference/components/navigation/bottom-nav/bottom-nav.preview'),
    width: 360,
  },
  '/reference/components/breadcrumbs': {
    load: () => import('../../reference/components/navigation/breadcrumbs/breadcrumbs.preview'),
    width: 410,
  },
  '/reference/components/burger': { load: () => import('../../reference/components/navigation/burger/burger.preview') },
  '/reference/components/dropdown': {
    load: () => import('../../reference/components/navigation/dropdown/dropdown.preview'),
  },
  '/reference/components/sidebar': {
    load: () => import('../../reference/components/navigation/sidebar/sidebar.preview'),
  },
  '/reference/components/stepper': {
    load: () => import('../../reference/components/navigation/stepper/stepper.preview'),
    width: 560,
  },
  '/reference/components/tabs': {
    load: () => import('../../reference/components/navigation/tabs/tabs.preview'),
    width: 440,
  },
  // Overlays
  '/reference/components/command-palette': {
    load: () => import('../../reference/components/overlays/command-palette/command-palette.preview'),
    width: 440,
  },
  '/reference/components/context-menu': {
    load: () => import('../../reference/components/overlays/context-menu/context-menu.preview'),
  },
  '/reference/components/dialog': {
    load: () => import('../../reference/components/overlays/dialog/dialog.preview'),
    width: 370,
  },
  '/reference/components/drawer': {
    load: () => import('../../reference/components/overlays/drawer/drawer.preview'),
    width: 500,
  },
  '/reference/components/popconfirm': {
    load: () => import('../../reference/components/overlays/popconfirm/popconfirm.preview'),
    width: 260,
  },
  '/reference/components/popover': {
    load: () => import('../../reference/components/overlays/popover/popover.preview'),
    width: 280,
  },
  '/reference/components/toast': {
    load: () => import('../../reference/components/overlays/toast/toast.preview'),
    width: 360,
  },
  '/reference/components/window': {
    load: () => import('../../reference/components/overlays/window/window.preview'),
    width: 500,
  },
  // Animations: backgrounds
  '/animations/aurora': { load: () => import('../../animations/backgrounds/aurora/aurora.preview'), fill: true },
  '/animations/dot-grid': { load: () => import('../../animations/backgrounds/dot-grid/dot-grid.preview'), fill: true },
  '/animations/flow-lines': {
    load: () => import('../../animations/backgrounds/flow-lines/flow-lines.preview'),
    fill: true,
  },
  '/animations/ripple-grid': {
    load: () => import('../../animations/backgrounds/ripple-grid/ripple-grid.preview'),
    fill: true,
  },
  '/animations/thread-lines': {
    load: () => import('../../animations/backgrounds/thread-lines/thread-lines.preview'),
    fill: true,
  },
  // Animations: interaction
  '/animations/click-sparks': { load: () => import('../../animations/interaction/click-sparks/click-sparks.preview') },
  '/animations/confetti': { load: () => import('../../animations/interaction/confetti/confetti.preview') },
  '/animations/fluid-cursor': {
    load: () => import('../../animations/interaction/fluid-cursor/fluid-cursor.preview'),
    fill: true,
  },
  '/animations/glow-border': { load: () => import('../../animations/interaction/glow-border/glow-border.preview') },
  '/animations/marquee': { load: () => import('../../animations/interaction/marquee/marquee.preview'), width: 168 },
  '/animations/spotlight': { load: () => import('../../animations/interaction/spotlight/spotlight.preview') },
  '/animations/tilt': { load: () => import('../../animations/interaction/tilt/tilt.preview') },
  // Animations: text
  '/animations/blur-reveal': {
    load: () => import('../../animations/text/blur-reveal/blur-reveal.preview'),
    width: 480,
  },
  '/animations/decode': { load: () => import('../../animations/text/decode/decode.preview'), width: 360 },
  '/animations/destruct': { load: () => import('../../animations/text/destruct/destruct.preview'), width: 280 },
  '/animations/falling-letters': {
    load: () => import('../../animations/text/falling-letters/falling-letters.preview'),
    width: 420,
  },
  '/animations/glitch': { load: () => import('../../animations/text/glitch/glitch.preview'), width: 280 },
  '/animations/gradient-flow': { load: () => import('../../animations/text/gradient-flow/gradient-flow.preview') },
  '/animations/orbit': { load: () => import('../../animations/text/orbit/orbit.preview') },
  '/animations/reveal': { load: () => import('../../animations/text/reveal/reveal.preview'), width: 460 },
  '/animations/rotate-reveal': {
    load: () => import('../../animations/text/rotate-reveal/rotate-reveal.preview'),
    width: 440,
  },
  '/animations/shimmer': { load: () => import('../../animations/text/shimmer/shimmer.preview'), width: 480 },
  '/animations/typewriter': { load: () => import('../../animations/text/typewriter/typewriter.preview'), width: 320 },
};
