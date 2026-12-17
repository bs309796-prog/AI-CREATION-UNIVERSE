/**
 * Transactional browser-storage migration primitive.
 *
 * A journal containing original and replacement values is written and read
 * back before any source key is changed. An interrupted transaction is rolled
 * back on the next invocation. The journal is removed only after every target
 * value has been read back and verified.
 *
 * This module is intentionally not wired into application startup yet. Callers
 * must supply an audited, explicit key list and pure string-to-string transforms.
 */
export const OWNER_STORAGE_MIGRATION_JOURNAL_KEY = "acu-owner-storage-migration-journal-v1";
const JOURNAL_VERSION = 1;

function assertStorage(storage) {
  if (!storage || typeof storage.getItem !== "function" ||
      typeof storage.setItem !== "function" ||
      typeof storage.removeItem !== "function") {
    throw new TypeError("A compatible browser storage object is required.");
  }
}

function readJournal(storage) {
  const raw = storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY);
  if (raw === null) return null;
  let journal;
  try { journal = JSON.parse(raw); } catch {
    throw new Error("The owner-storage migration journal is corrupt; source data was not changed.");
  }
  if (!journal || journal.version !== JOURNAL_VERSION ||
      !Array.isArray(journal.entries) || journal.entries.length === 0) {
    throw new Error("The owner-storage migration journal is invalid; source data was not changed.");
  }
  const seen = new Set();
  for (const entry of journal.entries) {
    if (!entry || typeof entry.key !== "string" || !entry.key ||
        entry.key === OWNER_STORAGE_MIGRATION_JOURNAL_KEY ||
        seen.has(entry.key) ||
        !(entry.original === null || typeof entry.original === "string") ||
        typeof entry.replacement !== "string") {
      throw new Error("The owner-storage migration journal is invalid; source data was not changed.");
    }
    seen.add(entry.key);
  }
  return journal;
}

function restoreOriginals(storage, entries) {
  for (const entry of entries) {
    if (entry.original === null) storage.removeItem(entry.key);
    else storage.setItem(entry.key, entry.original);
    if (storage.getItem(entry.key) !== entry.original) {
      throw new Error("Owner-storage recovery could not verify the original value.");
    }
  }
}

export function recoverOwnerStorageMigration(storage) {
  assertStorage(storage);
  const journal = readJournal(storage);
  if (!journal) return { recovered: false };
  restoreOriginals(storage, journal.entries);
  storage.removeItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY);
  if (storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY) !== null) {
    throw new Error("Owner-storage recovery completed, but its journal could not be cleared.");
  }
  return { recovered: true, restoredKeys: journal.entries.length };
}

/**
 * @param {object} options
 * @param {Storage} options.storage Storage-compatible object (injectable for tests).
 * @param {Array<{key:string, transform:(raw:string)=>string}>} options.entries
 */
export function migrateOwnerStorageTransaction({ storage, entries } = {}) {
  assertStorage(storage);
  if (!Array.isArray(entries)) throw new TypeError("An explicit migration entry list is required.");

  // An earlier interrupted transaction must be rolled back before a new one.
  const recovery = recoverOwnerStorageMigration(storage);
  const seen = new Set();
  const journalEntries = [];

  for (const item of entries) {
    if (!item || typeof item.key !== "string" || !item.key ||
        item.key === OWNER_STORAGE_MIGRATION_JOURNAL_KEY ||
        typeof item.transform !== "function" || seen.has(item.key)) {
      throw new TypeError("Migration entries must have unique keys and transform functions.");
    }
    seen.add(item.key);
    const original = storage.getItem(item.key);
    if (original === null) continue;
    const replacement = item.transform(original);
    if (typeof replacement !== "string") {
      throw new TypeError("Every migration transform must return a serialized string.");
    }
    if (replacement !== original) journalEntries.push({ key: item.key, original, replacement });
  }

  if (!journalEntries.length) {
    return { migrated: false, changedKeys: 0, recoveredPreviousTransaction: recovery.recovered };
  }

  const journal = JSON.stringify({ version: JOURNAL_VERSION, entries: journalEntries });
  storage.setItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY, journal);
  if (storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY) !== journal) {
    throw new Error("Migration journal could not be verified; source data was not changed.");
  }

  try {
    for (const entry of journalEntries) {
      storage.setItem(entry.key, entry.replacement);
      if (storage.getItem(entry.key) !== entry.replacement) {
        throw new Error("A migrated storage value failed read-back verification.");
      }
    }
  } catch (error) {
    try {
      restoreOriginals(storage, journalEntries);
      storage.removeItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY);
    } catch {
      // Keep the journal so the next invocation can retry rollback.
    }
    throw error;
  }

  storage.removeItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY);
  if (storage.getItem(OWNER_STORAGE_MIGRATION_JOURNAL_KEY) !== null) {
    // The replacements are verified. Retaining the journal is safe: the next
    // invocation will restore the originals rather than risk partial state.
    throw new Error("Migration values were written, but the recovery journal remains. Retry to restore safely.");
  }
  return {
    migrated: true,
    changedKeys: journalEntries.length,
    recoveredPreviousTransaction: recovery.recovered
  };
}
