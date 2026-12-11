/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type Rule, type SchematicContext, SchematicsException, type Tree } from '@angular-devkit/schematics';
import { getWorkspace } from '@schematics/angular/utility/workspace';
import * as ts from 'typescript';

import { propertyKey, unwrap } from '../utility/ast';
import { NOT_SASS_ADVICE, addStyleUse, globalStylesheet, isSass } from '../utility/global-styles';

import type { ProviderName, Schema } from './schema';

interface ProviderSpec {
  readonly subpath: string;
  /** What `call` invokes, imported from `subpath`. */
  readonly factory: string;
  /** Call expression spliced in. */
  readonly call: string;
  /** Extra imports needed to make `call` compile. */
  readonly extras?: readonly (readonly [string, string])[];
  /**
   * A `provideWr()` feature: `call` goes INSIDE the array's `provideWr(...)`,
   * which is added — with its import from `ngwr` — when the array has none.
   * Two `provideWr()` calls would compile, so splicing into the one that is
   * there is what keeps app-wide configuration in one place.
   */
  readonly feature?: boolean;
  /**
   * An entry point whose stylesheet the provider is inert without, added to the
   * global stylesheet after the theme. Only `density` has one: `withDensity()`
   * writes `data-wr-density` on `<html>`, and the multipliers that attribute
   * selects live in `ngwr/density`'s sheet, which no component sheet loads.
   */
  readonly stylesheet?: string;
  /**
   * Calls of the same entry point the provider does nothing useful without,
   * each a provider of its own in the same array. Written with `call` when the
   * array has none of it; listed, and nothing written, when `call` is already
   * there, since its arguments say which of them fit and only the app knows.
   */
  readonly companions?: readonly Companion[];
  /** Said once after the companions are written or listed. */
  readonly note?: string;
}

interface Companion {
  readonly factory: string;
  readonly call: string;
  readonly extras?: readonly (readonly [string, string])[];
  /** Whether `node`, the array or a constant it names, already does this call's job under another name. */
  readonly covered?: (file: ts.SourceFile, node: ts.Node) => boolean;
}

/** The root entry point's single call that carries every feature. */
const PROVIDE_WR = 'provideWr';

// Every entry here has to name a factory that `ngwr` actually exports, with a
// call that type-checks. `ngwr/cookie` ships no provider — `WrCookie` is an
// injectable service and needs no bootstrap wiring. `ngwr/overlay` is absent
// since v15: its isolated container is the tokens' default, with no call. The
// loading bar's provider is the ROUTER half, from its own entry point: without
// it the bar never moves for navigation, and nothing says so. Of the
// `provideWr()` features, `withTheme()` is offered bare, which is what makes a
// stored scheme land at boot; `withMeta()` and `withDates()` are not, since each
// exists to carry a value only the app knows — `<head>` defaults, a locale or an
// adapter. The i18n setup is the three calls `mcp/providers.ts` names: a bare
// `provideWrI18n()` compiles and translates nothing, since ngwr registers no
// catalog of its own and a loader serves only what it is given.
const PROVIDERS: Record<ProviderName, ProviderSpec> = {
  icons: {
    // `ngwr/icon` ships no icons — there are no bare icon exports. The glyphs
    // come from the app's own `lucide` install through `wrLucideIcons()`, exactly
    // as `ng add` wires them.
    subpath: 'ngwr/icon',
    factory: 'provideWrIcons',
    call: 'provideWrIcons(wrLucideIcons({ plus: Plus, trash: Trash2 }))',
    extras: [
      ['wrLucideIcons', 'ngwr/icon'],
      ['Plus, Trash2', 'lucide'],
    ],
  },
  // `withToast` takes a required config object, so the call cannot be bare.
  toast: { subpath: 'ngwr/toast', factory: 'withToast', call: 'withToast({})', feature: true },
  i18n: {
    subpath: 'ngwr/i18n',
    factory: 'provideWrI18n',
    call: 'provideWrI18n()',
    companions: [
      {
        factory: 'provideWrI18nBaseCatalogs',
        call: 'provideWrI18nBaseCatalogs({ en: wrEn })',
        extras: [['wrEn', 'ngwr/i18n/en']],
      },
      {
        factory: 'provideWrI18nStaticLoader',
        call: 'provideWrI18nStaticLoader({ en: {} })',
        covered: (file, node) =>
          !!findCall(file, node, 'provideWrI18nHttpLoader') ||
          mentions(file, node, 'WR_I18N_LOADER') ||
          hasOption(findCall(file, node, 'provideWrI18n'), 'loader'),
      },
    ],
    note:
      "Your own keys go in the loader, per locale; ngwr's catalogs go in provideWrI18nBaseCatalogs(), one per " +
      'locale you ship (wrRu from ngwr/i18n/ru, and so on). Never spread an ngwr catalog into yours: a spread ' +
      'is shallow and drops one side of every namespace both define.',
  },
  density: {
    subpath: 'ngwr/density',
    factory: 'withDensity',
    call: 'withDensity()',
    feature: true,
    stylesheet: 'density',
  },
  storage: { subpath: 'ngwr/storage', factory: 'withStorage', call: 'withStorage()', feature: true },
  theme: { subpath: 'ngwr/theme', factory: 'withTheme', call: 'withTheme()', feature: true },
  'loading-bar-router': {
    subpath: 'ngwr/loading-bar/router',
    factory: 'provideWrLoadingBarRouter',
    call: 'provideWrLoadingBarRouter()',
  },
};

