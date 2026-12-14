-- Migrering for databaser oprettet før 2026-12-14: varenummer -> stylenr og Løberens varesortiment (FR-011a, FR-011b).
-- Nye databaser får det hele fra schema.sql og db/seeds/varesortiment.sql og skal IKKE køre denne fil.
-- Er databasen oprettet før 2026-12-08, køres 2026-12-08_varekatalog.sql først.
--
-- OBS: Sletter ALLE kundesedler, varelinjer, svar, notifikationer, sms'er og varer. Butikkerne bliver.
--
-- Køres sammen med varesortimentet i ét hug:
--   cat db/migrations/2026-12-14_stylenr_varesortiment.sql db/seeds/varesortiment.sql | \
--     docker compose exec -T db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"'

SET NAMES utf8mb4;

-- 1. Slet al testdata (rækkefølgen følger fremmednøglerne)
DELETE FROM sms_besked;
DELETE FROM notifikation;
DELETE FROM svar;
DELETE FROM varelinje;
DELETE FROM kundeseddel;
DELETE FROM vare;

-- 2. varenummer -> stylenr, og nyt felt til varer fra varesortimentet
ALTER TABLE varelinje DROP FOREIGN KEY fk_varelinje_vare;
ALTER TABLE vare
  RENAME COLUMN varenummer TO stylenr,
  ADD COLUMN fra_sortiment BOOLEAN NOT NULL DEFAULT 0 AFTER varenavn;
ALTER TABLE varelinje
  RENAME COLUMN varenummer TO stylenr,
  ADD CONSTRAINT fk_varelinje_vare FOREIGN KEY (stylenr) REFERENCES vare (stylenr);
