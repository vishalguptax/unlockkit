import { describe, expect, test } from "vitest";
import { type Duration, parseDuration } from "./duration.ts";

describe("parseDuration", () => {
  test.each<[Duration, number]>([
    [5_000, 5_000],
    ["5s", 5_000],
    ["30s", 30_000],
    ["5m", 300_000],
    ["1.5h", 5_400_000],
  ])("reads %s as %i ms", (input, expected) => {
    expect(parseDuration(input, "after")).toBe(expected);
  });

  test.each([4_999, 0, -60_000, "4s"])("rejects %s because it is under 5 seconds", (input) => {
    expect(() => parseDuration(input as Duration, "after")).toThrow(/`after`.*at least 5 seconds/);
  });

  test.each([Number.NaN, Number.POSITIVE_INFINITY, "", "5", "5 m", "-5m", "5d", "1e3s", null, {}])(
    "rejects %s because it is not a duration",
    (input) => {
      expect(() => parseDuration(input as Duration, "maxAge")).toThrow(/`maxAge`.*"30s"/);
    },
  );
});
