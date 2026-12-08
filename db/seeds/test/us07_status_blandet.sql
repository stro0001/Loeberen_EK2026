-- US7: kundeseddel fra Roskilde med varer i alle 5 statusser og tilhørende notifikationer
INSERT INTO kundeseddel (id, oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist) VALUES
  (1, 4, 'MJ', 'Mette Jensen', '12345678', '2026-12-01 08:00:00', '2026-12-06 08:00:00');
-- Varekatalog (FR-011b): ét navn pr. varenummer
INSERT INTO vare (varenummer, varenavn, oprettet) VALUES
  ('P41', 'Pegasus 41', '2026-12-01 08:00:00'),
  ('P40', 'Pegasus 40', '2026-12-01 08:00:00'),
  ('T1', 'Løbetrøje', '2026-12-01 08:00:00'),
  ('S1', 'Sokker', '2026-12-01 08:00:00'),
  ('K1', 'Kasket', '2026-12-01 08:00:00');
INSERT INTO varelinje (id, kundeseddel_id, kategori, varenummer, antal, stoerrelse, koen, note, status, afsender_butik_id, status_aendret) VALUES
  (1, 1, 'loebesko', 'P41', 1, 'US 9', 'herre', NULL, 'aaben', NULL, NULL),
  (2, 1, 'loebesko', 'P40', 1, 'US 8', 'dame', NULL, 'afventer_modtagelse', 7, '2026-12-02 10:00:00'),
  (3, 1, 'loebetoej', 'T1', 1, 'M', 'dame', NULL, 'modtaget', 5, '2026-12-03 10:00:00'),
  (4, 1, 'tilbehoer', 'S1', 2, NULL, NULL, 'one size', 'ikke_tilgaengelig', NULL, '2026-12-04 10:00:00'),
  (5, 1, 'tilbehoer', 'K1', 1, NULL, NULL, 'sort', 'udloebet', NULL, '2026-12-06 08:00:00');
INSERT INTO svar (varelinje_id, butik_id, svar, kommentar, tidspunkt) VALUES
  (2, 7, 'ja', 'Sendes i morgen', '2026-12-02 10:00:00'),
  (3, 5, 'ja', NULL,              '2026-12-03 10:00:00');
INSERT INTO notifikation (id, butik_id, type, kundeseddel_id, varelinje_id, tekst, laest, oprettet) VALUES
  (1, 4, 'status_aendret', 1, 2, 'Aarhus sender Pegasus 40 (US 8)',          0, '2026-12-02 10:00:00'),
  (2, 4, 'status_aendret', 1, 3, 'Vejle sender Løbetrøje (M)',               1, '2026-12-03 10:00:00'),
  (3, 4, 'status_aendret', 1, 4, 'Sokker er ikke tilgængelig i nogen butik', 0, '2026-12-04 10:00:00'),
  (4, 4, 'status_aendret', 1, 5, 'Kasket er udløbet uden et ja',             0, '2026-12-06 08:00:00'),
  (5, 5, 'ny_forespoergsel', 1, NULL, 'Ny forespørgsel fra Roskilde: 5 varer', 0, '2026-12-01 08:00:00');
