-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_matches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tournament_id" TEXT NOT NULL,
    "round" INTEGER NOT NULL,
    "home_registration_id" TEXT,
    "away_registration_id" TEXT,
    "home_source_match_id" TEXT,
    "away_source_match_id" TEXT,
    "resource_id" TEXT NOT NULL,
    "starts_at" DATETIME NOT NULL,
    "ends_at" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "home_score" INTEGER,
    "away_score" INTEGER,
    "booking_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "matches_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "matches_home_registration_id_fkey" FOREIGN KEY ("home_registration_id") REFERENCES "registrations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "matches_away_registration_id_fkey" FOREIGN KEY ("away_registration_id") REFERENCES "registrations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "matches_home_source_match_id_fkey" FOREIGN KEY ("home_source_match_id") REFERENCES "matches" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT "matches_away_source_match_id_fkey" FOREIGN KEY ("away_source_match_id") REFERENCES "matches" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT "matches_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "resources" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "matches_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
);
INSERT INTO "new_matches" ("away_registration_id", "away_score", "booking_id", "created_at", "ends_at", "home_registration_id", "home_score", "id", "is_pinned", "resource_id", "round", "starts_at", "status", "tournament_id", "updated_at") SELECT "away_registration_id", "away_score", "booking_id", "created_at", "ends_at", "home_registration_id", "home_score", "id", "is_pinned", "resource_id", "round", "starts_at", "status", "tournament_id", "updated_at" FROM "matches";
DROP TABLE "matches";
ALTER TABLE "new_matches" RENAME TO "matches";
CREATE UNIQUE INDEX "uq_matches_booking_id" ON "matches"("booking_id");
CREATE INDEX "idx_matches_tournament_id_round" ON "matches"("tournament_id", "round");
CREATE INDEX "idx_matches_resource_id_starts_at" ON "matches"("resource_id", "starts_at");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
