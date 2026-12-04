/**
 * storage.js
 * Local-first AI storage layer: localStorage (settings) + IndexedDB (AI reports)
 * Zero cloud footprint: API keys and LLM outputs never leave the device.
 */

export const AI_SETTINGS_KEY = 'quantpulse_ai_settings';
export const IDB_NAME         = 'quantpulse_local_ai';
export const IDB_STORE        = 'ai_reports';

export const DEFAULT_AI_SETTINGS = {
    apiKey:           '',
    analystModel:     'gpt-6.2-sol',
    scraperModel:     'gpt-6-luna',
    reasoningEffort:  'medium',
    executionMode:    'DIRECT',       // 'DIRECT' | 'BACKEND'
    backendUrl:       'http://localhost:8000',
    firebaseConfigRaw: ''
};

// ── localStorage (settings) ────────────────────────────────────────────────

export function getAISettings() {
    try {
        const raw = localStorage.getItem(AI_SETTINGS_KEY);
        return raw ? { ...DEFAULT_AI_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_AI_SETTINGS };
    } catch {
        return { ...DEFAULT_AI_SETTINGS };
    }
}

export function saveAISettings(settings) {
    localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
}

// ── IndexedDB (AI reports / social snapshots) ──────────────────────────────

function openIDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = (evt) => {
            const db = evt.target.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
                db.createObjectStore(IDB_STORE, { keyPath: 'id' });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror   = () => reject(req.error);
    });
}

/**
 * Persist an AI report record to IndexedDB.
 * @param {Object} record - { id, type, ticker, model, summaryHtml, socialScore }
 */
export async function saveLocalAIReport(record) {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ ...record, updatedAt: new Date().toISOString() });
        tx.oncomplete = () => resolve(record);
        tx.onerror    = () => reject(tx.error);
    });
}

/**
 * Retrieve a single AI report by its ID (matches Firestore doc ID for trades/backtests).
 * @param {string} id
 * @returns {Object|null}
 */
export async function getLocalAIReportById(id) {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
        const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror   = () => reject(req.error);
    });
}

/**
 * Retrieve all AI reports, sorted newest-first.
 * @returns {Object[]}
 */
export async function getAllLocalAIReports() {
    const db = await openIDB();
    return new Promise((resolve, reject) => {
        const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).getAll();
        req.onsuccess = () => {
            const items = req.result || [];
            items.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
            resolve(items);
        };
        req.onerror = () => reject(req.error);
    });
}

/**
 * Delete all local AI data (localStorage settings + IndexedDB records).
 * Does NOT touch Firestore objective quant records.
 */
export async function clearAllLocalAIStorage() {
    localStorage.removeItem(AI_SETTINGS_KEY);
    const db = await openIDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = resolve;
        tx.onerror    = () => reject(tx.error);
    });
}
