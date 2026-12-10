import { getLoginLockDurationMs } from "./login-lockout-policy";

describe("login lockout policy", () => {
  it.each([
    [4, 0],
    [5, 15_000],
    [6, 0],
    [9, 0],
    [10, 120_000],
    [14, 120_000],
    [15, 3_600_000],
  ])("locks for %i attempts", (failureCount, expectedDuration) => {
    expect(getLoginLockDurationMs(failureCount)).toBe(expectedDuration);
  });
});
