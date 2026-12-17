import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ComponentLibrary } from '@studio/events';
import { t } from '@studio/i18n';
import { ComponentLibraryPanel } from './ComponentLibraryPanel.js';

const escaped = (text: string): string => text.replaceAll("'", '&#x27;');

const render = (library: ComponentLibrary | null, error = false, onOpen?: (name: string) => void): string =>
  renderToStaticMarkup(<ComponentLibraryPanel library={library} error={error} onRetry={() => undefined} onOpen={onOpen} />);

const library = (preview: boolean): ComponentLibrary => ({
  kind: 'shadcn',
  dir: 'src/components/ui',
  preview,
  components: [
    { name: 'button', path: 'src/components/ui/button.tsx', exports: ['Button'] },
    { name: 'card', path: 'src/components/ui/card.tsx', exports: ['Card', 'CardHeader'] },
  ],
});

describe('the Components panel', () => {
  it('lists each component by its file name with what it exports, under the folder it came from', () => {
    const html = render(library(true));
    expect(html).toContain('src/components/ui');
    expect(html.match(/data-testid="component-library-row"/g)).toHaveLength(2);
    expect(html).toContain('Card, CardHeader');
    expect(html.indexOf('button')).toBeLessThan(html.indexOf('card'));
  });

  it('makes each row open its preview when the project has a preview route', () => {
    const html = render(library(true), false, () => undefined);
    expect(html.match(/data-testid="component-library-open"/g)).toHaveLength(2);
    expect(html).not.toContain('component-library-no-preview');
  });

  it('lists without opening anything, and says why, when the project has no preview route', () => {
    const html = render(library(false), false, () => undefined);
    expect(html).not.toContain('component-library-open');
    expect(html).toContain('data-testid="component-library-no-preview"');
  });

  it('explains what it lists when the project has no components.json', () => {
    const html = render({ kind: 'none' });
    expect(html).toContain('data-testid="component-library-empty"');
    expect(html).toContain(escaped(t('rail.components.empty.title')));
  });

  it('names the folder when the library has no components yet', () => {
    const html = render({ kind: 'shadcn', dir: 'components/ui', preview: true, components: [] });
    expect(html).toContain(t('rail.components.none', { dir: 'components/ui' }));
  });

  it('offers a retry when the list could not be read', () => {
    const html = render(null, true);
    expect(html).toContain(escaped(t('rail.components.error')));
    expect(html).toContain('data-testid="component-library-retry"');
  });

  it('draws no body while the first read is in flight', () => {
    expect(render(null)).not.toContain('component-library-row');
    expect(render(null)).not.toContain('component-library-empty');
  });
});