function provider(options: Schema): Rule {
  return async (tree: Tree, context: SchematicContext) => {
    const spec = PROVIDERS[options.name];
    if (!spec) throw new SchematicsException(`ngwr:provider: unknown provider "${options.name}".`);

    await spliceProvider(tree, context, options, spec);
    // Whether or not the call could be spliced: a printed snippet is pasted by
    // hand, and the stylesheet line is needed just the same once it is.
    if (spec.stylesheet) await addStylesheet(tree, context, options, spec.stylesheet, spec.factory);
    return tree;
  };
}

/** Puts the provider's call into the providers array, or prints the snippet when there is nowhere to put it. */
async function spliceProvider(
  tree: Tree,
  context: SchematicContext,
  options: Schema,
  spec: ProviderSpec
): Promise<void> {
  const filePath = await resolveTargetFile(tree, options);
  if (!filePath) {
    context.logger.info(printSnippet(spec));
    return;
  }

  const original = tree.readText(filePath);
  // Splice FIRST, and bail before touching the file if there is nowhere to
  // splice into. The imports used to go in ahead of this, so by the time the
  // splice found no array the buffer already differed from the original and
  // the `next === original` guard below could not catch it: the file was
  // overwritten with an unused import and reported as `✓ Added <call>`. On a
  // stock app that made `ng g ngwr:provider` print success and leave the
  // providers exactly as they were.
  const spliced = spec.feature ? ensureFeature(original, spec.call) : ensureProviderCall(original, spec.call);
  if (spliced === null) {
    context.logger.info(`ngwr:provider: no providers array in ${filePath}.`);
    context.logger.info(printSnippet(spec));
    return;
  }

  const missing = missingCompanions(original, spec);
  if (spliced.source === original && missing.length > 0) {
    context.logger.warn(
      `ngwr:provider: ${filePath} already has ${spec.factory}, and its arguments say what fits beside it, so ` +
        'nothing was written. A working setup also needs, in the same providers array:'
    );
    for (const line of companionLines(spec, missing)) context.logger.warn(`  ${line}`);
    if (spec.note) context.logger.info(spec.note);
    return;
  }

  let next = spliced.source;

  // `provideWr` first, so a fresh pair lands in the order a reader expects:
  // the call, then the feature it carries.
  if (spec.feature) next = ensureImport(next, PROVIDE_WR, 'ngwr');
  next = ensureImport(next, spec.factory, spec.subpath);
  // Drive the extra imports off `extras` rather than special-casing a provider
  // name here: the two used to drift apart, and the hard-coded branch was
  // emitting icon names that `ngwr/icon` has never exported.
  for (const [symbols, subpath] of spec.extras ?? []) {
    next = ensureImport(next, symbols, subpath);
  }
  for (const companion of missing) {
    next = ensureProviderCall(next, companion.call)?.source ?? next;
    for (const [symbols, subpath] of [[companion.factory, spec.subpath], ...(companion.extras ?? [])]) {
      next = ensureImport(next, symbols, subpath);
    }
  }

  if (next === original) {
    context.logger.info(`ngwr:provider: ${filePath} already has ${spec.factory} — no changes.`);
    return;
  }

  tree.overwrite(filePath, next);
  const where = spliced.into ? `${spliced.into} in ${filePath}` : filePath;
  context.logger.info(`✓ Added ${spliced.added} to ${where}.`);
  for (const companion of missing) context.logger.info(`✓ Added ${companion.call} to ${filePath}.`);
  if (missing.length > 0 && spec.note) context.logger.info(spec.note);
}

