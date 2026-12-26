import type { Activity, Session } from "./timing.ts";

interface Credential {
  readonly id: string;
  readonly rpId: string;
  readonly createdAt: number;
}

export interface StoreOptions {
  /** A function, because reading `window.localStorage` itself can throw. */
  readonly storage: () => Storage;
  readonly accountId: string;
  readonly persist: "local" | "memory";
  /** Called once, when storage stops working and records move to memory. */
  readonly onFailure: (cause: unknown) => void;
}

export interface Store {
  /** `"malformed"` is separate from `null`: treating damage as "never set up" could reveal content. */
  readCredential(): Credential | "malformed" | null;
  writeCredential(credential: Credential): void;
  readSession(): Session;
  writeSession(session: Session): void;
  readActivity(): Activity | null;
  writeActivity(activity: Activity): void;
  clear(): void;
  /** Handles a `storage` event. Returns whether its key concerns this store; `null` means a full clear. */
  receiveChange(key: string | null): boolean;
}

type RecordName = "credential" | "session" | "activity";
const RECORD_NAMES: readonly RecordName[] = ["credential", "session", "activity"];

function parseObject(raw: string | null): Readonly<Record<string, unknown>> {
  try {
    const value: unknown = JSON.parse(raw ?? "");
    return typeof value === "object" && value !== null ? { ...value } : {};
  } catch {
    // Malformed JSON has no valid fields, so every reader rejects it.
    return {};
  }
}

const isTime = (value: unknown): value is number => Number.isFinite(value) && Number(value) >= 0;
const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

export function createStore({ storage, accountId, persist, onFailure }: StoreOptions): Store {
  const memory = new Map<RecordName, string>();
  /** Survives storage that becomes unreadable, so a lock that was on stays on. */
  let lastCredential: string | null = null;
  let failed = false;
  const keyOf = (name: RecordName) => `unlockkit:v1:${accountId}:${name}`;
  const isMemoryOnly = (name: RecordName) => persist === "memory" && name !== "credential";
  const inMemory = (name: RecordName) => failed || isMemoryOnly(name);

  function fail(cause: unknown): void {
    if (failed) return;
    for (const name of RECORD_NAMES) {
      if (inMemory(name)) continue;
      try {
        const raw = storage().getItem(keyOf(name));
        if (raw !== null) memory.set(name, raw);
      } catch {
        if (name === "credential" && lastCredential) memory.set(name, lastCredential);
      }
    }
    failed = true;
    onFailure(cause);
  }

  function read(name: RecordName): string | null {
    if (!inMemory(name)) {
      try {
        const raw = storage().getItem(keyOf(name));
        if (name === "credential") lastCredential = raw;
        return raw;
      } catch (cause) {
        fail(cause);
      }
    }
    return memory.get(name) ?? null;
  }

  function remove(name: RecordName): void {
    try {
      // Also for records kept in memory: storage can hold an older copy that would count again later.
      storage().removeItem(keyOf(name));
    } catch (cause) {
      fail(cause);
    }
    memory.delete(name);
  }

  function write(name: RecordName, value: Credential | Session | Activity): void {
    const raw = JSON.stringify(value);
    if (!inMemory(name)) {
      try {
        storage().setItem(keyOf(name), raw);
        return;
      } catch (cause) {
        fail(cause);
        // Full storage still allows removal. Without it, other tabs would keep an outdated session.
        remove(name);
      }
    }
    memory.set(name, raw);
  }

  return {
    readCredential() {
      const raw = read("credential");
      if (raw === null) return null;
      const { id, rpId, createdAt } = parseObject(raw);
      return isText(id) && isText(rpId) && isTime(createdAt)
        ? { id, rpId, createdAt }
        : "malformed";
    },
    writeCredential: (credential) => write("credential", credential),
    readSession() {
      const { verifiedAt } = parseObject(read("session"));
      return { verifiedAt: isTime(verifiedAt) ? verifiedAt : null };
    },
    writeSession(session) {
      // Removing works even when storage is full.
      if (session.verifiedAt !== null) return write("session", session);
      if (isMemoryOnly("session")) {
        try {
          // Other tabs hear about the lock only through a change in storage.
          storage().setItem(keyOf("session"), "{}");
        } catch {
          // `remove` below reports blocked storage.
        }
      }
      remove("session");
    },
    readActivity() {
      const { lastActivityAt, maxIdleGap } = parseObject(read("activity"));
      return isTime(lastActivityAt) && isTime(maxIdleGap) ? { lastActivityAt, maxIdleGap } : null;
    },
    writeActivity: (activity) => write("activity", activity),
    clear: () => RECORD_NAMES.forEach(remove),
    receiveChange(key) {
      const concerned = key === null || RECORD_NAMES.some((name) => keyOf(name) === key);
      // In memory this tab cannot see what changed, so it locks.
      if (inMemory("session") && concerned && key !== keyOf("activity")) memory.delete("session");
      return concerned;
    },
  };
}
