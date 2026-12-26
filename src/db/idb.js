import { migrateDatabaseData } from './migrations.js';
import { DB_NAME, DB_VERSION, upgradeSchema } from './schema.js';
import {
  DatabaseError,
  DatabaseUnavailableError,
  getAllRecords,
  getRecord,
  requestToPromise,
  runTransaction,
} from './transaction.js';

export {
  DatabaseError,
  DatabaseUnavailableError,
  getAllRecords,
  getRecord,
  requestToPromise,
  runTransaction,
};

/**
 * Opens the TRADE COMMAND IndexedDB database and runs schema migrations.
 * Resolves with an open IDBDatabase connection after any data backfill for the
 * current schema version has completed.
 */
export function openDatabase({
  name = DB_NAME,
  version = DB_VERSION,
  factory = globalThis.indexedDB,
  onVersionChange,
  migrate = true,
} = {}) {
  if (!factory || typeof factory.open !== 'function') {
    return Promise.reject(
      new DatabaseUnavailableError(
        'This browser does not provide IndexedDB, so local data cannot be saved.',
      ),
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let request;

    const fail = (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    };

    try {
      request = factory.open(name, version);
    } catch (error) {
      reject(
        new DatabaseError('Could not open local storage.', { cause: error }),
      );
      return;
    }

    request.onupgradeneeded = (event) => {
      try {
        upgradeSchema(request.result, event.oldVersion, request.transaction);
      } catch (error) {
        fail(
          new DatabaseError('Could not prepare local storage.', {
            cause: error,
          }),
        );
        try {
          request.transaction?.abort();
        } catch {
          // The transaction may already be inactive.
        }
      }
    };

    request.onblocked = () => {
      fail(
        new DatabaseError(
          'Local storage is open in another TRADE COMMAND tab. Close other tabs and reload.',
        ),
      );
    };

    request.onerror = () => {
      fail(
        new DatabaseError('Could not open local storage.', {
          cause: request.error,
        }),
      );
    };

    request.onsuccess = () => {
      if (settled) {
        request.result?.close();
        return;
      }

      const db = request.result;
      db.onversionchange = () => {
        db.close();
        if (typeof onVersionChange === 'function') {
          onVersionChange();
        }
      };

      const finish = () => {
        if (!settled) {
          settled = true;
          resolve(db);
        }
      };

      if (!migrate) {
        finish();
        return;
      }

      migrateDatabaseData(db)
        .then(finish)
        .catch((error) => {
          try {
            db.close();
          } catch {
            // Ignore close errors during failed migration.
          }
          fail(
            new DatabaseError(
              'Could not migrate local data to the latest version.',
              { cause: error },
            ),
          );
        });
    };
  });
}
