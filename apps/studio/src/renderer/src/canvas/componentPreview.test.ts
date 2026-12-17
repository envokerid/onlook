import { describe, expect, it } from 'bun:test';
import type { CanvasDoc } from '@studio/events';
import { componentPreviewUrl, previewFrameOnAnyPage } from './componentPreview.js';

describe('a component preview', () => {
  it('opens at /preview/<name> on the dev server the Frames show', () => {
    expect(componentPreviewUrl('http://127.0.0.1:4700', 'button')).toBe('http://127.0.0.1:4700/preview/button');
    expect(componentPreviewUrl('http://127.0.0.1:4700/pricing?x=1', 'alert-dialog')).toBe('http://127.0.0.1:4700/preview/alert-dialog');
  });

  it('has nowhere to open without a dev server', () => {
    expect(componentPreviewUrl('about:blank', 'button')).toBeUndefined();
    expect(componentPreviewUrl('not a url', 'button')).toBeUndefined();
  });

  it('finds a Frame already showing the preview, whichever page it is on', () => {
    const frame = (id: string, pageId: string, homeUrl: string) => ({ id, pageId, kind: 'browser' as const, name: '', x: 0, y: 0, width: 1, height: 1, order: 0, content: { homeUrl } });
    const doc = { nodes: {
      a: frame('a', 'one', 'http://127.0.0.1:4700/'),
      b: frame('b', 'two', 'http://127.0.0.1:4700/preview/button'),
    } } as unknown as CanvasDoc;
    expect(previewFrameOnAnyPage(doc, 'http://127.0.0.1:4700/preview/button')).toBe('b');
    expect(previewFrameOnAnyPage(doc, 'http://127.0.0.1:4700/preview/card')).toBeUndefined();
  });
});
