import { describe, expect, test, vi } from "vitest";
import { createStore, type StoreOptions } from "./store.ts";

const PREFIX = "unlockkit:v1:default";
const credential = { id: "abc", rpId: "example.com", createdAt: 1 };

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

function setup(options: Partial<StoreOptions> = {}, storage = memoryStorage()) {
  const onFailure = vi.fn();
  const create = (overrides: Partial<StoreOptions> = {}) =>
    createStore({
      storage: () => storage,
      accountId: "default",
      persist: "local",
      onFailure,
      ...options,
      ...overrides,
    });
  return { storage, onFailure, create, store: create() };
}

describe("records", () => {
  test("start empty", () => {
    const { store } = setup();

    expect(store.readCredential()).toBeNull();
    expect(store.readSession()).toEqual({ verifiedAt: null });
    expect(store.readActivity()).toBeNull();
  });

  test("are shared with another store on the same storage", () => {
    const { store, create } = setup();
    store.writeCredential(credential);
    store.writeActivity({ lastActivityAt: 5, maxIdleGap: 2 });
    store.writeSession({ verifiedAt: 5 });

    const other = create();
    expect(other.readCredential()).toEqual(credential);
    expect(other.readActivity()).toEqual({ lastActivityAt: 5, maxIdleGap: 2 });
    expect(other.readSession()).toEqual({ verifiedAt: 5 });
  });

  test("are separate for each account", () => {
    const { store, create } = setup();
    store.writeCredential(credential);
    store.writeSession({ verifiedAt: 5 });

    const other = create({ accountId: "someone-else" });
    expect(other.readCredential()).toBeNull();
    expect(other.readSession()).toEqual({ verifiedAt: null });
  });

  test("clear removes every record of this account only", () => {
    const { store, create, storage } = setup();
    const other = create({ accountId: "someone-else" });
    other.writeCredential(credential);
    store.writeCredential(credential);
    store.writeActivity({ lastActivityAt: 5, maxIdleGap: 0 });
    store.writeSession({ verifiedAt: 5 });

    store.clear();

    expect(storage.length).toBe(1);
    expect(other.readCredential()).toEqual(credential);
  });
});

describe("malformed data", () => {
  const broken = ["", "{", "null", "[]", "1", "{}", '"text"'];

  test.each([
    ...broken,
    '{"id":"","rpId":"example.com","createdAt":1}',
    '{"id":"abc","rpId":5,"createdAt":1}',
    '{"id":"abc","rpId":"example.com","createdAt":"1"}',
  ])("a credential of %s is malformed, not absent", (raw) => {
    const { store, storage } = setup();
    storage.setItem(`${PREFIX}:credential`, raw);

    expect(store.readCredential()).toBe("malformed");
  });

  test.each([...broken, '{"verifiedAt":"5"}', '{"verifiedAt":1e999}'])(
    "a session of %s means not verified",
    (raw) => {
      const { store, storage } = setup();
      storage.setItem(`${PREFIX}:session`, raw);

      expect(store.readSession()).toEqual({ verifiedAt: null });
    },
  );

  test.each([
    ...broken,
    '{"lastActivityAt":5}',
    '{"lastActivityAt":5,"maxIdleGap":-1}',
    '{"lastActivityAt":"5","maxIdleGap":0}',
  ])("activity of %s is absent", (raw) => {
    const { store, storage } = setup();
    storage.setItem(`${PREFIX}:activity`, raw);

    expect(store.readActivity()).toBeNull();
  });
});

describe('persist: "memory"', () => {
  test("keeps only the credential in storage", () => {
    const { store, storage, create } = setup({ persist: "memory" });
    store.writeCredential(credential);
    store.writeActivity({ lastActivityAt: 5, maxIdleGap: 0 });
    store.writeSession({ verifiedAt: 5 });

    expect(store.readSession()).toEqual({ verifiedAt: 5 });
    expect(storage.length).toBe(1);
    expect(create().readSession()).toEqual({ verifiedAt: null });
    expect(create().readCredential()).toEqual(credential);
  });
});

