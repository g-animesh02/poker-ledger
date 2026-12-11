import {initializeRoster, newLedger} from './model.js';

const LEGACY_STORAGE_KEY = 'poker-ledger-v1';
export const STORAGE_KEY = 'poker-ledger-v2';

function isSession(session) {
  return session?.version === 1 && typeof session.name === 'string' &&
    Number.isFinite(session.rate) && session.rate > 0 &&
    Number.isSafeInteger(session.tokens) && session.tokens > 0 &&
    Array.isArray(session.players) && Array.isArray(session.events);
}

function isLedger(ledger) {
  if (ledger?.version !== 2 || !Array.isArray(ledger.sessions) ||
      !ledger.sessions.every(record => typeof record?.id === 'string' && isSession(record.session))) {
    return false;
  }
  const ids = new Set(ledger.sessions.map(record => record.id));
  return ids.size === ledger.sessions.length && ids.has(ledger.activeId);
}

export function createLedgerStorage(getStorage = () => globalThis.localStorage) {
  let lastStored = null;
  return {
    load() {
      try {
        const storage = getStorage();
        lastStored = storage.getItem(STORAGE_KEY);
        if (lastStored === null) {
          const legacy = JSON.parse(storage.getItem(LEGACY_STORAGE_KEY));
          if (isSession(legacy)) return newLedger(initializeRoster(legacy), 'legacy');
        } else {
          const saved = JSON.parse(lastStored);
          if (isLedger(saved)) {
            for (const record of saved.sessions) record.session = initializeRoster(record.session);
            return saved;
          }
        }
      } catch { /* Empty, malformed or unavailable storage starts a fresh table. */ }
      return newLedger();
    },
    save(ledger) {
      try {
        const storage = getStorage();
        if (storage.getItem(STORAGE_KEY) !== lastStored) return 'conflict';
        const serialized = JSON.stringify(ledger);
        storage.setItem(STORAGE_KEY, serialized);
        lastStored = serialized;
        return 'saved';
      } catch {
        return 'unavailable';
      }
    }
  };
}
