/**
 * firestore-repo.js
 * Firestore Repository — Objective Quantitative State Only
 *
 * Stores ONLY: screener_presets, backtests, forward_trades
 * NEVER stores: AI keys, prompts, LLM outputs, social feed snapshots
 *
 * Falls back to localStorage emulator when no Firebase config is provided.
 */

const LOCAL_STORE_KEY = 'quantpulse_firestore_emulator_v1';

/** @typedef {'screener_presets'|'backtests'|'forward_trades'} CollectionName */

export class QuantFirestoreRepo {
    constructor() {
        /** @type {firebase.firestore.Firestore|null} */
        this.liveDb = null;
        this.isLive = false;
    }

    /**
     * Initialize with optional Firebase config JSON string.
     * When empty, all operations use localStorage emulator.
     * @param {string} firebaseConfigRaw - JSON string of Firebase config
     */
    init(firebaseConfigRaw) {
        this.liveDb = null;
        this.isLive = false;

        if (firebaseConfigRaw?.trim().startsWith('{') && window.firebase) {
            try {
                const cfg = JSON.parse(firebaseConfigRaw);
                if (cfg.projectId && cfg.apiKey) {
                    const appName = 'quantpulse-app';
                    const existing = firebase.apps.find(a => a.name === appName);
                    const app = existing || firebase.initializeApp(cfg, appName);
                    this.liveDb = app.firestore();
                    this.isLive = true;
                }
            } catch (err) {
                console.warn('[QuantPulse] Invalid Firebase JSON, using localStorage emulator:', err);
            }
        }

        this._ensureSeedData();
    }

    // ── Public API ────────────────────────────────────────────────────────────

    /**
     * Save or update a document in the given collection.
     * Writes to Firestore if live, always mirrors to localStorage emulator.
     * @param {CollectionName} collectionName
     * @param {Object} docData - Must include 'id' field or one will be generated
     * @returns {Promise<Object>} The saved document
     */
    async saveCollectionDoc(collectionName, docData) {
        const id = docData.id || `${collectionName.slice(0, 3)}_${Date.now().toString(36)}`;
        const cleanDoc = { ...docData, id };

        if (this.isLive && this.liveDb) {
            await this.liveDb.collection(collectionName).doc(id).set(cleanDoc, { merge: true });
        }

        this._writeLocalMirror(collectionName, cleanDoc);
        return cleanDoc;
    }

    /**
     * Retrieve documents from a collection (Firestore first, then local mirror).
     * @param {CollectionName} collectionName
     * @returns {Promise<Object[]>}
     */
    async getCollectionDocs(collectionName) {
        if (this.isLive && this.liveDb) {
            try {
                const snap = await this.liveDb.collection(collectionName).limit(50).get();
                if (!snap.empty) {
                    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
                }
            } catch (e) {
                console.warn(`[QuantPulse] Firestore read failed, using local mirror:`, e);
            }
        }

        return this._readLocalStore()[collectionName] || [];
    }

    // ── localStorage Emulator ─────────────────────────────────────────────────

    _readLocalStore() {
        try {
            const raw = localStorage.getItem(LOCAL_STORE_KEY);
            return raw ? JSON.parse(raw) : { screener_presets: [], backtests: [], forward_trades: [] };
        } catch {
            return { screener_presets: [], backtests: [], forward_trades: [] };
        }
    }

    _writeLocalMirror(collectionName, doc) {
        const store = this._readLocalStore();
        if (!store[collectionName]) store[collectionName] = [];

        const idx = store[collectionName].findIndex(item => item.id === doc.id);
        if (idx >= 0) store[collectionName][idx] = doc;
        else store[collectionName].unshift(doc);

        localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
    }

    _ensureSeedData() {
        const store = this._readLocalStore();
        if (!store.forward_trades || store.forward_trades.length === 0) {
            store.forward_trades = [
                {
                    id: 'ft_seed_gc1',
                    ticker: 'COMEX:GC1!',
                    entry_price: 2742.50,
                    current_price: 2788.20,
                    stop_loss: 2690.00,
                    take_profit: 2840.00,
                    status: 'OPEN',
                    opened_at: '2026-12-01T08:30:00Z',
                },
                {
                    id: 'ft_seed_bbca',
                    ticker: 'IDX:BBCA',
                    entry_price: 10150,
                    current_price: 10425,
                    stop_loss: 9850,
                    take_profit: 10750,
                    status: 'OPEN',
                    opened_at: '2026-12-02T02:15:00Z',
                },
            ];
            localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
        }
    }
}