/**
 * The companions the providers array of `source` neither calls nor covers. A constant of the same file the
 * array names counts as part of it: an empty static loader after a custom one would replace it.
 */
function missingCompanions(source: string, spec: ProviderSpec): readonly Companion[] {
  const file = parse(source);
  const array = findProvidersArray(file);
  if (!array || !spec.companions) return [];

  const reached = registered(file, array);
  return spec.companions.filter(
    companion =>
      !reached.some(node => !!findCall(file, node, factoryOf(companion.call)) || !!companion.covered?.(file, node))
  );
}

/** `array`, and the initializers of the constants of `file` it names, followed through the constants they name. */
function registered(file: ts.SourceFile, array: ts.ArrayLiteralExpression): readonly ts.Node[] {
  const declarations = new Map<string, ts.Expression>();
  const collect = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      declarations.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, collect);
  };
  collect(file);

  const reached: ts.Node[] = [];
  const follow = (node: ts.Node): void => {
    reached.push(node);
    const visit = (child: ts.Node): void => {
      const initializer = ts.isIdentifier(child) ? declarations.get(child.text) : undefined;
      if (initializer && !reached.includes(initializer)) follow(initializer);
      ts.forEachChild(child, visit);
    };
    visit(node);
  };
  follow(array);
  return reached;
}

/** The calls to paste, then the imports they need, one line per module. */
function companionLines(spec: ProviderSpec, companions: readonly Companion[]): string[] {
  const bySubpath = new Map<string, string[]>();
  for (const { factory, extras } of companions) {
    for (const [symbols, subpath] of [[factory, spec.subpath], ...(extras ?? [])]) {
      bySubpath.set(subpath, [...(bySubpath.get(subpath) ?? []), symbols]);
    }
  }

  return [
    ...companions.map(companion => `${companion.call},`),
    ...[...bySubpath].map(([subpath, symbols]) => `import { ${symbols.join(', ')} } from '${subpath}';`),
  ];
}

/**
 * `@use 'ngwr/<stylesheet>';` in the project's first global stylesheet, after
 * the theme — which goes in first when the sheet has none, since v15 requires
 * the theme to be the first load. Idempotent: a sheet that already loads the
 * entry point, configured or not, is left as it was.
 */
async function addStylesheet(
  tree: Tree,
  context: SchematicContext,
  options: Schema,
  subpath: string,
  factory: string
): Promise<void> {
  const line = `@use 'ngwr/${subpath}';`;

  const path = await globalStylesheet(tree, options.project);
  if (!path) {
    context.logger.warn(
      `ngwr:provider: no global stylesheet wired in angular.json. Add \`${line}\` after \`@use 'ngwr/theme';\` ` +
        `yourself. Without it ${factory}() does nothing.`
    );
    return;
  }

  if (!isSass(path)) {
    context.logger.warn(`ngwr:provider: ${path} is not Sass. ${NOT_SASS_ADVICE} ${factory}() also needs \`${line}\`.`);
    return;
  }

  const edit = addStyleUse(tree.readText(path), subpath, path.endsWith('.sass'));
  if (edit.added.length === 0) {
    context.logger.info(`ngwr:provider: ${path} already imports ngwr/${subpath} — no changes.`);
    return;
  }

  tree.overwrite(path, edit.source);
  for (const added of edit.added) context.logger.info(`✓ Added \`${added}\` to ${path}.`);
}

