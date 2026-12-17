import { afterEach, describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { reactFiles } from '../starter/adapters/react.js';
import { writeScaffold } from '../starter/scaffold.js';
import { componentLibraryOf, exportedComponents, listComponents, uiDirCandidates } from './components.js';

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

describe('where a components.json alias points', () => {
  it('tries src/ before the root for an aliased folder, as Vite and Next.js lay them out', () => {
    expect(uiDirCandidates('@/components/ui')).toEqual(['src/components/ui', 'components/ui']);
    expect(uiDirCandidates('~/components/ui/')).toEqual(['src/components/ui', 'components/ui']);
  });

  it('takes a plain relative folder as written, and refuses one that climbs out', () => {
    expect(uiDirCandidates('./src/ui')).toEqual(['src/ui']);
    expect(uiDirCandidates('@/../outside')).toEqual([]);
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

  it('lists the ui folder of a Vite layout by file name, skipping tests, stories and previews', () => {
    const root = project({
      'components.json': manifest(),
      'src/components/ui/card.tsx': 'export { Card, CardTitle };',
      'src/components/ui/button.tsx': 'export function Button() {}',
      'src/components/ui/button.test.tsx': 'export function ButtonTest() {}',
      'src/components/ui/button.stories.tsx': 'export const Primary = {};',
      'src/components/ui/button.preview.tsx': 'export default function ButtonPreview() {}',
      'src/components/ui/index.ts': 'export * from "./button";',
    });
    expect(listComponents(root)).toEqual({
      ok: true,
      library: {
        kind: 'shadcn',
        dir: 'src/components/ui',
        preview: false,
        components: [
          { name: 'button', path: 'src/components/ui/button.tsx', exports: ['Button'] },
          { name: 'card', path: 'src/components/ui/card.tsx', exports: ['Card', 'CardTitle'] },
        ],
      },
    });
  });

  it('finds a Next.js layout at the root, and reads the components alias when ui is absent', () => {
    const root = project({
      'components.json': manifest({ components: '@/components' }),
      'components/ui/input.tsx': 'export { Input };',
    });
    const result = listComponents(root);
    expect(result.ok && result.library.kind === 'shadcn' ? result.library.dir : undefined).toBe('components/ui');
  });

  it('names the folder it expects when the library has no components yet', () => {
    const root = project({ 'components.json': manifest(), 'src/main.tsx': '' });
    expect(listComponents(root)).toEqual({ ok: true, library: { kind: 'shadcn', dir: 'src/components/ui', preview: false, components: [] } });
    expect(componentLibraryOf(root)).toEqual({ dir: 'src/components/ui', preview: false });
  });

  it('refuses a components.json it cannot parse', () => {
    expect(listComponents(project({ 'components.json': '{ nope' }))).toEqual({ ok: false, code: 'unreadable' });
  });

  it('never reads a component through a link that leaves the project', () => {
    const outside = project({ 'secret.tsx': 'export function Secret() {}' });
    const root = project({ 'components.json': manifest(), 'src/components/ui/button.tsx': 'export function Button() {}' });
    symlinkSync(join(outside, 'secret.tsx'), join(root, 'src/components/ui/secret.tsx'));
    const result = listComponents(root);
    expect(result.ok && result.library.kind === 'shadcn' ? result.library.components.map((c) => c.name) : []).toEqual(['button']);
  });

  it('finds a Next.js preview route', () => {
    const root = project({ 'components.json': manifest({ components: '@/components' }), 'components/ui/input.tsx': '', 'app/preview/[name]/page.tsx': '' });
    expect(componentLibraryOf(root)).toEqual({ dir: 'components/ui', preview: true });
  });

  it('lists the React starter\'s own Button, with its preview route', () => {
    const root = project({});
    writeScaffold(root, reactFiles());
    expect(listComponents(root)).toEqual({
      ok: true,
      library: {
        kind: 'shadcn',
        dir: 'src/components/ui',
        preview: true,
        components: [{ name: 'button', path: 'src/components/ui/button.tsx', exports: ['Button'] }],
      },
    });
  });
});
