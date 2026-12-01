# EXPLAIN · venue-search

Local PostgreSQL 18.1 with demo seed and synthetic test fixtures. These plans describe the measured fixture workload.

## Statement 1

```sql
SELECT "public"."venues"."id", "public"."venues"."name", "public"."venues"."slug", "public"."venues"."address", "public"."venues"."cover_url", "public"."venues"."rating_avg", "public"."venues"."rating_count", "public"."venues"."city_id", COALESCE("aggr_selection_0_Resource"."_aggr_count_resources", 0) AS "_aggr_count_resources" FROM "public"."venues" LEFT JOIN (SELECT "public"."resources"."venue_id", COUNT(*) AS "_aggr_count_resources" FROM "public"."resources" WHERE "public"."resources"."is_active" = $1 GROUP BY "public"."resources"."venue_id") AS "aggr_selection_0_Resource" ON ("public"."venues"."id" = "aggr_selection_0_Resource"."venue_id") LEFT JOIN "public"."cities" AS "j0" ON ("j0"."id") = ("public"."venues"."city_id") WHERE ("public"."venues"."status" = $2 AND "public"."venues"."deleted_at" IS NULL AND ("j0"."is_active" = $3 AND "j0"."slug" = $4 AND ("j0"."id" IS NOT NULL)) AND EXISTS(SELECT "t1"."venue_id" FROM "public"."resources" AS "t1" LEFT JOIN "public"."sports" AS "j2" ON ("j2"."id") = ("t1"."sport_id") WHERE ("t1"."is_active" = $5 AND ("j2"."slug" = $6 AND ("j2"."id" IS NOT NULL)) AND ("public"."venues"."id") = ("t1"."venue_id") AND "t1"."venue_id" IS NOT NULL)) AND ("public"."venues"."name" ILIKE $7 OR "public"."venues"."address" ILIKE $8)) ORDER BY "public"."venues"."rating_avg" DESC, "public"."venues"."id" DESC LIMIT $9 OFFSET $10
```

```text
Limit  (cost=44.08..44.08 rows=1 width=212) (actual time=0.319..0.324 rows=2.00 loops=1)
  Buffers: shared hit=11
  ->  Sort  (cost=44.08..44.08 rows=1 width=212) (actual time=0.316..0.320 rows=2.00 loops=1)
        Sort Key: venues.rating_avg DESC, venues.id DESC
        Sort Method: quicksort  Memory: 25kB
        Buffers: shared hit=11
        ->  Nested Loop Semi Join  (cost=35.05..44.07 rows=1 width=212) (actual time=0.269..0.296 rows=2.00 loops=1)
              Buffers: shared hit=11
              ->  Hash Right Join  (cost=30.73..34.09 rows=1 width=212) (actual time=0.206..0.219 rows=2.00 loops=1)
                    Hash Cond: (resources.venue_id = venues.id)
                    Buffers: shared hit=5
                    ->  HashAggregate  (cost=14.38..15.79 rows=141 width=40) (actual time=0.067..0.071 rows=7.00 loops=1)
                          Group Key: resources.venue_id
                          Batches: 1  Memory Usage: 32kB
                          Buffers: shared hit=1
                          ->  Seq Scan on resources  (cost=0.00..13.50 rows=175 width=32) (actual time=0.043..0.047 rows=12.00 loops=1)
                                Filter: is_active
                                Buffers: shared hit=1
                    ->  Hash  (cost=16.35..16.35 rows=1 width=204) (actual time=0.121..0.122 rows=2.00 loops=1)
                          Buckets: 1024  Batches: 1  Memory Usage: 9kB
                          Buffers: shared hit=4
                          ->  Nested Loop  (cost=0.29..16.35 rows=1 width=204) (actual time=0.109..0.114 rows=2.00 loops=1)
                                Buffers: shared hit=4
                                ->  Index Scan using uq_cities_slug on cities j0  (cost=0.15..8.17 rows=1 width=32) (actual time=0.060..0.061 rows=1.00 loops=1)
                                      Index Cond: (slug = 'fixture-01m8scfyketm7ps1ydq75snx44'::text)
                                      Filter: is_active
                                      Index Searches: 1
                                      Buffers: shared hit=2
                                ->  Index Scan using idx_venues_city_id_status_rating_avg on venues  (cost=0.14..8.17 rows=1 width=204) (actual time=0.044..0.048 rows=2.00 loops=1)
                                      Index Cond: ((city_id = j0.id) AND (status = 'approved'::text))
                                      Filter: ((deleted_at IS NULL) AND ((name ~~* '%Fixture%'::text) OR (address ~~* '%Fixture%'::text)))
                                      Index Searches: 1
                                      Buffers: shared hit=2
              ->  Nested Loop  (cost=4.32..9.97 rows=1 width=32) (actual time=0.035..0.036 rows=1.00 loops=2)
                    Buffers: shared hit=6
                    ->  Bitmap Heap Scan on resources t1  (cost=4.16..9.50 rows=1 width=64) (actual time=0.018..0.018 rows=1.00 loops=2)
                          Recheck Cond: (venues.id = venue_id)
                          Filter: is_active
                          Heap Blocks: exact=2
                          Buffers: shared hit=4
                          ->  Bitmap Index Scan on uq_resources_venue_id_slug  (cost=0.00..4.16 rows=2 width=0) (actual time=0.009..0.009 rows=1.00 loops=2)
                                Index Cond: (venue_id = venues.id)
                                Index Searches: 2
                                Buffers: shared hit=2
                    ->  Memoize  (cost=0.16..0.45 rows=1 width=32) (actual time=0.013..0.013 rows=1.00 loops=2)
                          Cache Key: t1.sport_id
                          Cache Mode: logical
                          Hits: 1  Misses: 1  Evictions: 0  Overflows: 0  Memory Usage: 1kB
                          Buffers: shared hit=2
                          ->  Index Scan using sports_pkey on sports j2  (cost=0.15..0.44 rows=1 width=32) (actual time=0.018..0.018 rows=1.00 loops=1)
                                Index Cond: (id = t1.sport_id)
                                Filter: (slug = 'fixture-01m8scfyketm7ps1ydq75snx44'::text)
                                Index Searches: 1
                                Buffers: shared hit=2
Planning Time: 1.405 ms
Execution Time: 0.696 ms
```

## Statement 2

```sql
SELECT "public"."cities"."id", "public"."cities"."name", "public"."cities"."slug", "public"."cities"."state" FROM "public"."cities" WHERE "public"."cities"."id" IN ($1) OFFSET $2
```

```text
Index Scan using cities_pkey on cities  (cost=0.15..8.17 rows=1 width=128) (actual time=0.067..0.069 rows=1.00 loops=1)
  Index Cond: (id = '01M8SCFYPE4CAZ030CR6HRYZM3'::text)
  Index Searches: 1
  Buffers: shared hit=2
Planning Time: 0.184 ms
Execution Time: 0.108 ms
```