/** A splice, and what it added where — for the log line. */
interface Splice {
  readonly source: string;
  readonly added: string;
  /** The call it went inside, when that is not the providers array itself. */
  readonly into?: string;
}

/**
 * The file that actually holds `providers: [ … ]`.
 *
 * Resolving the build target's entry file and stopping there is only right for
 * the pre-v17 shape, where `bootstrapApplication` and its providers sit in
 * `main.ts` together. `ng new` has since split them: `main.ts` is two lines
 * ending in `bootstrapApplication(App, appConfig)` and the array lives in
 * `app/app.config.ts` — the layout `projects/showcase/main.ts` uses as well. So
 * follow the entry file's own RELATIVE imports one level and prefer whichever of
 * them owns the array; one level is what `ng new` generates, and a path alias
 * (`#root`, `@app/…`) is deliberately not followed, since resolving one needs
 * the tsconfig. When nothing found this way has an array, the entry file is
 * handed back and the caller prints a snippet rather than editing it.
 */
async function resolveTargetFile(tree: Tree, options: Schema): Promise<string | null> {
  const entry = await resolveEntryFile(tree, options);
  if (!entry) return null;
  if (findProvidersArray(parse(tree.readText(entry)))) return entry;

  return followConfigImport(tree, entry) ?? entry;
}

/** The first module `entry` imports relatively that declares a providers array. */
function followConfigImport(tree: Tree, entry: string): string | null {
  const dir = entry.slice(0, entry.lastIndexOf('/') + 1);

  for (const [, specifier] of tree.readText(entry).matchAll(/from\s*['"](\.[^'"]*)['"]/g)) {
    // TypeScript module specifiers carry no extension; `.ts` is the only one
    // `ng new` produces for this file, and a wrong guess just misses.
    const candidate = normalisePath(`${dir}${specifier}.ts`);
    if (tree.exists(candidate) && findProvidersArray(parse(tree.readText(candidate)))) return candidate;
  }

  return null;
}

/** Collapse `.` / `..` in a joined workspace path — `Tree` resolves neither. */
function normalisePath(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }

  return `${path.startsWith('/') ? '/' : ''}${out.join('/')}`;
}

async function resolveEntryFile(tree: Tree, options: Schema): Promise<string | null> {
  if (options.path && tree.exists(options.path)) return options.path;

  const workspace = await getWorkspace(tree);
  // Both bags are `Record<string, JsonValue>`. Named through a shape rather than
  // read with `foo['bar']`, because this file compiles under two configs: its own
  // CommonJS tsconfig, and — since the spec beside it imports it — the root one,
  // which sets `noPropertyAccessFromIndexSignature`.
  const extensions = workspace.extensions as { readonly defaultProject?: string };
  const projectName = options.project ?? extensions.defaultProject;
  const project = (projectName && workspace.projects.get(projectName)) ?? workspace.projects.values().next().value;
  if (!project) return null;

  const build = project.targets.get('build')?.options as
    { readonly main?: string; readonly browser?: string } | undefined;
  const candidate = build?.main ?? build?.browser ?? `${project.sourceRoot ?? 'src'}/main.ts`;
  return tree.exists(candidate) ? candidate : null;
}

function ensureImport(source: string, symbol: string, subpath: string): string {
  if (new RegExp(`\\bimport\\s*\\{[^}]*\\b${symbol}\\b[^}]*\\}\\s*from`).test(source)) return source;

  const sameRe = new RegExp(`(import\\s*\\{)([^}]*)(\\}\\s*from\\s*['"]${escapeRegExp(subpath)}['"])`, 'm');
  const sameMatch = sameRe.exec(source);
  if (sameMatch) {
    const head = sameMatch[1];
    const body = sameMatch[2].trim().replace(/,\s*$/, '');
    const tail = sameMatch[3];
    const merged = body ? `${head} ${body}, ${symbol} ${tail}` : `${head} ${symbol} ${tail}`;
    return source.replace(sameMatch[0], merged);
  }

  const blockRe = /(^|\n)(import\s[^;]+;\s*\n)+/m;
  const block = blockRe.exec(source);
  const newLine = `import { ${symbol} } from '${subpath}';\n`;
  if (block) {
    const end = (block.index ?? 0) + block[0].length;
    return `${source.slice(0, end)}${newLine}${source.slice(end)}`;
  }
  return `${newLine}${source}`;
}

