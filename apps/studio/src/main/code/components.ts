import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import type { ComponentEntry, ComponentFolder, ComponentListResult } from '@studio/events';
import { resolveInWorktree } from './scope.js';

const MANIFEST = 'components.json';
const TSCONFIGS = ['tsconfig.json', 'jsconfig.json'];
const DEFAULT_UI_ALIAS = '@/components/ui';
const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_SOURCE_BYTES = 256 * 1024;
const MAX_COMPONENTS = 500;
const MAX_SEARCH_DEPTH = 3;
const MAX_SEARCHED_FOLDERS = 400;
const NOT_SEARCHED = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', 'vendor', 'target']);
const SOURCE = /\.(tsx|jsx)$/;
const NOT_A_COMPONENT = /\.(test|spec|stories)\.[jt]sx$/;
const PASCAL = /^[A-Z][A-Za-z0-9_]*$/;

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readSmall(path: string, limit: number): string | undefined {
  try {
    if (statSync(path).size > limit) return undefined;
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

/** tsconfig is JSON with comments and trailing commas. */
export function parseJsonc(text: string): unknown {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (char === '"') {
      const start = i;
      for (i++; i < text.length && text[i] !== '"'; i++) if (text[i] === '\\') i++;
      out += text.slice(start, i + 1);
    } else if (char === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (char === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2);
      if (i === -1) break;
      i++;
    } else {
      out += char;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

function uiAlias(manifest: unknown): string {
  if (typeof manifest !== 'object' || manifest === null) return DEFAULT_UI_ALIAS;
  const aliases = (manifest as { aliases?: unknown }).aliases;
  if (typeof aliases !== 'object' || aliases === null) return DEFAULT_UI_ALIAS;
  const { ui, components } = aliases as { ui?: unknown; components?: unknown };
  if (typeof ui === 'string' && ui !== '') return ui;
  if (typeof components === 'string' && components !== '') return `${components}/ui`;
  return DEFAULT_UI_ALIAS;
}

/** Without tsconfig `paths` to go by: `@/*` is `src/` in a Vite app and the package's top in a Next.js one. */
export function uiDirCandidates(alias: string): string[] {
  const trimmed = alias.replace(/\/+$/, '');
  const aliased = /^[@~#][^/]*\//.exec(trimmed);
  const rest = aliased === null ? trimmed.replace(/^\.\//, '') : trimmed.slice(aliased[0].length);
  if (rest === '' || rest.split('/').includes('..')) return [];
  return aliased === null ? [rest] : [posix.join('src', rest), rest];
}

interface PathsConfig {
  base: string;
  paths: Record<string, unknown>;
}

function pathsConfig(root: string, pkg: string): PathsConfig | undefined {
  for (const name of TSCONFIGS) {
    const verdict = resolveInWorktree(root, posix.join(pkg, name));
    if (!verdict.ok) continue;
    const text = readSmall(verdict.path, MAX_MANIFEST_BYTES);
    if (text === undefined) continue;
    try {
      const options = (parseJsonc(text) as { compilerOptions?: { baseUrl?: unknown; paths?: unknown } }).compilerOptions;
      if (typeof options?.paths !== 'object' || options.paths === null) return undefined;
      const baseUrl = typeof options.baseUrl === 'string' ? options.baseUrl : '.';
      return { base: posix.join(pkg, baseUrl), paths: options.paths as Record<string, unknown> };
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** Project-relative folders an alias may name, most likely first, as the package's tsconfig `paths` map it. */
export function aliasCandidates(alias: string, pkg: string, config: PathsConfig | undefined): string[] {
  const trimmed = alias.replace(/\/+$/, '');
  const found: string[] = [];
  for (const [pattern, targets] of Object.entries(config?.paths ?? {})) {
    if (!Array.isArray(targets)) continue;
    const wild = pattern.endsWith('/*') ? pattern.slice(0, -1) : undefined;
    if (wild === undefined ? trimmed !== pattern : !trimmed.startsWith(wild)) continue;
    const rest = wild === undefined ? '' : trimmed.slice(wild.length);
    for (const target of targets) {
      if (typeof target === 'string') found.push(posix.join(config!.base, target.replace('*', rest)));
    }
  }
  const fallback = uiDirCandidates(alias).map((dir) => posix.join(pkg, dir));
  return [...found, ...fallback].filter((dir, index, all) => dir !== '..' && !dir.startsWith('../') && all.indexOf(dir) === index);
}

export function exportedComponents(source: string): string[] {
  const names = new Set<string>();
  for (const match of source.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) {
    names.add(match[1]!);
  }
  for (const match of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of match[1]!.split(',')) {
      const spec = part.trim();
      if (spec === '' || spec.startsWith('type ')) continue;
      const exported = spec.split(/\s+as\s+/).pop()!.trim();
      names.add(exported);
    }
  }
  return [...names].filter((name) => PASCAL.test(name));
}

/** Project-relative folders holding a `components.json`, `''` for the top, breadth first and bounded. */
export function manifestFolders(root: string): string[] {
  const found: string[] = [];
  let level = [''];
  let searched = 0;
  for (let depth = 0; depth <= MAX_SEARCH_DEPTH && level.length > 0; depth++) {
    const next: string[] = [];
    for (const dir of level) {
      if (++searched > MAX_SEARCHED_FOLDERS) return found;
      let entries;
      try {
        entries = readdirSync(join(root, dir), { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (entry.isFile() && entry.name === MANIFEST) found.push(dir);
        else if (entry.isDirectory() && !entry.name.startsWith('.') && !NOT_SEARCHED.has(entry.name)) next.push(posix.join(dir, entry.name));
      }
    }
    level = next.sort();
  }
  return found;
}

interface Located {
  dir: string;
  path?: string;
}

function locateFolder(root: string, pkg: string): Located | 'unreadable' {
  const manifestPath = resolveInWorktree(root, posix.join(pkg, MANIFEST));
  if (!manifestPath.ok) return 'unreadable';
  const text = readSmall(manifestPath.path, MAX_MANIFEST_BYTES);
  if (text === undefined) return 'unreadable';
  let manifest: unknown;
  try {
    manifest = JSON.parse(text);
  } catch {
    return 'unreadable';
  }
  const candidates = aliasCandidates(uiAlias(manifest), pkg, pathsConfig(root, pkg));
  for (const dir of candidates) {
    const verdict = resolveInWorktree(root, dir);
    if (verdict.ok && isDirectory(verdict.path)) return { dir, path: verdict.path };
  }
  const planned = candidates.find((dir) => {
    const parent = resolveInWorktree(root, posix.dirname(dir));
    return parent.ok && isDirectory(parent.path);
  });
  return { dir: planned ?? candidates[0] ?? posix.join(pkg, 'components/ui') };
}

function locateLibrary(root: string): Located[] | 'none' | 'unreadable' {
  const packages = manifestFolders(root);
  if (packages.length === 0) return 'none';
  const located = packages.map((pkg) => locateFolder(root, pkg)).filter((entry): entry is Located => entry !== 'unreadable');
  if (located.length === 0) return 'unreadable';
  return located.filter((entry, index) => located.findIndex((other) => other.dir === entry.dir) === index).sort((a, b) => a.dir.localeCompare(b.dir));
}

function nearestFolder(root: string, dir: string): string | undefined {
  for (let at = dir; at !== '.' && at !== ''; at = posix.dirname(at)) {
    const verdict = resolveInWorktree(root, at);
    if (verdict.ok && isDirectory(verdict.path)) return verdict.path;
  }
  return undefined;
}

/** Each library's folder, or the nearest folder above it that exists, so the first component's arrival is seen too. */
export function componentWatchTargets(root: string): string[] {
  const located = locateLibrary(root);
  if (!Array.isArray(located)) return [];
  const targets = located.map((entry) => entry.path ?? nearestFolder(root, posix.dirname(entry.dir)));
  return [...new Set(targets.filter((path): path is string => path !== undefined))];
}

function readFolder(root: string, { dir, path }: Located): ComponentFolder {
  if (path === undefined) return { dir, components: [] };
  let names: string[];
  try {
    names = readdirSync(path).filter((name) => SOURCE.test(name) && !NOT_A_COMPONENT.test(name)).sort();
  } catch {
    return { dir, components: [] };
  }
  const components: ComponentEntry[] = [];
  for (const file of names.slice(0, MAX_COMPONENTS)) {
    const filePath = posix.join(dir, file);
    const verdict = resolveInWorktree(root, filePath);
    if (!verdict.ok) continue;
    const source = readSmall(verdict.path, MAX_SOURCE_BYTES);
    if (source === undefined) continue;
    components.push({ name: file.replace(SOURCE, ''), path: filePath, exports: exportedComponents(source) });
  }
  return { dir, components };
}

export function listComponents(root: string): ComponentListResult {
  const located = locateLibrary(root);
  if (located === 'none') return { ok: true, library: { kind: 'none' } };
  if (located === 'unreadable') return { ok: false, code: 'unreadable' };
  return { ok: true, library: { kind: 'shadcn', folders: located.map((entry) => readFolder(root, entry)) } };
}
