import { describe, expect, it } from 'bun:test';
import { EventEmitter } from 'node:events';
import type { FSWatcher } from 'node:fs';
import { createComponentWatches } from './component-watch.js';

class FakeWatcher extends EventEmitter {
  closed = false;
  close(): void {
    this.closed = true;
  }
}

function harness(open: Set<string>) {
  const made: { path: string; watcher: FakeWatcher }[] = [];
  const notified: string[] = [];
  const watches = createComponentWatches(
    (root) => notified.push(root),
    (root) => open.has(root),
    (path) => {
      const watcher = new FakeWatcher();
      made.push({ path, watcher });
      return watcher as unknown as FSWatcher;
    },
  );
  return { made, notified, watches };
}

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 250));

describe('watching a component library', () => {
  it('tells the Project once a burst of changes in its folder settles', async () => {
    const { made, notified, watches } = harness(new Set(['/p']));
    watches.follow('/p', ['/p/src/components/ui']);
    made[0]!.watcher.emit('change');
    made[0]!.watcher.emit('change');
    await settle();
    expect(notified).toEqual(['/p']);
    watches.stopAll();
  });

  it('keeps one watch per Project and moves it when the folder does', () => {
    const { made, watches } = harness(new Set(['/p']));
    watches.follow('/p', ['/p/src/components']);
    watches.follow('/p', ['/p/src/components']);
    expect(made).toHaveLength(1);
    watches.follow('/p', ['/p/src/components/ui']);
    expect(made).toHaveLength(2);
    expect(made[0]!.watcher.closed).toBe(true);
    watches.stopAll();
  });

  it('watches every library folder of a monorepo and tells the Project from any of them', async () => {
    const { made, notified, watches } = harness(new Set(['/p']));
    watches.follow('/p', ['/p/apps/web/src/components/ui', '/p/packages/ui/src/components']);
    expect(made.map((entry) => entry.path)).toEqual(['/p/apps/web/src/components/ui', '/p/packages/ui/src/components']);
    made[1]!.watcher.emit('change');
    await settle();
    expect(notified).toEqual(['/p']);
    watches.stopAll();
    expect(made.every((entry) => entry.watcher.closed)).toBe(true);
  });

  it('drops the watch of a Project whose tabs have closed', async () => {
    const open = new Set(['/p', '/q']);
    const { made, notified, watches } = harness(open);
    watches.follow('/p', ['/p/ui']);
    open.delete('/p');
    made[0]!.watcher.emit('change');
    await settle();
    expect(notified).toEqual([]);
    expect(made[0]!.watcher.closed).toBe(true);
    watches.stopAll();
  });
});
