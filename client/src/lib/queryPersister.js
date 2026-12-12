import { del, get, set } from "idb-keyval";

export const DEFAULT_PERSIST_KEY = "habitflow-react-query-cache";

export function createIDBPersister(idbValidKey = DEFAULT_PERSIST_KEY) {
  return {
    persistClient: async (client) => {
      try {
        await set(idbValidKey, client);
      } catch {
        // Ignore storage errors in environments without IndexedDB or restricted storage
      }
    },
    restoreClient: async () => {
      try {
        return await get(idbValidKey);
      } catch {
        return undefined;
      }
    },
    removeClient: async () => {
      try {
        await del(idbValidKey);
      } catch {
        // Ignore storage errors
      }
    },
  };
}
