/**
 * Shared authorization helpers. Always use the authenticated user id,
 * never a client-supplied owner or role field.
 */

export function idsEqual(a, b) {
  if (a == null || b == null) return false;
  const left = a._id ? a._id.toString() : a.toString();
  const right = b._id ? b._id.toString() : b.toString();
  return left === right;
}

export function isOwner(resourceOwner, userId) {
  return idsEqual(resourceOwner, userId);
}

export function isActiveAccount(user) {
  return user?.accountStatus === 'active' || user?.accountStatus == null;
}

export function hasRole(user, roles) {
  if (!user?.role) return false;
  return roles.includes(user.role);
}
