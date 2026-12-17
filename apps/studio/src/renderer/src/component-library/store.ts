import { create } from 'zustand';
import type { ComponentLibrary } from '@studio/events';
import { studio } from '../bridge.js';

export const useComponentLibrary = create<{ library: ComponentLibrary | null; error: boolean }>()(() => ({
  library: null,
  error: false,
}));

let reading: Promise<void> | undefined;
let revision = 0;
let unsubscribe: (() => void) | undefined;

export function refreshComponentLibrary(): Promise<void> {
  revision += 1;
  if (reading !== undefined) return reading;
  reading = (async () => {
    let observed: number;
    do {
      observed = revision;
      try {
        const result = await studio().componentList();
        if (observed === revision) {
          useComponentLibrary.setState(result.ok ? { library: result.library, error: false } : { error: true });
        }
      } catch {
        if (observed === revision) useComponentLibrary.setState({ error: true });
      }
    } while (observed !== revision);
  })().finally(() => { reading = undefined; });
  return reading;
}

/** The agent writes components through its shell as often as through its edit tools, so a git status change refreshes the list too (ONL-2974). */
export function primeComponentLibrary(): Promise<void> {
  if (unsubscribe === undefined) {
    const offWritten = studio().onCodeWritten(() => { void refreshComponentLibrary(); });
    const offGit = studio().onGitStatusChanged(() => { void refreshComponentLibrary(); });
    const offChanged = studio().onComponentLibraryChanged(() => { void refreshComponentLibrary(); });
    unsubscribe = () => { offWritten(); offGit(); offChanged(); };
  }
  return refreshComponentLibrary();
}

export function reportComponentPreviewOpened(outcome: 'opened' | 'focused' | 'no_server'): void {
  studio().telemetryEvent({ event: 'component_preview_opened', properties: { outcome } });
}

export function reportComponentLibraryViewed(): void {
  const { library } = useComponentLibrary.getState();
  if (library === null) return;
  studio().telemetryEvent({
    event: 'component_library_viewed',
    properties: { library: library.kind, component_count: library.kind === 'shadcn' ? library.components.length : 0 },
  });
}
