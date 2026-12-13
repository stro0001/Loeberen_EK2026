-- Migrering for databaser oprettet før 2026-12-13 (ny fase: Afventer kundeafhentning).
-- Nye databaser får kolonnen direkte fra schema.sql og skal IKKE køre denne fil.
-- Kør: docker compose exec -T db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' < db/migrations/2026-12-13_kundeafhentning.sql
--
-- Kundesedler, der allerede er afsluttet, regnes som afhentet på afslutningstidspunktet,
-- så de ikke dukker op igen som "Afventer kundeafhentning".

ALTER TABLE kundeseddel ADD COLUMN afhentet DATETIME NULL AFTER frist;

UPDATE kundeseddel k
SET k.afhentet = k.afsluttet
WHERE k.afsluttet IS NOT NULL
  AND EXISTS (SELECT 1 FROM varelinje v WHERE v.kundeseddel_id = k.id AND v.status = 'modtaget');