/** The source with `call` spliced into the providers array, or `null` when there is no array. */
function ensureProviderCall(source: string, call: string): Splice | null {
  const file = parse(source);
  const array = findProvidersArray(file);
  // `null`, not the untouched source: "nothing to do" and "already done" are
  // different answers, and returning the same value for both is what let the
  // caller report a successful edit it had not made.
  if (!array) return null;

  if (findCall(file, array, factoryOf(call))) return { source, added: call };

  return { source: appendItem(source, array, array.elements, call), added: call };
}

/**
 * The source with `feature` inside the array's `provideWr(...)`, or a new
 * `provideWr(feature)` at the end of the array when it has none; `null` when
 * there is no array.
 */
function ensureFeature(source: string, feature: string): Splice | null {
  const file = parse(source);
  const array = findProvidersArray(file);
  if (!array) return null;

  const wr = findCall(file, array, PROVIDE_WR);
  if (!wr) {
    const call = `${PROVIDE_WR}(${feature})`;
    return { source: appendItem(source, array, array.elements, call), added: call };
  }

  const inside = { added: feature, into: `${PROVIDE_WR}()` };
  // An unclosed call is not one to edit; the caller prints the snippet.
  if (source[wr.end - 1] !== ')') return null;
  if (findCall(file, wr, factoryOf(feature))) return { source, ...inside };

  return { source: appendItem(source, wr, wr.arguments, feature), ...inside };
}

/** `source` with the text between `start` and `end` replaced by `text`. */
function replaceRange(source: string, start: number, end: number, text: string): string {
  return `${source.slice(0, start)}${text}${source.slice(end)}`;
}

/** The function a call snippet such as `withToast({})` calls. */
function factoryOf(call: string): string {
  return call.slice(0, call.indexOf('('));
}

/** `source` parsed, so a comment, a string or a regular expression is never taken for code. */
function parse(source: string): ts.SourceFile {
  return ts.createSourceFile('app.ts', source, ts.ScriptTarget.Latest, true);
}

/**
 * The first `providers: [ … ]` in `file`, the outer one when another sits inside it; none when its `]` is
 * missing, since an unclosed array is not one to edit.
 */
function findProvidersArray(file: ts.SourceFile): ts.ArrayLiteralExpression | undefined {
  let found: ts.ArrayLiteralExpression | undefined;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (
      ts.isPropertyAssignment(node) &&
      propertyKey(node.name) === 'providers' &&
      ts.isArrayLiteralExpression(node.initializer)
    ) {
      found = node.initializer;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found && file.text[found.end - 1] === ']' ? found : undefined;
}

/** `name`, and every local name `file` imports it under. */
function localNames(file: ts.SourceFile, name: string): ReadonlySet<string> {
  const names = new Set([name]);
  for (const statement of file.statements) {
    const bindings = ts.isImportDeclaration(statement) ? statement.importClause?.namedBindings : undefined;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      if ((element.propertyName ?? element.name).text === name) names.add(element.name.text);
    }
  }
  return names;
}

/** The first call to `factory` within `node`: by its own name, by an alias it is imported under, or through a namespace. */
function findCall(file: ts.SourceFile, node: ts.Node | undefined, factory: string): ts.CallExpression | undefined {
  const names = localNames(file, factory);
  const visit = (child: ts.Node): ts.CallExpression | undefined => {
    if (ts.isCallExpression(child)) {
      const callee = child.expression;
      if (
        ts.isIdentifier(callee)
          ? names.has(callee.text)
          : ts.isPropertyAccessExpression(callee) && callee.name.text === factory
      ) {
        return child;
      }
    }
    return ts.forEachChild(child, visit);
  };
  return node && visit(node);
}

