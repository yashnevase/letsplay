/** Reuse the booking projection for player and walk-in reservation responses. */
export const bookingFields = {
  id: true,
  code: true,
  userId: true,
  resourceId: true,
  kind: true,
  status: true,
  startsAt: true,
  endsAt: true,
  holdExpiresAt: true,
  amountPaise: true,
  cancelledAt: true,
} as const;
