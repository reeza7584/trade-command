export class DatabaseError extends Error {
  constructor(message, options = {}) {
    super(message, options);
    this.name = 'DatabaseError';
  }
}

export class DatabaseUnavailableError extends DatabaseError {
  constructor(message, options = {}) {
    super(message, options);
    this.name = 'DatabaseUnavailableError';
  }
}

export function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ??
          new DatabaseError('A local database request failed.'),
      );
  });
}

/**
 * Runs async work inside an IndexedDB transaction. If the work throws, the
 * transaction is aborted so no partial writes are committed.
 */
export function runTransaction(db, storeNames, mode, work) {
  return new Promise((resolve, reject) => {
    if (!db) {
      reject(new DatabaseError('The local database connection is not open.'));
      return;
    }

    let transaction;
    try {
      transaction = db.transaction(storeNames, mode);
    } catch (error) {
      reject(
        new DatabaseError('Could not start a local database transaction.', {
          cause: error,
        }),
      );
      return;
    }

    let result;
    let workError = null;
    let settled = false;

    const settle = (callback, value) => {
      if (!settled) {
        settled = true;
        callback(value);
      }
    };

    transaction.oncomplete = () => settle(resolve, result);
    transaction.onabort = () =>
      settle(
        reject,
        workError ??
          transaction.error ??
          new DatabaseError('The local database transaction was aborted.'),
      );

    let workPromise;
    try {
      workPromise = Promise.resolve(work(transaction));
    } catch (error) {
      workError = error;
      try {
        transaction.abort();
      } catch {
        settle(reject, error);
      }
      return;
    }

    workPromise.then(
      (value) => {
        result = value;
      },
      (error) => {
        workError = error;
        try {
          transaction.abort();
        } catch {
          settle(reject, error);
        }
      },
    );
  });
}

export async function getRecord(db, storeName, key) {
  return runTransaction(db, [storeName], 'readonly', (transaction) =>
    requestToPromise(transaction.objectStore(storeName).get(key)),
  );
}

export async function getAllRecords(db, storeName) {
  return runTransaction(db, [storeName], 'readonly', (transaction) =>
    requestToPromise(transaction.objectStore(storeName).getAll()),
  );
}
