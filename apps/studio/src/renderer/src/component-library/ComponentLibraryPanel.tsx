import { useEffect } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import type { ComponentFolder, ComponentLibrary } from '@studio/events';
import { t } from '@studio/i18n';
import { HAIRLINE, SURFACE } from '../panels/rowGeometry.js';
import { primeComponentLibrary, refreshComponentLibrary, reportComponentLibraryViewed, useComponentLibrary } from './store.js';

const ONE_LINE = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

export interface ComponentLibraryPanelProps {
  /** `null` while the first read is in flight. */
  library: ComponentLibrary | null;
  error: boolean;
  onRetry: () => void;
}

function Body({ library, error, onRetry }: ComponentLibraryPanelProps): React.JSX.Element | null {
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
  if (library.folders.length === 1) return <Folder folder={library.folders[0]!} />;
  return (
    <VStack gap={4} style={{ minWidth: 0 }}>
      {library.folders.map((folder) => (
        <VStack key={folder.dir} gap={1} data-testid="component-library-folder" style={{ minWidth: 0 }}>
          <Text size="xsm" weight="medium" color="secondary" style={{ overflowWrap: 'anywhere' }}>{folder.dir}</Text>
          <Folder folder={folder} />
        </VStack>
      ))}
    </VStack>
  );
}

function Folder({ folder }: { folder: ComponentFolder }): React.JSX.Element {
  if (folder.components.length === 0) {
    return <Text size="sm" color="secondary" data-testid="component-library-none">{t('rail.components.none', { dir: folder.dir })}</Text>;
  }
  return (
    <ul aria-label={t('rail.components')} data-testid="component-library-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {folder.components.map((component) => (
        <li key={component.path} data-testid="component-library-row" title={component.path} style={{ paddingBlock: 'var(--spacing-1-5)', minWidth: 0 }}>
          <VStack gap={0.5} style={{ minWidth: 0 }}>
            <Text size="sm" weight="medium" color="primary" style={ONE_LINE}>{component.name}</Text>
            {component.exports.length > 0 && (
              <Text size="xsm" color="secondary" style={ONE_LINE}>{component.exports.join(', ')}</Text>
            )}
          </VStack>
        </li>
      ))}
    </ul>
  );
}

export function ComponentLibraryPanel(props: ComponentLibraryPanelProps): React.JSX.Element {
  const library = props.library;
  return (
    <VStack gap={0} height="100%" data-testid="component-library" style={{ flex: '1 1 auto', minWidth: 0, ...SURFACE, borderRight: HAIRLINE }}>
      <VStack gap={0.5} style={{ padding: 'var(--spacing-3)', paddingBlockEnd: 0 }}>
        <Text type="supporting" weight="medium" color="primary">{t('rail.components')}</Text>
        {library?.kind === 'shadcn' && library.folders.length === 1 && (
          <Text size="xsm" color="secondary" style={ONE_LINE} data-testid="component-library-dir">{library.folders[0]!.dir}</Text>
        )}
      </VStack>
      <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--spacing-3)', paddingBlockStart: 'var(--spacing-2)', minHeight: 0 }}>
        <Body {...props} />
      </div>
    </VStack>
  );
}

const retry = (): void => { void refreshComponentLibrary(); };

export function ComponentsSurface(): React.JSX.Element {
  const { library, error } = useComponentLibrary();
  // Read once the view is on screen, not at mount: the panel is behind a rail press.
  useEffect(() => {
    void primeComponentLibrary().then(reportComponentLibraryViewed);
  }, []);
  return <ComponentLibraryPanel library={library} error={error} onRetry={retry} />;
}
