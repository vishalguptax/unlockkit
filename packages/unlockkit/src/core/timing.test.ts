import { describe, expect, test } from "vitest";
import { type Activity, isVerified, nextExpiry, onActivity, type Policy } from "./timing.ts";

const MINUTE = 60_000;
const START = 1_000_000;
const session = { verifiedAt: START };
const fresh: Activity = { lastActivityAt: START, maxIdleGap: 0 };
const policy = (after: number | false, maxAge: number | false = false): Policy => ({
  after,
  maxAge,
});

describe("isVerified", () => {
  test("is false without a verification", () => {
    expect(isVerified({ verifiedAt: null }, fresh, policy(false), START)).toBe(false);
  });

  test("locks at exactly `after`, and not one millisecond before", () => {
    expect(isVerified(session, fresh, policy(MINUTE), START + MINUTE - 1)).toBe(true);
    expect(isVerified(session, fresh, policy(MINUTE), START + MINUTE)).toBe(false);
  });

  test("keeps a short lock closed when activity resumes, while a longer one stays open", () => {
    const resumedAt = START + 2 * MINUTE;
    const resumed = onActivity(fresh, resumedAt);

    expect(isVerified(session, resumed, policy(MINUTE), resumedAt)).toBe(false);
    expect(isVerified(session, resumed, policy(5 * MINUTE), resumedAt)).toBe(true);
  });

  test("keeps the longest gap when later activity is frequent", () => {
    let activity = onActivity(fresh, START + 2 * MINUTE);
    activity = onActivity(activity, START + 2 * MINUTE + 1_000);

    expect(isVerified(session, activity, policy(MINUTE), START + 2 * MINUTE + 1_000)).toBe(false);
  });

  test("expires at exactly `maxAge` despite constant activity", () => {
    let activity = fresh;
    for (let now = START; now < START + 10 * MINUTE; now += 1_000) {
      activity = onActivity(activity, now);
    }

    const end = START + 10 * MINUTE;
    expect(isVerified(session, activity, policy(MINUTE, 10 * MINUTE), end - 1)).toBe(true);
    expect(isVerified(session, activity, policy(MINUTE, 10 * MINUTE), end)).toBe(false);
  });

  test("never expires by itself when both limits are off", () => {
    expect(isVerified(session, fresh, policy(false), START + 1_000 * MINUTE)).toBe(true);
  });

  test("locks when the clock moved behind the verification or the last activity", () => {
    const later: Activity = { lastActivityAt: START + MINUTE, maxIdleGap: 0 };

    expect(isVerified(session, fresh, policy(false), START - 1)).toBe(false);
    expect(isVerified(session, later, policy(false), START + MINUTE - 1)).toBe(false);
  });
});

describe("onActivity", () => {
  test("does not move the last activity back or shrink the gap when the clock moves back", () => {
    const activity: Activity = { lastActivityAt: START, maxIdleGap: 500 };

    expect(onActivity(activity, START - MINUTE)).toEqual(activity);
  });
});

describe("nextExpiry", () => {
  test.each<[string, Policy, number | null]>([
    ["idle limit", policy(MINUTE), START + MINUTE],
    ["age limit", policy(false, 3 * MINUTE), START + 3 * MINUTE],
    ["the earlier of both limits", policy(5 * MINUTE, 3 * MINUTE), START + 3 * MINUTE],
    ["no limit", policy(false), null],
  ])("returns the time for %s", (_name, limits, expected) => {
    expect(nextExpiry(session, fresh, limits)).toBe(expected);
  });

  test("returns null without a verification", () => {
    expect(nextExpiry({ verifiedAt: null }, fresh, policy(MINUTE))).toBeNull();
  });
});
