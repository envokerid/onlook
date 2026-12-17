import { useEffect } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { Button } from '@astryxdesign/core/Button';
import { VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import type { ComponentEntry, ComponentLibrary } from '@studio/events';
import { t } from '@studio/i18n';
import { HAIRLINE, SURFACE } from '../panels/rowGeometry.js';
import { primeComponentLibrary, refreshComponentLibrary, reportComponentLibraryViewed, reportComponentPreviewOpened, useComponentLibrary } from './store.js';
import './componentLibrary.css';

const ONE_LINE = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

export interface ComponentLibraryPanelProps {
  /** `null` while the first read is in flight. */
  library: ComponentLibrary | null;
  error: boolean;
  onRetry: () => void;
  /** Absent where nothing can show a preview, such as a showroom. */
  onOpen?: (name: string) => void;
}

export type ComponentPreviewOpening = 'opened' | 'focused' | 'no_server';

function RowText({ component }: { component: ComponentEntry }): React.JSX.Element {
  return (
    <VStack gap={0.5} style={{ minWidth: 0 }}>
      <Text size="sm" weight="medium" color="primary" style={ONE_LINE}>{component.name}</Text>
      {component.exports.length > 0 && (
        <Text size="xsm" color="secondary" style={ONE_LINE}>{component.exports.join(', ')}</Text>
      )}
    </VStack>
  );
}

function Body({ library, error, onRetry, onOpen }: ComponentLibraryPanelProps): React.JSX.Element | null {
  if (error) {
    return (
      <VStack gap={2} align="start">
        <Text size="sm" color="secondary" role="status">{t('rail.components.error')}</Text>
        <Button label={t('rail.components.retry')} variant="secondary" onClick={onRetry} data-testid="component-library-retry" />
      </VStack>
    );
  }
  if (library === null) return null;
  if (library.kind === 'none') {
    return (
      <VStack gap={1} data-testid="component-library-empty">
        <Text size="sm" weight="medium" color="primary">{t('rail.components.empty.title')}</Text>
        <Text size="sm" color="secondary">{t('rail.components.empty.body')}</Text>
      </VStack>
    );
  }
  if (library.components.length === 0) {
    return <Text size="sm" color="secondary" data-testid="component-library-none">{t('rail.components.none', { dir: library.dir })}</Text>;
  }
  const open = library.preview ? onOpen : undefined;
  return (
    <VStack gap={2} style={{ minWidth: 0 }}>
      {!library.preview && (
        <Text size="xsm" color="secondary" data-testid="component-library-no-preview">{t('rail.components.noPreview')}</Text>
      )}
      <ul aria-label={t('rail.components')} data-testid="component-library-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {library.components.map((component) => (
          <li key={component.path} data-testid="component-library-row" title={component.path} style={{ minWidth: 0 }}>
            {open === undefined ? (
              <div style={{ paddingBlock: 'var(--spacing-1-5)' }}><RowText component={component} /></div>
            ) : (
              <button type="button" className="component-library-row" data-testid="component-library-open" onClick={() => open(component.name)}>
                <RowText component={component} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </VStack>
  );
}

export function ComponentLibraryPanel(props: ComponentLibraryPanelProps): React.JSX.Element {
  const library = props.library;
  return (
    <VStack gap={0} height="100%" data-testid="component-library" style={{ flex: '1 1 auto', minWidth: 0, ...SURFACE, borderRight: HAIRLINE }}>
      <VStack gap={0.5} style={{ padding: 'var(--spacing-3)', paddingBlockEnd: 0 }}>
        <Text type="supporting" weight="medium" color="primary">{t('rail.components')}</Text>
        {library?.kind === 'shadcn' && (
          <Text size="xsm" color="secondary" style={ONE_LINE} data-testid="component-library-dir">{library.dir}</Text>
        )}
      </VStack>
      <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--spacing-3)', paddingBlockStart: 'var(--spacing-2)', minHeight: 0 }}>
        <Body {...props} />
      </div>
    </VStack>
  );
}

const retry = (): void => { void refreshComponentLibrary(); };

export function ComponentsSurface({ openPreview }: { openPreview: (name: string) => ComponentPreviewOpening }): React.JSX.Element {
  const { library, error } = useComponentLibrary();
  const showToast = useToast();
  const onOpen = (name: string): void => {
    const outcome = openPreview(name);
    reportComponentPreviewOpened(outcome);
    if (outcome === 'no_server') showToast({ body: t('rail.components.noServer'), type: 'info' });
  };
  // Read once the view is on screen, not at mount: the panel is behind a rail press.
  useEffect(() => {
    void primeComponentLibrary().then(reportComponentLibraryViewed);
  }, []);
  return <ComponentLibraryPanel library={library} error={error} onRetry={retry} onOpen={onOpen} />;
}
