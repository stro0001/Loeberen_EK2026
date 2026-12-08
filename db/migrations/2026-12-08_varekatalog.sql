-- Migrering for databaser oprettet før 2026-12-08 (FR-011b varekatalog).
-- Nye databaser får tabellen direkte fra schema.sql og skal IKKE køre denne fil.
-- Kør: docker compose exec -T db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' < db/migrations/2026-12-08_varekatalog.sql
--
-- Hvert varenummer får det navn, der oftest er skrevet. Ved lige mange vinder det første.

CREATE TABLE vare (
  varenummer           VARCHAR(50)  NOT NULL,
  varenavn             VARCHAR(150) NOT NULL,
  oprettet_af_butik_id INT          NULL,
  oprettet             DATETIME     NOT NULL,
  rettet_af_butik_id   INT          NULL,
  rettet               DATETIME     NULL,
  PRIMARY KEY (varenummer),
  CONSTRAINT fk_vare_oprettet_af FOREIGN KEY (oprettet_af_butik_id) REFERENCES butik (id),
  CONSTRAINT fk_vare_rettet_af FOREIGN KEY (rettet_af_butik_id) REFERENCES butik (id)
);

INSERT INTO vare (varenummer, varenavn, oprettet_af_butik_id, oprettet)
SELECT varenummer, varenavn, butik_id, foerst
FROM (
  SELECT v.varenummer, TRIM(v.varenavn) AS varenavn,
         MIN(k.oprettende_butik_id) AS butik_id, MIN(k.oprettet) AS foerst,
         ROW_NUMBER() OVER (PARTITION BY v.varenummer ORDER BY COUNT(*) DESC, MIN(v.id)) AS nr
  FROM varelinje v JOIN kundeseddel k ON k.id = v.kundeseddel_id
  GROUP BY v.varenummer, TRIM(v.varenavn)
) navne
WHERE nr = 1;

ALTER TABLE varelinje
  ADD CONSTRAINT fk_varelinje_vare FOREIGN KEY (varenummer) REFERENCES vare (varenummer),
  DROP COLUMN varenavn;
