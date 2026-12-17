import { watch, type FSWatcher } from 'node:fs';

const SETTLE_MS = 200;

interface Held {
  path: string;
  watcher: FSWatcher;
  timer?: ReturnType<typeof setTimeout>;
}

export interface ComponentWatches {
  follow(root: string, path: string | undefined): void;
  stopAll(): void;
}

/** One watch per open Project, on one folder and not recursive; a Project whose tabs all closed drops its watch at the next list or change. */
export function createComponentWatches(notify: (root: string) => void, isOpen: (root: string) => boolean, watchFolder: (path: string) => FSWatcher = (path) => watch(path, { persistent: false })): ComponentWatches {
  const held = new Map<string, Held>();
  const stop = (root: string): void => {
    const entry = held.get(root);
    if (entry === undefined) return;
    clearTimeout(entry.timer);
    entry.watcher.close();
    held.delete(root);
  };
  return {
    follow(root, path) {
      for (const other of [...held.keys()]) if (!isOpen(other)) stop(other);
      if (held.get(root)?.path === path) return;
      stop(root);
      if (path === undefined || !isOpen(root)) return;
      let watcher: FSWatcher;
      try {
        watcher = watchFolder(path);
      } catch {
        return;
      }
      const entry: Held = { path, watcher };
      watcher.on('change', () => {
        if (!isOpen(root)) {
          stop(root);
          return;
        }
        clearTimeout(entry.timer);
        entry.timer = setTimeout(() => notify(root), SETTLE_MS);
      });
      watcher.on('error', () => stop(root));
      held.set(root, entry);
    },
    stopAll() {
      for (const root of [...held.keys()]) stop(root);
    },
  };
}