/** Whether `node` names `name` anywhere, by its own name or by an alias it is imported under. */
function mentions(file: ts.SourceFile, node: ts.Node, name: string): boolean {
  const names = localNames(file, name);
  const visit = (child: ts.Node): true | undefined =>
    ts.isIdentifier(child) && names.has(child.text) ? true : ts.forEachChild(child, visit);
  return !!visit(node);
}

/** Whether the options object `call` takes first sets `key`. */
function hasOption(call: ts.CallExpression | undefined, key: string): boolean {
  const options = call?.arguments[0] && unwrap(call.arguments[0]);
  return (
    !!options &&
    ts.isObjectLiteralExpression(options) &&
    options.properties.some(member => propertyKey(member.name) === key)
  );
}

/**
 * `source` with `item` as the last of `list`, the elements of `owner` (an array, or a call's arguments), in
 * the layout the list already has: one element per line gets a line of its own at the same indent, keeping
 * a trailing comma; anything else stays inline. A comment in the list stays where it is.
 */
function appendItem(source: string, owner: ts.Node, list: ts.NodeArray<ts.Node>, item: string): string {
  const close = owner.end - 1;
  const inside = source.slice(list.pos, close);
  const last = list[list.length - 1];
  // Before any comment, which is all such a list holds: after one, a line comment would swallow the item.
  if (!last) return replaceRange(source, list.pos, close, inside.trim() ? `${item} ${inside.trimStart()}` : item);

  // Past the last element and its trailing comma, if it has one.
  const after = list.end;
  const comma = list.hasTrailingComma;
  const end = list.pos + inside.trimEnd().length;
  if (!/^[^\S\n]*\n/.test(inside)) {
    // Blank space up to the bracket goes; a comment stays after the item.
    return replaceRange(source, after, end === after ? close : after, `${comma ? ' ' : ', '}${item}`);
  }

  const line = source.slice(source.lastIndexOf('\n', last.getStart()) + 1);
  const indent = /^[^\S\n]*/.exec(line)?.[0] ?? '';
  const next = replaceRange(source, end, end, `\n${indent}${item}${comma ? ',' : ''}`);
  return comma ? next : replaceRange(next, after, after, ',');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function printSnippet(spec: ProviderSpec): string {
  // This runs when no bootstrap file could be resolved, so the snippet is all the
  // user gets — it has to include `extras`, or the printed code references symbols
  // it never imports. That was exactly the gap `extras` was declared to close.
  // Grouped by module, so an extra from the factory's own entry point
  // (`wrLucideIcons` beside `provideWrIcons`) joins its line rather than
  // printing a second import of `ngwr/icon` — the shape `ensureImport` writes.
  const bySubpath = new Map<string, string[]>();
  if (spec.feature) bySubpath.set('ngwr', [PROVIDE_WR]);
  bySubpath.set(spec.subpath, [spec.factory, ...(spec.companions ?? []).map(companion => companion.factory)]);
  const extras = [...(spec.extras ?? []), ...(spec.companions ?? []).flatMap(companion => companion.extras ?? [])];
  for (const [symbols, subpath] of extras) {
    bySubpath.set(subpath, [...(bySubpath.get(subpath) ?? []), symbols]);
  }
  const call = [spec.call, ...(spec.companions ?? []).map(companion => companion.call)].join(', ');
  const imports = [...bySubpath]
    .map(([subpath, symbols]) => `  import { ${symbols.join(', ')} } from '${subpath}';`)
    .join('\n');

  return `
ngwr:provider — copy this into your app config (src/app/app.config.ts in an \`ng new\` app):

${imports}

  export const appConfig: ApplicationConfig = {
    providers: [/* …, */ ${spec.feature ? `${PROVIDE_WR}(${spec.call})` : call}],
  };
${spec.note ? `\n  ${spec.note}\n` : ''}${spec.feature ? `\n  Already calling ${PROVIDE_WR}()? Add ${spec.call} inside it instead.\n` : ''}`;
}

export default provider;
