import { expect, test } from "vitest";
import { UnlockError } from "./errors.ts";

test("UnlockError carries a stable code and the original cause", () => {
  const cause = new Error("from the browser");

  const error = new UnlockError("unknown", "Unlock failed", { cause });

  expect(error).toBeInstanceOf(Error);
  expect(error.name).toBe("UnlockError");
  expect(error.code).toBe("unknown");
  expect(error.message).toBe("Unlock failed");
  expect(error.cause).toBe(cause);
});
