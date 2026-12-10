import { getLoginAttemptKey } from "./login-attempt-key";

describe("login attempt key", () => {
  const secret = "test-secret";

  it("uses the same key for every identifier belonging to one account", () => {
    const byEmail = getLoginAttemptKey(
      secret,
      "user@example.com",
      "user-a",
    );
    const byUsername = getLoginAttemptKey(secret, "user-a", "user-a");

    expect(byEmail).toBe(byUsername);
  });

  it("uses different keys for separate accounts", () => {
    const accountA = getLoginAttemptKey(
      secret,
      "user-a@example.com",
      "user-a",
    );
    const accountB = getLoginAttemptKey(
      secret,
      "user-b@example.com",
      "user-b",
    );

    expect(accountA).not.toBe(accountB);
  });
});
