import { createHmac } from "node:crypto";

export function getLoginAttemptKey(
  secret: string,
  identifier: string,
  userId?: string,
) {
  const scope = userId ? "user" : "identifier";
  const value = userId ?? identifier;

  return createHmac("sha256", secret)
    .update(scope)
    .update("\0")
    .update(value)
    .digest("hex");
}
