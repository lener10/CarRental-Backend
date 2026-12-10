export const LOGIN_FAILURE_WINDOW_MS = 60 * 60 * 1000;

export function getLoginLockDurationMs(failureCount: number) {
  if (failureCount >= 15) return 60 * 60 * 1000;
  if (failureCount >= 10) return 2 * 60 * 1000;
  if (failureCount === 5) return 15 * 1000;
  return 0;
}
