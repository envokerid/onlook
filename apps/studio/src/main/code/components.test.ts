import { afterEach, describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { aliasCandidates, componentWatchTargets, exportedComponents, listComponents, manifestFolders, parseJsonc, uiDirCandidates } from './components.js';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function project(files: Record<string, string>): string {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'component-library-')));
  made.push(root);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

const manifest = (aliases: Record<string, string> = { ui: '@/components/ui' }): string => JSON.stringify({ style: 'new-york', aliases });

const foldersOf = (root: string): unknown => {
  const result = listComponents(root);
  return result.ok && result.library.kind === 'shadcn' ? result.library.folders.map((folder) => [folder.dir, folder.components.map((c) => c.name)]) : result;
};

describe('where a components.json alias points', () => {
  it('tries src/ before the root for an aliased folder, as Vite and Next.js lay them out', () => {
    expect(uiDirCandidates('@/components/ui')).toEqual(['src/components/ui', 'components/ui']);
    expect(uiDirCandidates('~/components/ui/')).toEqual(['src/components/ui', 'components/ui']);
  });

  it('takes a plain relative folder as written, and refuses one that climbs out', () => {
    expect(uiDirCandidates('./src/ui')).toEqual(['src/ui']);
    expect(uiDirCandidates('@/../outside')).toEqual([]);
  });

  it('follows the package\'s tsconfig paths first, from inside a monorepo package', () => {
    const config = { base: 'packages/ui', paths: { '@workspace/ui/*': ['./src/*'], '@/*': ['./src/*'] } };
    expect(aliasCandidates('@workspace/ui/components', 'packages/ui', config)[0]).toBe('packages/ui/src/components');
    expect(aliasCandidates('@/components/ui', 'apps/web', { base: 'apps/web', paths: { '@/*': ['./*'] } })[0]).toBe('apps/web/components/ui');
    expect(aliasCandidates('@/components/ui', 'apps/web', undefined)).toEqual(['apps/web/src/components/ui', 'apps/web/components/ui']);
  });

  it('reads a tsconfig with comments and trailing commas, leaving slashes inside strings alone', () => {
    expect(parseJsonc('{\n  // paths\n  "a": "http://x/*", /* b */ "c": [1, 2,],\n}')).toEqual({ a: 'http://x/*', c: [1, 2] });
  });
});

describe('what a component file exports', () => {
  it('collects PascalCase declarations and export lists, renamed ones by their exported name', () => {
    const source = [
      'function Button() {}',
      'const buttonVariants = cva("");',
      'export { Button, buttonVariants, Inner as Card, type ButtonProps };',
      'export function Badge() {}',
      'export const useThing = () => null;',
    ].join('\n');
    expect(exportedComponents(source)).toEqual(['Badge', 'Button', 'Card']);
  });
});

