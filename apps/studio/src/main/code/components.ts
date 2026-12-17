import { readdirSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import type { ComponentEntry, ComponentListResult } from '@studio/events';
import { resolveInWorktree } from './scope.js';

const MANIFEST = 'components.json';
const DEFAULT_UI_ALIAS = '@/components/ui';
const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_SOURCE_BYTES = 256 * 1024;
const MAX_COMPONENTS = 500;
const SOURCE = /\.(tsx|jsx)$/;
const NOT_A_COMPONENT = /\.(test|spec|stories|preview)\.[jt]sx$/;
const PASCAL = /^[A-Z][A-Za-z0-9_]*$/;
const PREVIEW_ROUTES = [
  'src/routes/preview.$name.tsx',
  'src/routes/preview/$name.tsx',
  'app/preview/[name]/page.tsx',
  'src/app/preview/[name]/page.tsx',
];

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

function uiAlias(manifest: unknown): string {
  if (typeof manifest !== 'object' || manifest === null) return DEFAULT_UI_ALIAS;
  const aliases = (manifest as { aliases?: unknown }).aliases;
  if (typeof aliases !== 'object' || aliases === null) return DEFAULT_UI_ALIAS;
  const { ui, components } = aliases as { ui?: unknown; components?: unknown };
  if (typeof ui === 'string' && ui !== '') return ui;
  if (typeof components === 'string' && components !== '') return `${components}/ui`;
  return DEFAULT_UI_ALIAS;
}

/** shadcn resolves the alias through tsconfig `paths`, which map `@/*` onto `src/` in a Vite app and onto the root in a Next.js one. */
export function uiDirCandidates(alias: string): string[] {
  const trimmed = alias.replace(/\/+$/, '');
  const aliased = /^[@~#][^/]*\//.exec(trimmed);
  const rest = aliased === null ? trimmed.replace(/^\.\//, '') : trimmed.slice(aliased[0].length);
  if (rest === '' || rest.split('/').includes('..')) return [];
  return aliased === null ? [rest] : [posix.join('src', rest), rest];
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

function hasPreviewRoute(root: string): boolean {
  return PREVIEW_ROUTES.some((route) => {
    const verdict = resolveInWorktree(root, route);
    try {
      return verdict.ok && statSync(verdict.path).isFile();
    } catch {
      return false;
    }
  });
}

type Located =
  | { kind: 'none' }
  | { kind: 'unreadable' }
  | { kind: 'shadcn'; dir: string; path?: string };

function locateLibrary(root: string): Located {
  const manifestPath = resolveInWorktree(root, MANIFEST);
  if (!manifestPath.ok) return { kind: 'none' };
  const text = readSmall(manifestPath.path, MAX_MANIFEST_BYTES);
  if (text === undefined) return { kind: 'none' };
  let manifest: unknown;
  try {
    manifest = JSON.parse(text);
  } catch {
    return { kind: 'unreadable' };
  }
  const candidates = uiDirCandidates(uiAlias(manifest));
  for (const dir of candidates) {
    const verdict = resolveInWorktree(root, dir);
    if (verdict.ok && isDirectory(verdict.path)) return { kind: 'shadcn', dir, path: verdict.path };
  }
  const planned = candidates.find((dir) => {
    const parent = resolveInWorktree(root, posix.dirname(dir));
    return parent.ok && isDirectory(parent.path);
  });
  return { kind: 'shadcn', dir: planned ?? candidates[0] ?? 'components/ui' };
}

function nearestFolder(root: string, dir: string): string | undefined {
  for (let at = dir; at !== '.' && at !== ''; at = posix.dirname(at)) {
    const verdict = resolveInWorktree(root, at);
    if (verdict.ok && isDirectory(verdict.path)) return verdict.path;
  }
  return undefined;
}

/** The library's folder, or the nearest folder above it that exists, so the first component's arrival is seen too. */
export function componentWatchTarget(root: string): string | undefined {
  const located = locateLibrary(root);
  if (located.kind !== 'shadcn') return undefined;
  return located.path ?? nearestFolder(root, posix.dirname(located.dir));
}

export function listComponents(root: string): ComponentListResult {
  const located = locateLibrary(root);
  if (located.kind === 'none') return { ok: true, library: { kind: 'none' } };
  if (located.kind === 'unreadable') return { ok: false, code: 'unreadable' };
  const { dir, path: dirPath } = located;
  const preview = hasPreviewRoute(root);
  if (dirPath === undefined) return { ok: true, library: { kind: 'shadcn', dir, preview, components: [] } };
  let names: string[];
  try {
    names = readdirSync(dirPath).filter((name) => SOURCE.test(name) && !NOT_A_COMPONENT.test(name)).sort();
  } catch {
    return { ok: false, code: 'unreadable' };
  }

  const components: ComponentEntry[] = [];
  for (const file of names.slice(0, MAX_COMPONENTS)) {
    const path = posix.join(dir, file);
    const verdict = resolveInWorktree(root, path);
    if (!verdict.ok) continue;
    const source = readSmall(verdict.path, MAX_SOURCE_BYTES);
    if (source === undefined) continue;
    components.push({ name: file.replace(SOURCE, ''), path, exports: exportedComponents(source) });
  }
  return { ok: true, library: { kind: 'shadcn', dir, preview, components } };
}

/** The `ui` folder a Project's `components.json` points at, whether or not it exists yet. */
export function componentLibraryOf(root: string): { dir: string; preview: boolean } | undefined {
  const located = locateLibrary(root);
  return located.kind === 'shadcn' ? { dir: located.dir, preview: hasPreviewRoute(root) } : undefined;
}
