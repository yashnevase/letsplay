-- Read resource configuration and occupied coordinates in a single round trip.
SELECT r.id, r.slot_minutes, r.opens_at_minutes, r.closes_at_minutes,
       r.base_price_paise, r.peak_price_paise, r.peak_starts_at_minutes, r.peak_ends_at_minutes,
       s.slot_start, b.status, b.hold_expires_at
FROM resources r
JOIN venues v ON v.id = r.venue_id
JOIN cities c ON c.id = v.city_id
LEFT JOIN booking_slots s ON s.resource_id = r.id AND s.slot_start >= ? AND s.slot_start < ?
LEFT JOIN bookings b ON b.id = s.booking_id AND b.resource_id = s.resource_id
WHERE r.id = ? AND r.is_active = TRUE AND v.status = 'approved'
  AND v.deleted_at IS NULL AND c.is_active = TRUE
ORDER BY s.slot_start
