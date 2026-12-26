function createDomError(message, name) {
  if (typeof DOMException === 'function') {
    return new DOMException(message, name);
  }
  const error = new Error(message);
  error.name = name;
  return error;
}

function compareKeys(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) {
    const length = Math.min(a.length, b.length);
    for (let index = 0; index < length; index += 1) {
      const result = compareKeys(a[index], b[index]);
      if (result !== 0) {
        return result;
      }
    }
    return a.length - b.length;
  }

  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }

  if (typeof a === 'string' && typeof b === 'string') {
    if (a < b) {
      return -1;
    }
    if (a > b) {
      return 1;
    }
    return 0;
  }

  const first = String(a);
  const second = String(b);
  if (first < second) {
    return -1;
  }
  if (first > second) {
    return 1;
  }
  return 0;
}

function keyToId(key) {
  if (Array.isArray(key)) {
    return `a:${JSON.stringify(key)}`;
  }
  if (typeof key === 'string') {
    return `s:${key}`;
  }
  if (typeof key === 'number') {
    return `n:${key}`;
  }
  return `o:${JSON.stringify(key)}`;
}

function valueAtKeyPath(record, keyPath) {
  if (Array.isArray(keyPath)) {
    return keyPath.map((part) => record?.[part]);
  }
  return record?.[keyPath];
}

function keyInRange(key, range) {
  if (!range) {
    return true;
  }

  if (range.lower !== undefined) {
    const comparison = compareKeys(key, range.lower);
    if (comparison < 0 || (comparison === 0 && range.lowerOpen)) {
      return false;
    }
  }

  if (range.upper !== undefined) {
    const comparison = compareKeys(key, range.upper);
    if (comparison > 0 || (comparison === 0 && range.upperOpen)) {
      return false;
    }
  }

  return true;
}

function createRequest(executor) {
  const request = {
    result: undefined,
    error: null,
    onsuccess: null,
    onerror: null,
  };

  queueMicrotask(() => {
    try {
      request.result = executor();
      request.onsuccess?.({ target: request });
    } catch (error) {
      request.error = error;
      request.onerror?.({ target: request });
    }
  });

  return request;
}

