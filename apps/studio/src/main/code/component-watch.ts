import { watch, type FSWatcher } from 'node:fs';

const SETTLE_MS = 200;

interface Held {
  key: string;
  watchers: FSWatcher[];
  timer?: ReturnType<typeof setTimeout>;
}

export interface ComponentWatches {
  follow(root: string, paths: readonly string[]): void;
  stopAll(): void;
}

/** One non-recursive watch per library folder of each open Project; a Project whose tabs all closed drops its watches at the next list or change. */
export function createComponentWatches(notify: (root: string) => void, isOpen: (root: string) => boolean, watchFolder: (path: string) => FSWatcher = (path) => watch(path, { persistent: false })): ComponentWatches {
  const held = new Map<string, Held>();
  const stop = (root: string): void => {
    const entry = held.get(root);
    if (entry === undefined) return;
    clearTimeout(entry.timer);
    for (const watcher of entry.watchers) watcher.close();
    held.delete(root);
  };
  return {
    follow(root, paths) {
      for (const other of [...held.keys()]) if (!isOpen(other)) stop(other);
      const key = [...paths].sort().join('\n');
      if (held.get(root)?.key === key) return;
      stop(root);
      if (paths.length === 0 || !isOpen(root)) return;
      const entry: Held = { key, watchers: [] };
      const changed = (): void => {
        if (!isOpen(root)) {
          stop(root);
          return;
        }
        clearTimeout(entry.timer);
        entry.timer = setTimeout(() => notify(root), SETTLE_MS);
      };
      for (const path of paths) {
        try {
          const watcher = watchFolder(path);
          watcher.on('change', changed);
          watcher.on('error', () => stop(root));
          entry.watchers.push(watcher);
        } catch {
          // A folder that vanished between the list and the watch is seen again at the next list.
        }
      }
      held.set(root, entry);
    },
    stopAll() {
      for (const root of [...held.keys()]) stop(root);
    },
  };
}
