-- US8: Roskilde har en vare, der afventer modtagelse (1), en åben (2) og en ikke tilgængelig (3).
-- Vejle har en vare, der afventer modtagelse (4), som Roskilde ikke må markere.
INSERT INTO kundeseddel (id, oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist) VALUES
  (1, 4, 'MJ', 'Mette Jensen', '12345678', '2026-12-07 08:00:00', '2026-12-12 08:00:00'),
  (2, 5, 'AB', 'Anna Berg',    '11223344', '2026-12-07 08:00:00', '2026-12-12 08:00:00');
-- Varekatalog (FR-011b): ét navn pr. varenummer
INSERT INTO vare (varenummer, varenavn, oprettet) VALUES
  ('P41', 'Pegasus 41', '2026-12-01 08:00:00'),
  ('T1', 'Løbetrøje', '2026-12-01 08:00:00'),
  ('T2', 'Løbeshorts', '2026-12-01 08:00:00'),
  ('P40', 'Pegasus 40', '2026-12-01 08:00:00');
INSERT INTO varelinje (id, kundeseddel_id, kategori, varenummer, antal, stoerrelse, koen, status, afsender_butik_id) VALUES
  (1, 1, 'loebesko', 'P41', 1, 'US 9', 'herre', 'afventer_modtagelse', 7),
  (2, 1, 'loebetoej', 'T1', 1, 'M', 'dame', 'aaben', NULL),
  (3, 1, 'loebetoej', 'T2', 1, 'L', 'herre', 'ikke_tilgaengelig', NULL),
  (4, 2, 'loebesko', 'P40', 1, 'US 8', 'dame', 'afventer_modtagelse', 1);