export function createFakeIndexedDB() {
  const databases = new Map();
  let failWrite = null;

  function createDatabase(name) {
    const stores = new Map();

    const db = {
      name,
      version: 0,
      createObjectStore(storeName, options = {}) {
        if (stores.has(storeName)) {
          throw createDomError(
            `Object store "${storeName}" already exists.`,
            'ConstraintError',
          );
        }
        const definition = {
          name: storeName,
          keyPath: options.keyPath,
          records: new Map(),
          indexes: new Map(),
        };
        stores.set(storeName, definition);
        return {
          createIndex(indexName, keyPath, indexOptions = {}) {
            if (definition.indexes.has(indexName)) {
              throw createDomError(
                `Index "${indexName}" already exists.`,
                'ConstraintError',
              );
            }
            definition.indexes.set(indexName, {
              name: indexName,
              keyPath,
              unique: Boolean(indexOptions.unique),
            });
          },
          deleteIndex(indexName) {
            if (!definition.indexes.has(indexName)) {
              throw createDomError(
                `Index "${indexName}" was not found.`,
                'NotFoundError',
              );
            }
            definition.indexes.delete(indexName);
          },
          get indexNames() {
            return {
              contains: (indexName) => definition.indexes.has(indexName),
              length: definition.indexes.size,
              [Symbol.iterator]: function* iterate() {
                yield* definition.indexes.keys();
              },
            };
          },
        };
      },
      transaction(storeNames, mode = 'readonly') {
        const names = Array.isArray(storeNames) ? storeNames : [storeNames];
        for (const storeName of names) {
          if (!stores.has(storeName)) {
            throw createDomError(
              `Object store "${storeName}" was not found.`,
              'NotFoundError',
            );
          }
        }

        const snapshots = new Map();
        if (mode === 'readwrite') {
          for (const storeName of names) {
            const definition = stores.get(storeName);
            snapshots.set(
              storeName,
              new Map(
                [...definition.records.entries()].map(([key, record]) => [
                  key,
                  structuredClone(record),
                ]),
              ),
            );
          }
        }

        let state = 'active';

        const restoreSnapshots = () => {
          for (const [storeName, snapshot] of snapshots) {
            const definition = stores.get(storeName);
            definition.records = new Map(
              [...snapshot.entries()].map(([key, record]) => [
                key,
                structuredClone(record),
              ]),
            );
          }
        };

        const transaction = {
          mode,
          error: null,
          oncomplete: null,
          onabort: null,
          onerror: null,
          objectStore(storeName) {
            if (!names.includes(storeName)) {
              throw createDomError(
                `Object store "${storeName}" is not part of this transaction.`,
                'NotFoundError',
              );
            }

            const definition = stores.get(storeName);

            const createStoreRequest = (operation, record) =>
              createRequest(() => {
                if (state !== 'active') {
                  throw createDomError(
                    'The transaction is no longer active.',
                    'TransactionInactiveError',
                  );
                }
                if (mode !== 'readwrite') {
                  throw createDomError(
                    'The transaction is read-only.',
                    'ReadOnlyError',
                  );
                }
                if (failWrite) {
                  const injected = failWrite({
                    store: storeName,
                    operation,
                    record,
                  });
                  if (injected) {
                    throw injected;
                  }
                }

                if (record === null || typeof record !== 'object') {
                  throw createDomError(
                    'Stored values must be objects.',
                    'DataError',
                  );
                }

                const key = valueAtKeyPath(record, definition.keyPath);
                if (key === undefined) {
                  throw createDomError(
                    'Record is missing its key path.',
                    'DataError',
                  );
                }
                const id = keyToId(key);

                if (operation === 'add' && definition.records.has(id)) {
                  throw createDomError(
                    `A record with key "${id}" already exists.`,
                    'ConstraintError',
                  );
                }

                for (const index of definition.indexes.values()) {
                  if (!index.unique) {
                    continue;
                  }
                  const indexKey = valueAtKeyPath(record, index.keyPath);
                  if (indexKey === undefined) {
                    continue;
                  }
                  const indexId = keyToId(indexKey);
                  for (const [existingId, existingRecord] of definition.records) {
                    if (operation === 'put' && existingId === id) {
                      continue;
                    }
                    const existingIndexKey = valueAtKeyPath(
                      existingRecord,
                      index.keyPath,
                    );
                    if (
                      existingIndexKey !== undefined &&
                      keyToId(existingIndexKey) === indexId
                    ) {
                      throw createDomError(
                        `Unique index "${index.name}" already has this key.`,
                        'ConstraintError',
                      );
                    }
                  }
                }

                definition.records.set(id, structuredClone(record));
                return key;
              });

            return {
              get indexNames() {
                return {
                  contains: (indexName) => definition.indexes.has(indexName),
                  length: definition.indexes.size,
                  [Symbol.iterator]: function* iterate() {
                    yield* definition.indexes.keys();
                  },
                };
              },
              createIndex(indexName, keyPath, indexOptions = {}) {
                if (definition.indexes.has(indexName)) {
                  throw createDomError(
                    `Index "${indexName}" already exists.`,
                    'ConstraintError',
                  );
                }
                definition.indexes.set(indexName, {
                  name: indexName,
                  keyPath,
                  unique: Boolean(indexOptions.unique),
                });
              },
              deleteIndex(indexName) {
                if (!definition.indexes.has(indexName)) {
                  throw createDomError(
                    `Index "${indexName}" was not found.`,
                    'NotFoundError',
                  );
                }
                definition.indexes.delete(indexName);
              },
              get(key) {
                return createRequest(() => {
                  const record = definition.records.get(keyToId(key));
                  return record === undefined
                    ? undefined
                    : structuredClone(record);
                });
              },
              getAll(range) {
                return createRequest(() => {
                  const entries = [...definition.records.values()]
                    .map((record) => ({
                      key: valueAtKeyPath(record, definition.keyPath),
                      record,
                    }))
                    .filter(({ key }) => keyInRange(key, range))
                    .sort((first, second) => compareKeys(first.key, second.key));
                  return entries.map(({ record }) => structuredClone(record));
                });
              },
              add(record) {
                return createStoreRequest('add', record);
              },
              put(record) {
                return createStoreRequest('put', record);
              },
              delete(key) {
                return createRequest(() => {
                  if (state !== 'active') {
                    throw createDomError(
                      'The transaction is no longer active.',
                      'TransactionInactiveError',
                    );
                  }
                  if (mode !== 'readwrite') {
                    throw createDomError(
                      'The transaction is read-only.',
                      'ReadOnlyError',
                    );
                  }
                  if (failWrite) {
                    const injected = failWrite({
                      store: storeName,
                      operation: 'delete',
                      key,
                    });
                    if (injected) {
                      throw injected;
                    }
                  }
                  definition.records.delete(keyToId(key));
                  return undefined;
                });
              },
              clear() {
                return createRequest(() => {
                  if (state !== 'active') {
                    throw createDomError(
                      'The transaction is no longer active.',
                      'TransactionInactiveError',
                    );
                  }
                  if (mode !== 'readwrite') {
                    throw createDomError(
                      'The transaction is read-only.',
                      'ReadOnlyError',
                    );
                  }
                  definition.records.clear();
                  return undefined;
                });
              },
              count() {
                return createRequest(() => definition.records.size);
              },
              index(indexName) {
                const index = definition.indexes.get(indexName);
                if (!index) {
                  throw createDomError(
                    `Index "${indexName}" was not found.`,
                    'NotFoundError',
                  );
                }

                const indexEntries = () => {
                  const entries = [];
                  for (const record of definition.records.values()) {
                    const indexKey = valueAtKeyPath(record, index.keyPath);
                    if (indexKey === undefined) {
                      continue;
                    }
                    entries.push({
                      indexKey,
                      primaryKey: valueAtKeyPath(record, definition.keyPath),
                      record,
                    });
                  }
                  return entries;
                };

                return {
                  get(key) {
                    return createRequest(() => {
                      const match = indexEntries().find(
                        (entry) => compareKeys(entry.indexKey, key) === 0,
                      );
                      return match === undefined
                        ? undefined
                        : structuredClone(match.record);
                    });
                  },
                  getAll(range) {
                    return createRequest(() =>
                      indexEntries()
                        .filter((entry) => keyInRange(entry.indexKey, range))
                        .sort((first, second) => {
                          const indexComparison = compareKeys(
                            first.indexKey,
                            second.indexKey,
                          );
                          if (indexComparison !== 0) {
                            return indexComparison;
                          }
                          return compareKeys(
                            first.primaryKey,
                            second.primaryKey,
                          );
                        })
                        .map((entry) => structuredClone(entry.record)),
                    );
                  },
                };
              },
            };
          },
          abort() {
            if (state !== 'active') {
              return;
            }
            state = 'aborted';
            clearTimeout(commitTimer);
            restoreSnapshots();
            transaction.error = createDomError(
              'The transaction was aborted.',
              'AbortError',
            );
            queueMicrotask(() => transaction.onabort?.({ target: transaction }));
          },
        };

        const commitTimer = setTimeout(() => {
          if (state === 'active') {
            state = 'finished';
            transaction.oncomplete?.({ target: transaction });
          }
        }, 0);

        return transaction;
      },
      close() {},
    };

    return db;
  }

  const factory = {
    open(name, version = 1) {
      const request = {
        result: undefined,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };

      queueMicrotask(() => {
        try {
          const existing = databases.get(name);
          const oldVersion = existing?.version ?? 0;
          const db = existing ?? createDatabase(name);

          if (!existing) {
            databases.set(name, db);
          }

          if (version > oldVersion) {
            db.version = version;
            request.result = db;
            request.onupgradeneeded?.({
              oldVersion,
              newVersion: version,
              target: request,
            });
          } else {
            db.version = version;
            request.result = db;
          }

          request.onsuccess?.({ target: request });
        } catch (error) {
          request.error = error;
          request.onerror?.({ target: request });
        }
      });

      return request;
    },
    setFailWrite(handler) {
      failWrite = handler;
    },
  };

  return factory;
}

if (typeof globalThis.IDBKeyRange === 'undefined') {
  globalThis.IDBKeyRange = {
    bound(lower, upper, options = {}) {
      return {
        lower,
        upper,
        lowerOpen: Boolean(options.lowerOpen),
        upperOpen: Boolean(options.upperOpen),
      };
    },
  };
}
