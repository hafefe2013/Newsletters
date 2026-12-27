const DB_NAME = 'saraban_signed_files_v2';
const STORE_NAME = 'files';

export interface CachedFileRecord {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
  savedAt: string;
}

export interface CachedDocumentPagesRecord {
  docId: string;
  files: CachedFileRecord[];
  savedAt: string;
}

const memoryCache = new Map<string, CachedDocumentPagesRecord>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'docId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open file store'));
  });
}

export async function saveLocalDocumentFiles(
  docId: string,
  files: CachedFileRecord[]
): Promise<void> {
  if (!files || files.length === 0) return;
  const entry: CachedDocumentPagesRecord = {
    docId,
    files,
    savedAt: new Date().toISOString(),
  };
  memoryCache.set(docId, entry);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save files'));
    });
    db.close();
  } catch {
    // Keep memory cache fallback if IndexedDB is blocked
  }
}

export async function getLocalDocumentFiles(docId: string): Promise<CachedFileRecord[]> {
  const cached = memoryCache.get(docId);
  if (cached) return cached.files;
  try {
    const db = await openDb();
    const record = await new Promise<CachedDocumentPagesRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(docId);
      req.onsuccess = () =>
        resolve((req.result as CachedDocumentPagesRecord | undefined) || null);
      req.onerror = () => reject(req.error || new Error('Failed to read files'));
    });
    db.close();
    if (record) {
      memoryCache.set(docId, record);
      return record.files;
    }
    return [];
  } catch {
    return [];
  }
}

export async function deleteLocalDocumentFiles(docId: string): Promise<void> {
  memoryCache.delete(docId);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(docId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete cached files'));
    });
    db.close();
  } catch {
    // Ignore IndexedDB cleanup errors
  }
}

export function extractDriveFileIdFromUrl(url?: string): string | null {
  if (!url) return null;
  const matchD = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchD) return matchD[1];
  const matchLh3 = url.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (matchLh3) return matchLh3[1];
  const matchId = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchId) return matchId[1];
  return null;
}

export function extractDriveFileId(doc: {
  driveFileId?: string;
  driveFileUrl?: string;
}): string | null {
  if (doc.driveFileId && doc.driveFileId.trim()) {
    return doc.driveFileId.trim();
  }
  return extractDriveFileIdFromUrl(doc.driveFileUrl);
}

export function dataUrlToBlobUrl(dataUrl: string, mimeType?: string): string | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length < 2) return null;
    const headerMime = parts[0].match(/data:([^;]+)/)?.[1];
    const binary = atob(parts[1]);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], {
      type: mimeType || headerMime || 'application/octet-stream',
    });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}
