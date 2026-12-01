# EXPLAIN · slot-grid

Local PostgreSQL 18.1 with demo seed and synthetic test fixtures. These plans describe the measured fixture workload.

## Statement 1

```sql
-- Read resource configuration and occupied coordinates in a single round trip.
SELECT r.id, r.slot_minutes, r.opens_at_minutes, r.closes_at_minutes,
       r.base_price_paise, r.peak_price_paise, r.peak_starts_at_minutes, r.peak_ends_at_minutes,
       s.slot_start, b.status, b.hold_expires_at
FROM resources r
JOIN venues v ON v.id = r.venue_id
JOIN cities c ON c.id = v.city_id
LEFT JOIN booking_slots s ON s.resource_id = r.id AND s.slot_start >= $1 AND s.slot_start < $2
LEFT JOIN bookings b ON b.id = s.booking_id AND b.resource_id = s.resource_id
WHERE r.id = $3 AND r.is_active = TRUE AND v.status = 'approved'
  AND v.deleted_at IS NULL AND c.is_active = TRUE
ORDER BY s.slot_start

```

```text
Sort  (cost=45.28..45.28 rows=1 width=108) (actual time=0.179..0.180 rows=1.00 loops=1)
  Sort Key: s.slot_start
  Sort Method: quicksort  Memory: 25kB
  Buffers: shared hit=6
  ->  Nested Loop  (cost=0.59..45.27 rows=1 width=108) (actual time=0.166..0.168 rows=1.00 loops=1)
        Buffers: shared hit=6
        ->  Nested Loop  (cost=0.44..37.04 rows=1 width=140) (actual time=0.150..0.151 rows=1.00 loops=1)
              Join Filter: (r.venue_id = v.id)
              Rows Removed by Join Filter: 4
              Buffers: shared hit=4
              ->  Nested Loop Left Join  (cost=0.44..24.52 rows=1 width=140) (actual time=0.112..0.113 rows=1.00 loops=1)
                    Buffers: shared hit=3
                    ->  Index Scan using resources_pkey on resources r  (cost=0.15..8.17 rows=1 width=92) (actual time=0.090..0.090 rows=1.00 loops=1)
                          Index Cond: (id = '01M8SCFYR82CTGX172FZDYDW0H'::text)
                          Filter: is_active
                          Index Searches: 1
                          Buffers: shared hit=2
                    ->  Nested Loop Left Join  (cost=0.29..16.35 rows=1 width=80) (actual time=0.019..0.019 rows=0.00 loops=1)
                          Join Filter: (b.id = s.booking_id)
                          Buffers: shared hit=1
                          ->  Index Scan using uq_booking_slots_resource_id_slot_start on booking_slots s  (cost=0.15..8.17 rows=1 width=72) (actual time=0.018..0.018 rows=0.00 loops=1)
                                Index Cond: ((resource_id = '01M8SCFYR82CTGX172FZDYDW0H'::text) AND (slot_start >= '2099-02-01 05:30:00+05:30'::timestamp with time zone) AND (slot_start < '2099-02-02 05:30:00+05:30'::timestamp with time zone))
                                Index Searches: 1
                                Buffers: shared hit=1
                          ->  Index Scan using idx_bookings_resource_id_starts_at on bookings b  (cost=0.14..8.16 rows=1 width=104) (never executed)
                                Index Cond: (resource_id = '01M8SCFYR82CTGX172FZDYDW0H'::text)
                                Index Searches: 0
              ->  Seq Scan on venues v  (cost=0.00..12.50 rows=1 width=64) (actual time=0.033..0.037 rows=5.00 loops=1)
                    Filter: ((deleted_at IS NULL) AND (status = 'approved'::text))
                    Rows Removed by Filter: 3
                    Buffers: shared hit=1
        ->  Index Scan using cities_pkey on cities c  (cost=0.15..8.17 rows=1 width=32) (actual time=0.013..0.013 rows=1.00 loops=1)
              Index Cond: (id = v.city_id)
              Filter: is_active
              Index Searches: 1
              Buffers: shared hit=2
Planning Time: 0.759 ms
Execution Time: 0.276 ms
```
