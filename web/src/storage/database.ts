const NAME = 'mewgenics-breeding-manager';
const VERSION = 1;

/** `lastSave` holds one file and the PC that is paired, `notes` one entry per playthrough, `settings` one entry per name. */
export type StoreName = 'lastSave' | 'notes' | 'settings';
const STORES: readonly StoreName[] = ['lastSave', 'notes', 'settings'];

let connection: Promise<IDBDatabase> | undefined;

function settle<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Browser storage failed'));
  });
}

function connect(): Promise<IDBDatabase> {
  if (connection) return connection;
  const request = indexedDB.open(NAME, VERSION);
  request.onupgradeneeded = () => STORES.forEach((store) => request.result.createObjectStore(store));
  connection = settle(request);
  return connection;
}

export async function readEntry<T>(store: StoreName, key: string): Promise<T | undefined> {
  const database = await connect();
  return settle(database.transaction(store).objectStore(store).get(key) as IDBRequest<T | undefined>);
}

export async function readAll<T>(store: StoreName): Promise<Record<string, T>> {
  const objects = (await connect()).transaction(store).objectStore(store);
  const [keys, values] = await Promise.all([settle(objects.getAllKeys()), settle(objects.getAll() as IDBRequest<T[]>)]);
  return Object.fromEntries(keys.map((key, i) => [String(key), values[i] as T]));
}

export async function writeEntry(store: StoreName, key: string, value: unknown): Promise<void> {
  const database = await connect();
  await settle(database.transaction(store, 'readwrite').objectStore(store).put(value, key));
}

export async function deleteEntry(store: StoreName, key: string): Promise<void> {
  const database = await connect();
  await settle(database.transaction(store, 'readwrite').objectStore(store).delete(key));
}
