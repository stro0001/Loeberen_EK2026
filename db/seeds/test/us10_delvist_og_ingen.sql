-- US10: kundeseddel 1: vare 1 modtaget og vare 2 ikke tilgængelig (delvis levering).
-- Kundeseddel 2: én åben vare med 5 nej. Når Aarhus svarer nej, kan intet skaffes.
INSERT INTO kundeseddel (id, oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist) VALUES
  (1, 4, 'MJ', 'Mette Jensen', '12345678', '2026-12-05 08:00:00', '2026-12-10 08:00:00'),
  (2, 4, 'MJ', 'Ole Hansen',   '87654321', '2026-12-06 08:00:00', '2026-12-11 08:00:00');
-- Varekatalog (FR-011b): ét navn pr. varenummer
INSERT INTO vare (varenummer, varenavn, oprettet) VALUES
  ('P41', 'Pegasus 41', '2026-12-01 08:00:00'),
  ('T1', 'Løbetrøje', '2026-12-01 08:00:00'),
  ('P40', 'Pegasus 40', '2026-12-01 08:00:00');
INSERT INTO varelinje (id, kundeseddel_id, kategori, varenummer, antal, stoerrelse, koen, status, afsender_butik_id) VALUES
  (1, 1, 'loebesko', 'P41', 1, 'US 9', 'herre', 'modtaget', 7),
  (2, 1, 'loebetoej', 'T1', 1, 'M', 'dame', 'ikke_tilgaengelig', NULL),
  (3, 2, 'loebesko', 'P40', 1, 'US 8', 'dame', 'aaben', NULL);
INSERT INTO svar (varelinje_id, butik_id, svar, tidspunkt) VALUES
  (3, 1, 'nej', '2026-12-06 09:00:00'),
  (3, 2, 'nej', '2026-12-06 09:00:00'),
  (3, 3, 'nej', '2026-12-06 09:00:00'),
  (3, 5, 'nej', '2026-12-06 09:00:00'),
  (3, 6, 'nej', '2026-12-06 09:00:00');