describe('listing a project\'s component library', () => {
  it('answers none for a project without components.json', () => {
    expect(listComponents(project({ 'index.html': '<p></p>' }))).toEqual({ ok: true, library: { kind: 'none' } });
  });

  it('lists the ui folder of a Vite layout by file name, skipping tests and stories', () => {
    const root = project({
      'components.json': manifest(),
      'src/components/ui/card.tsx': 'export { Card, CardTitle };',
      'src/components/ui/button.tsx': 'export function Button() {}',
      'src/components/ui/button.test.tsx': 'export function ButtonTest() {}',
      'src/components/ui/button.stories.tsx': 'export const Primary = {};',
      'src/components/ui/index.ts': 'export * from "./button";',
    });
    expect(listComponents(root)).toEqual({
      ok: true,
      library: {
        kind: 'shadcn',
        folders: [{
          dir: 'src/components/ui',
          components: [
            { name: 'button', path: 'src/components/ui/button.tsx', exports: ['Button'] },
            { name: 'card', path: 'src/components/ui/card.tsx', exports: ['Card', 'CardTitle'] },
          ],
        }],
      },
    });
  });

  it('finds a Next.js layout at the root, and reads the components alias when ui is absent', () => {
    const root = project({
      'components.json': manifest({ components: '@/components' }),
      'components/ui/input.tsx': 'export { Input };',
    });
    expect(foldersOf(root)).toEqual([['components/ui', ['input']]]);
  });

  it('names the folder it expects when the library has no components yet', () => {
    const root = project({ 'components.json': manifest(), 'src/main.tsx': '' });
    expect(foldersOf(root)).toEqual([['src/components/ui', []]]);
  });

  it('refuses a components.json it cannot parse', () => {
    expect(listComponents(project({ 'components.json': '{ nope' }))).toEqual({ ok: false, code: 'unreadable' });
  });

  it('never reads a component through a link that leaves the project', () => {
    const outside = project({ 'secret.tsx': 'export function Secret() {}' });
    const root = project({ 'components.json': manifest(), 'src/components/ui/button.tsx': 'export function Button() {}' });
    symlinkSync(join(outside, 'secret.tsx'), join(root, 'src/components/ui/secret.tsx'));
    expect(foldersOf(root)).toEqual([['src/components/ui', ['button']]]);
  });

  it('watches the library folder, or the nearest folder above it until the library exists', () => {
    const waiting = project({ 'components.json': manifest(), 'src/main.tsx': '' });
    expect(componentWatchTargets(waiting)).toEqual([join(waiting, 'src')]);
    const ready = project({ 'components.json': manifest(), 'src/components/ui/button.tsx': '' });
    expect(componentWatchTargets(ready)).toEqual([join(ready, 'src/components/ui')]);
    expect(componentWatchTargets(project({ 'src/main.tsx': '' }))).toEqual([]);
  });
});

describe('a monorepo', () => {
  const tsconfig = (paths: Record<string, string[]>): string => `{\n  // shadcn reads these\n  "compilerOptions": { "paths": ${JSON.stringify(paths)}, },\n}`;

  it('finds a components.json inside an app, resolving its alias through that app\'s tsconfig', () => {
    const root = project({
      'package.json': '{}',
      'apps/web/components.json': manifest(),
      'apps/web/tsconfig.json': tsconfig({ '@/*': ['./src/*'] }),
      'apps/web/src/components/ui/button.tsx': 'export function Button() {}',
    });
    expect(foldersOf(root)).toEqual([['apps/web/src/components/ui', ['button']]]);
    expect(componentWatchTargets(root)).toEqual([join(root, 'apps/web/src/components/ui')]);
  });

  it('lists the shared ui package and an app pointing into it once, and an app with its own library beside it', () => {
    const root = project({
      'packages/ui/components.json': manifest({ ui: '@workspace/ui/components' }),
      'packages/ui/tsconfig.json': tsconfig({ '@workspace/ui/*': ['./src/*'] }),
      'packages/ui/src/components/button.tsx': 'export function Button() {}',
      'apps/web/components.json': manifest({ ui: '@workspace/ui/components' }),
      'apps/web/tsconfig.json': tsconfig({ '@workspace/ui/*': ['../../packages/ui/src/*'] }),
      'apps/docs/components.json': manifest(),
      'apps/docs/components/ui/callout.tsx': 'export function Callout() {}',
    });
    expect(foldersOf(root)).toEqual([
      ['apps/docs/components/ui', ['callout']],
      ['packages/ui/src/components', ['button']],
    ]);
  });

  it('never searches node_modules, build output or hidden folders', () => {
    const root = project({
      'node_modules/kit/components.json': manifest(),
      '.next/components.json': manifest(),
      'dist/components.json': manifest(),
      'apps/web/components.json': manifest(),
    });
    expect(manifestFolders(root)).toEqual(['apps/web']);
  });

  it('lists the libraries it can read when one components.json is malformed', () => {
    const root = project({
      'apps/broken/components.json': '{ nope',
      'apps/web/components.json': manifest(),
      'apps/web/src/components/ui/button.tsx': 'export function Button() {}',
    });
    expect(foldersOf(root)).toEqual([['apps/web/src/components/ui', ['button']]]);
  });
});
