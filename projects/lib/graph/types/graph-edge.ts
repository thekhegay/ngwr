/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * A parent-child link: `from` is the parent, `to` the child. The line is drawn
 * with its arrow at the child.
 *
 * Several edges between one pair and edges that close a cycle are both legal.
 * An edge naming a node that does not exist is skipped (dev mode warns).
 */
export interface WrGraphEdge {
  /** Id of the parent node. */
  readonly from: string;
  /** Id of the child node. */
  readonly to: string;
  /**
   * Any CSS colour, `var(--x)` included. Paints this edge's line and its
   * arrowhead, also while a selection lights it. Unset keeps `--wr-graph-edge-color`.
   */
  readonly color?: string;
  /**
   * Short text drawn at the middle of the edge's route, on a backing that keeps
   * it readable over crossing lines. It is a visual annotation: the edges are
   * hidden from assistive technology, and so is the label.
   */
  readonly label?: string;
}
