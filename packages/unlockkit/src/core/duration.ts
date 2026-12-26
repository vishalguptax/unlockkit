export type Duration = number | `${number}s` | `${number}m` | `${number}h`;

const UNIT_MS: Readonly<Record<string, number>> = { s: 1_000, m: 60_000, h: 3_600_000 };
const MINIMUM_MS = 5_000;

function toMilliseconds(value: unknown): number {
  if (typeof value === "number") return value;
  const [, amount, unit = ""] = /^(\d+(?:\.\d+)?)([smh])$/.exec(String(value)) ?? [];
  return Number(amount) * (UNIT_MS[unit] ?? Number.NaN);
}

export function parseDuration(value: Duration, option: string): number {
  const ms = toMilliseconds(value);
  if (!Number.isFinite(ms)) {
    throw new TypeError(
      `\`${option}\` must be milliseconds or a string such as "30s", "5m" or "1h". Received: ${String(value)}`,
    );
  }
  if (ms < MINIMUM_MS) {
    throw new RangeError(`\`${option}\` must be at least 5 seconds. Received: ${String(value)}`);
  }
  return ms;
}
