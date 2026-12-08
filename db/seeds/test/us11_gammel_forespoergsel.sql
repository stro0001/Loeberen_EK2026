-- US11: kundeseddel 1 og 2 er oprettet 2026-12-01 (frist 2026-12-06). Kundeseddel 3 er ny.
-- Kundeseddel 1: vare 1 åben, vare 2 har fået ja. Kundeseddel 2: kun én åben vare (giver afslags-SMS).
INSERT INTO kundeseddel (id, oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist) VALUES
  (1, 4, 'MJ', 'Mette Jensen', '12345678', '2026-12-01 10:00:00', '2026-12-06 10:00:00'),
  (2, 4, 'MJ', 'Ole Hansen',   '87654321', '2026-12-01 11:00:00', '2026-12-06 11:00:00'),
  (3, 4, 'MJ', 'Anna Berg',    '11223344', '2026-12-06 10:00:00', '2026-12-11 10:00:00');
-- Varekatalog (FR-011b): ét navn pr. varenummer
INSERT INTO vare (varenummer, varenavn, oprettet) VALUES
  ('P41', 'Pegasus 41', '2026-12-01 08:00:00'),
  ('T1', 'Løbetrøje', '2026-12-01 08:00:00'),
  ('P40', 'Pegasus 40', '2026-12-01 08:00:00'),
  ('T2', 'Løbeshorts', '2026-12-01 08:00:00');
INSERT INTO varelinje (id, kundeseddel_id, kategori, varenummer, antal, stoerrelse, koen, status, afsender_butik_id) VALUES
  (1, 1, 'loebesko', 'P41', 1, 'US 9', 'herre', 'aaben', NULL),
  (2, 1, 'loebetoej', 'T1', 1, 'M', 'dame', 'afventer_modtagelse', 7),
  (3, 2, 'loebesko', 'P40', 1, 'US 8', 'dame', 'aaben', NULL),
  (4, 3, 'loebetoej', 'T2', 1, 'L', 'herre', 'aaben', NULL);
INSERT INTO svar (varelinje_id, butik_id, svar, tidspunkt) VALUES
  (2, 7, 'ja', '2026-12-02 10:00:00');
