// Q Planner — Local-only IndexedDB storage for imported PDFs (never uploaded to Firebase/cloud!)

const DB_NAME = 'q_planner_pdfs_v1';
const STORE_NAME = 'pdfs';
const DB_VERSION = 1;

function openPdfDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open local PDF storage.'));
  });
}

export async function listLocalPdfs() {
  const db = await openPdfDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      // Return lightweight metadata (without blob) sorted newest first
      const rows = (req.result || [])
        .map(({ id, name, size, addedAt, year }) => ({ id, name, size, addedAt, year }))
        .sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));
      resolve(rows);
    };
    req.onerror = () => reject(req.error || new Error('Could not read local PDFs.'));
  });
}

export async function saveLocalPdf(file, year = new Date().getFullYear()) {
  if (!file) throw new Error('No PDF file selected.');
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Please choose a valid .pdf file.');
  }
  const maxBytes = 50 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('PDF file must be under 50 MB for smooth local storage.');
  }
  const id = `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const record = {
    id,
    name: file.name,
    size: file.size,
    year,
    addedAt: new Date().toISOString(),
    blob: file,
  };
  const db = await openPdfDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not save PDF on this device.'));
  });
  return { id: record.id, name: record.name, size: record.size, year: record.year, addedAt: record.addedAt };
}

export async function getLocalPdfBlob(id) {
  const db = await openPdfDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result?.blob || null);
    req.onerror = () => reject(req.error || new Error('Could not load PDF.'));
  });
}

export async function deleteLocalPdf(id) {
  const db = await openPdfDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not delete PDF.'));
  });
}

export function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
