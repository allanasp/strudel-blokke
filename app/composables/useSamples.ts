/* Your own samples, kept in this browser's IndexedDB so they are still here next time.
   The files are never sent anywhere: they are read, stored and played on this computer. */
import {
  DEFAULT_ROOT,
  MAX_SAMPLES,
  MAX_SAMPLE_BYTES,
  sampleNameFrom,
  type UserSample
} from '~/utils/samples';

interface Stored {
  id: number;
  name: string;
  root: string;
  fileName: string;
  duration: number;
  blob: Blob;
}

const DB = 'strudel-blokke';
const STORE = 'samples';

const samples = reactive<UserSample[]>([]);
let loaded: Promise<void> | null = null;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).finally(() => db.close()) as Promise<T>;
}

const toSample = (r: Stored): UserSample => ({
  id: r.id,
  name: r.name,
  root: r.root,
  fileName: r.fileName,
  duration: r.duration,
  url: URL.createObjectURL(r.blob)
});

/* Its length, and a check that the browser can play it at all */
async function durationOf(file: Blob): Promise<number> {
  const ctx = new OfflineAudioContext(1, 1, 44100);
  const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  return buffer.duration;
}

export function useSamples() {
  /* The stored samples, read once when the page is in the browser */
  function load() {
    if (!loaded && import.meta.client && 'indexedDB' in window) {
      loaded = tx<Stored[]>('readonly', (s) => s.getAll())
        .then((rows) => {
          rows.sort((a, b) => a.id - b.id);
          samples.splice(0, samples.length, ...rows.map(toSample));
        })
        .catch(() => undefined);
    }
    return loaded ?? Promise.resolve();
  }

  /* Read the files, store them and name them after the file. Returns what went wrong
     with the ones that could not be added. */
  async function add(files: File[]): Promise<{ file: string; reason: 'full' | 'big' | 'unreadable' }[]> {
    await load();
    const problems: { file: string; reason: 'full' | 'big' | 'unreadable' }[] = [];
    for (const file of files) {
      if (samples.length >= MAX_SAMPLES) {
        problems.push({ file: file.name, reason: 'full' });
        continue;
      }
      if (file.size > MAX_SAMPLE_BYTES) {
        problems.push({ file: file.name, reason: 'big' });
        continue;
      }
      let duration: number;
      try {
        duration = await durationOf(file);
      } catch {
        problems.push({ file: file.name, reason: 'unreadable' });
        continue;
      }
      const row: Stored = {
        id: Math.max(0, ...samples.map((s) => s.id)) + 1,
        name: sampleNameFrom(file.name, samples.map((s) => s.name)),
        root: DEFAULT_ROOT,
        fileName: file.name,
        duration,
        blob: file
      };
      samples.push(toSample(row));
      await tx('readwrite', (s) => s.put(row)).catch(() => undefined);
    }
    return problems;
  }

  /* A change of name or root note is stored at once */
  async function update(id: number, change: Partial<Pick<UserSample, 'name' | 'root'>>) {
    const sample = samples.find((s) => s.id === id);
    if (!sample) return;
    Object.assign(sample, change);
    const row = await tx<Stored | undefined>('readonly', (s) => s.get(id)).catch(() => undefined);
    if (row) await tx('readwrite', (s) => s.put({ ...row, ...change })).catch(() => undefined);
  }

  async function remove(id: number) {
    const i = samples.findIndex((s) => s.id === id);
    if (i < 0) return;
    URL.revokeObjectURL(samples[i]!.url);
    samples.splice(i, 1);
    await tx('readwrite', (s) => s.delete(id)).catch(() => undefined);
  }

  return { samples, load, add, update, remove };
}
