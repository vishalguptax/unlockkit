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
  /** Whether a `storage` event key concerns this store. `null` means everything was cleared. */
  isRecordKey(key: string | null): boolean;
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
  let failed = false;
  const keyOf = (name: RecordName) => `unlockkit:v1:${accountId}:${name}`;
  const inMemory = (name: RecordName) => failed || (persist === "memory" && name !== "credential");

  function fail(cause: unknown): void {
    if (failed) return;
    for (const name of RECORD_NAMES) {
      if (inMemory(name)) continue;
      try {
        const raw = storage().getItem(keyOf(name));
        if (raw !== null) memory.set(name, raw);
      } catch {
        // Unreadable records are absent; `onFailure` below reports the problem.
      }
    }
    failed = true;
    onFailure(cause);
  }

  function read(name: RecordName): string | null {
    if (!inMemory(name)) {
      try {
        return storage().getItem(keyOf(name));
      } catch (cause) {
        fail(cause);
      }
    }
    return memory.get(name) ?? null;
  }

  function remove(name: RecordName): void {
    if (!inMemory(name)) {
      try {
        storage().removeItem(keyOf(name));
        return;
      } catch (cause) {
        fail(cause);
      }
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
        // Full storage still allows removal. Without it, other tabs would keep an outdated session.
        remove(name);
        fail(cause);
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
    writeSession: (session) => write("session", session),
    readActivity() {
      const { lastActivityAt, maxIdleGap } = parseObject(read("activity"));
      return isTime(lastActivityAt) && isTime(maxIdleGap) ? { lastActivityAt, maxIdleGap } : null;
    },
    writeActivity: (activity) => write("activity", activity),
    clear: () => RECORD_NAMES.forEach(remove),
    isRecordKey: (key) => key === null || RECORD_NAMES.some((name) => keyOf(name) === key),
  };
}
