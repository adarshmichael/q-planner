// Pure invite-access helpers (zero email addresses stored in code).

export function normalizeInviteEmail(email) {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

export function hasEligibleInviteAccount(user) {
  return Boolean(user && user.emailVerified === true && normalizeInviteEmail(user.email));
}

export function isOwnerInviteRole(role) {
  return role === 'owner';
}

export function hasOwnerAccess({ inviteStatus, role }) {
  return inviteStatus === 'allowed' && isOwnerInviteRole(role);
}

/**
 * Resolves invite status from a Firestore snapshot of /allowedUsers/{lowercase-email}.
 * - If doc exists (even from persistent local cache), allow access so invited users work offline.
 * - If server authoritatively confirms doc does not exist, deny access.
 * - If cache misses and server has not responded yet, keep checking or report offline_unverified.
 */
export function resolveInviteFromSnapshot({ exists, fromCache, isOnline = true }) {
  if (exists) return 'allowed';
  if (!fromCache) return 'denied';
  return isOnline ? 'checking' : 'offline_unverified';
}

/**
 * Resolves invite status when the invite listener errors.
 * Permission denials revoke/deny access; transient offline errors preserve already-allowed sessions.
 */
export function resolveInviteFromError({ errorCode, previousStatus }) {
  if (errorCode === 'permission-denied' || errorCode === 'unauthenticated') {
    return 'denied';
  }
  return previousStatus === 'allowed' ? 'allowed' : 'offline_unverified';
}