describe("storage failures", () => {
  test("blocked storage falls back to memory and reports once", () => {
    const cause = new DOMException("denied", "SecurityError");
    const { store, onFailure } = setup({
      storage: () => {
        throw cause;
      },
    });

    expect(store.readCredential()).toBeNull();
    store.writeCredential(credential);
    store.writeSession({ verifiedAt: 5 });

    expect(store.readCredential()).toEqual(credential);
    expect(store.readSession()).toEqual({ verifiedAt: 5 });
    expect(onFailure).toHaveBeenCalledExactlyOnceWith(cause);
  });

  test("a lock that cannot be written never leaves the old session behind", () => {
    const { store, storage, create, onFailure } = setup();
    store.writeCredential(credential);
    store.writeSession({ verifiedAt: 5 });
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    store.writeSession({ verifiedAt: null });

    expect(store.readSession()).toEqual({ verifiedAt: null });
    expect(create().readSession()).toEqual({ verifiedAt: null });
    expect(store.readCredential()).toEqual(credential);
    expect(onFailure).not.toHaveBeenCalled();
  });

  test("a full storage reports the write error and drops the outdated record", () => {
    const { store, storage, create, onFailure } = setup();
    store.writeSession({ verifiedAt: 5 });
    const cause = new DOMException("full", "QuotaExceededError");
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw cause;
    });
    store.writeSession({ verifiedAt: 9 });

    expect(store.readSession()).toEqual({ verifiedAt: 9 });
    expect(create().readSession()).toEqual({ verifiedAt: null });
    expect(onFailure).toHaveBeenCalledExactlyOnceWith(cause);
  });

  test("records written before a failure are kept", () => {
    const { store, storage } = setup();
    store.writeCredential(credential);
    store.writeSession({ verifiedAt: 5 });
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    store.writeActivity({ lastActivityAt: 6, maxIdleGap: 1 });

    expect(store.readCredential()).toEqual(credential);
    expect(store.readSession()).toEqual({ verifiedAt: 5 });
    expect(store.readActivity()).toEqual({ lastActivityAt: 6, maxIdleGap: 1 });
  });

  test("locking and clearing do not report blocked storage again", () => {
    const { store, onFailure } = setup({
      storage: () => {
        throw new DOMException("denied", "SecurityError");
      },
    });
    store.writeSession({ verifiedAt: 5 });
    store.writeSession({ verifiedAt: null });
    store.clear();

    expect(onFailure).toHaveBeenCalledOnce();
  });

  test("after a failure, locking and clearing still reach storage", () => {
    const { store, storage, create } = setup();
    store.writeCredential(credential);
    vi.spyOn(storage, "setItem").mockImplementationOnce(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    store.writeActivity({ lastActivityAt: 1, maxIdleGap: 0 });
    const other = create();
    other.writeSession({ verifiedAt: 5 });

    store.writeSession({ verifiedAt: null });
    expect(other.readSession()).toEqual({ verifiedAt: null });
    store.clear();
    expect(other.readCredential()).toBeNull();
  });

  test("clear still empties memory when storage refuses", () => {
    const { store, storage } = setup();
    store.writeSession({ verifiedAt: 5 });
    vi.spyOn(storage, "removeItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });

    store.clear();

    expect(store.readSession()).toEqual({ verifiedAt: null });
  });
});

describe("a change from another tab, after storage failed", () => {
  function failedStore() {
    const { store, storage } = setup();
    vi.spyOn(storage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    store.writeSession({ verifiedAt: 5 });
    return store;
  }

  test.each([
    ["a full clear", null],
    ["the session", `${PREFIX}:session`],
    ["the credential", `${PREFIX}:credential`],
  ])("ends the session after %s changed", (_name, key) => {
    const store = failedStore();
    store.receiveChange(key);

    expect(store.readSession()).toEqual({ verifiedAt: null });
  });

  test.each([
    ["activity", `${PREFIX}:activity`],
    ["another account", "unlockkit:v1:other:session"],
  ])("keeps the session after a change of %s", (_name, key) => {
    const store = failedStore();
    store.receiveChange(key);

    expect(store.readSession()).toEqual({ verifiedAt: 5 });
  });
});

describe("storage that becomes unreadable", () => {
  const block = (storage: Storage) =>
    vi.spyOn(storage, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });

  test("keeps the credential that was read last", () => {
    const { store, storage } = setup();
    store.writeCredential(credential);
    store.readCredential();
    store.writeSession({ verifiedAt: 5 });
    store.readSession();
    block(storage);

    expect(store.readCredential()).toEqual(credential);
  });

  test("does not bring back a credential that another tab removed", () => {
    const { store, storage, create } = setup();
    store.writeCredential(credential);
    store.readCredential();
    create().clear();
    expect(store.readCredential()).toBeNull();
    block(storage);

    expect(store.readCredential()).toBeNull();
  });
});

test("receiveChange recognises this account's keys and a full clear", () => {
  const { store } = setup();

  expect(store.receiveChange(`${PREFIX}:session`)).toBe(true);
  expect(store.receiveChange(null)).toBe(true);
  expect(store.receiveChange("unlockkit:v1:other:session")).toBe(false);
  expect(store.receiveChange("theme")).toBe(false);
});
