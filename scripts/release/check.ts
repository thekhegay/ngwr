/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * Refuses a release whose CHANGELOG section misses something that ships.
 *
 * The section is written when the release pull request is cut. A feat or fix
 * merged into main after that reaches the release branch through "Update
 * branch", ships in the tag, and is written down nowhere: the next section
 * starts from the new tag, which already contains it. `publish.yml` runs this
 * before it stages anything, and the cure is to revert the release commit, as
 * `chore: revert vX.Y.Z`, and run the Release PR workflow again with the same bump.
 *
 * Usage:
 *   pnpm release:check
 */

import { exit } from 'node:process';

import { latestSection } from '../lib/changelog/extract-latest-section';
import { err } from '../lib/log/err';
import { info } from '../lib/log/info';
import { commitsSince } from '../lib/version/commits-since';
import { previousTag } from '../lib/version/previous-tag';
import { readCurrentVersion } from '../lib/version/read-current';

// The types conventional-changelog's `conventionalcommits` preset lists.
const LISTED = /^[0-9a-f]{40} (feat|fix|perf|revert)(\([^)]*\))?!?:/;

const version = readCurrentVersion();
const latest = latestSection();
if (!latest?.heading.includes(`[${version}]`)) {
  err(`CHANGELOG.md does not open with a ${version} section. Run the Release PR workflow again.`);
  exit(1);
}
const section = `${latest.heading}\n${latest.body}`;

const since = previousTag(version);
const missing = commitsSince(since ?? null)
  .map(commit => `${commit.sha} ${commit.subject}`)
  .filter(line => LISTED.test(line))
  .filter(line => !section.includes(line.slice(0, 40)));

if (missing.length > 0) {
  err(`CHANGELOG.md misses ${missing.length} commit(s) that would ship in v${version}:`);
  for (const line of missing) err(`  ${line.slice(0, 7)} ${line.slice(41)}`);
  err('main moved after the release pull request was cut. Revert the release commit, as');
  err(`chore: revert v${version}, and run the Release PR workflow again with the same bump.`);
  exit(1);
}
info(`✓ CHANGELOG.md names every listed commit since ${since ?? 'the first commit'}`);
