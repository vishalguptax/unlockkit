/** What engines on one page tell each other. `storage` events reach only other pages. */
export interface PeerMessage {
  readonly sender: object;
  readonly accountId: string;
  readonly change: "unlock" | "lock" | "reset";
}

const PEER_EVENT = "unlockkit:lock";

const ACTIVITY_EVENTS = [
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "touchstart",
  "scroll",
] as const;
const PASSIVE_CAPTURE = { capture: true, passive: true } as const;

interface PageHandlers {
  onActivity(): void;
  /** The page may have been asleep, so timers may not have run. */
  onReturn(): void;
  onStorage(event: StorageEvent): void;
  onVisibility(): void;
  onPeer(message: PeerMessage): void;
}

export interface PageEvents {
  listen(active: boolean): void;
  tellPeers(message: PeerMessage): void;
}

/** Every event that the engine follows, in one place, so that none is left behind. */
export function createPageEvents(
  window: Window & typeof globalThis,
  { onActivity, onReturn, onStorage, onVisibility, onPeer }: PageHandlers,
): PageEvents {
  const { document } = window;
  const handlePeer = (event: Event) => onPeer((event as CustomEvent<PeerMessage>).detail);
  let listening = false;

  return {
    listen(active) {
      if (active === listening) return;
      listening = active;
      const method = active ? "addEventListener" : "removeEventListener";
      for (const name of ACTIVITY_EVENTS) window[method](name, onActivity, PASSIVE_CAPTURE);
      window[method]("focus", onReturn);
      window[method]("pageshow", onReturn);
      window[method]("storage", onStorage as EventListener);
      window[method](PEER_EVENT, handlePeer);
      document[method]("visibilitychange", onVisibility);
    },
    tellPeers(message) {
      window.dispatchEvent(new CustomEvent(PEER_EVENT, { detail: message }));
    },
  };
}
