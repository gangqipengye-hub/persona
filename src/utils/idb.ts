export interface StoredImageRecord {
  id: string;
  blob: Blob;
  title: string;
  width: number;
  height: number;
  createdAt: number;
  inGallery: boolean;
  inCast: boolean;
  hasAlpha: boolean;
}

const DB_NAME = 'phantom-cut';
const DB_VERSION = 1;
const STORE = 'images';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB unavailable'));
  });
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

export async function getAllImages(): Promise<StoredImageRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readonly');
  const records = await requestToPromise(tx.objectStore(STORE).getAll());
  return (records as StoredImageRecord[]).sort((a, b) => b.createdAt - a.createdAt);
}

export async function putImage(record: StoredImageRecord): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readwrite');
  await requestToPromise(tx.objectStore(STORE).put(record));
}

export async function patchImage(
  id: string,
  patch: Partial<Pick<StoredImageRecord, 'title' | 'inGallery' | 'inCast'>>,
): Promise<StoredImageRecord | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  const existing = (await requestToPromise(store.get(id))) as StoredImageRecord | undefined;
  if (!existing) return null;
  const next = { ...existing, ...patch };
  await requestToPromise(store.put(next));
  return next;
}

export async function deleteImageRecord(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE, 'readwrite');
  await requestToPromise(tx.objectStore(STORE).delete(id));
}
