export interface Session {
  readonly verifiedAt: number | null;
}

export interface Activity {
  readonly lastActivityAt: number;
  /** Longest inactive gap since the last verification. */
  readonly maxIdleGap: number;
}

export interface Policy {
  readonly after: number | false;
  readonly maxAge: number | false;
}

export function isVerified(
  session: Session,
  activity: Activity,
  policy: Policy,
  now: number,
): boolean {
  if (session.verifiedAt === null) return false;
  // The clock moved back, so elapsed time is unknown.
  if (now < session.verifiedAt || now < activity.lastActivityAt) return false;
  const idle = Math.max(activity.maxIdleGap, now - activity.lastActivityAt);
  if (policy.after !== false && idle >= policy.after) return false;
  return policy.maxAge === false || now - session.verifiedAt < policy.maxAge;
}

export function onActivity(activity: Activity, now: number): Activity {
  return {
    lastActivityAt: Math.max(now, activity.lastActivityAt),
    maxIdleGap: Math.max(activity.maxIdleGap, now - activity.lastActivityAt),
  };
}

/** When a verified session stops satisfying the policy if no more activity happens. */
export function nextExpiry(session: Session, activity: Activity, policy: Policy): number | null {
  if (session.verifiedAt === null) return null;
  const idleEnd = policy.after === false ? Infinity : activity.lastActivityAt + policy.after;
  const ageEnd = policy.maxAge === false ? Infinity : session.verifiedAt + policy.maxAge;
  const end = Math.min(idleEnd, ageEnd);
  return end === Infinity ? null : end;
}
