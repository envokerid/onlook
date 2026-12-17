import type { CanvasDoc } from '@studio/events';
import { useCanvasStore } from './store.js';
import { frameFlowNodes, newFrameUrl } from './model.js';
import { revealWhenPlaced } from './artifact/libraryPlacement.js';

export type ComponentPreviewOpening = 'opened' | 'focused' | 'no_server';

const PREVIEW_FRAME_SIZE = { width: 800, height: 600 };

export function componentPreviewUrl(origin: string, name: string): string | undefined {
  let base: URL;
  try {
    base = new URL(origin);
  } catch {
    return undefined;
  }
  if (base.protocol !== 'http:' && base.protocol !== 'https:') return undefined;
  return new URL(`/preview/${encodeURIComponent(name)}`, base.origin).href;
}

export function previewFrameOnAnyPage(doc: CanvasDoc, url: string): string | undefined {
  return Object.values(doc.nodes).find((node) => node.kind === 'browser' && node.content.homeUrl === url)?.id;
}

export function openComponentPreview(name: string): ComponentPreviewOpening {
  const state = useCanvasStore.getState();
  if (state.doc === null) return 'no_server';
  const livePort = state.serverEntries.flatMap((entry) => entry.ports).find((port) => port.measured === 'live')?.port ?? null;
  const url = componentPreviewUrl(newFrameUrl(frameFlowNodes(state.nodes)[0]?.data.homeUrl, livePort), name);
  if (url === undefined) return 'no_server';
  const existing = previewFrameOnAnyPage(state.doc, url);
  if (existing !== undefined) {
    state.flyToFrame(existing, true);
    return 'focused';
  }
  const id = state.addFrame(url, undefined, PREVIEW_FRAME_SIZE);
  revealWhenPlaced(id, state.currentPageId);
  return 'opened';
}
