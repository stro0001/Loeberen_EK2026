-- US6: vare 1 har 5 nej (mangler Aarhus). Kundeseddel 2 har to åbne varer (A og B).
INSERT INTO kundeseddel (id, oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist) VALUES
  (1, 4, 'MJ', 'Mette Jensen', '12345678', '2026-12-07 08:00:00', '2026-12-12 08:00:00'),
  (2, 4, 'MJ', 'Ole Hansen',   '87654321', '2026-12-07 09:00:00', '2026-12-12 09:00:00');
-- Varekatalog (FR-011b): ét navn pr. varenummer
INSERT INTO vare (varenummer, varenavn, oprettet) VALUES
  ('P41', 'Pegasus 41', '2026-12-01 08:00:00'),
  ('T1', 'Løbetrøje', '2026-12-01 08:00:00');
INSERT INTO varelinje (id, kundeseddel_id, kategori, varenummer, antal, stoerrelse, koen, status) VALUES
  (1, 1, 'loebesko', 'P41', 1, 'US 9', 'herre', 'aaben'),
  (2, 2, 'loebesko', 'P41', 1, 'US 8', 'dame', 'aaben'),
  (3, 2, 'loebetoej', 'T1', 1, 'S', 'dame', 'aaben');
INSERT INTO svar (varelinje_id, butik_id, svar, tidspunkt) VALUES
  (1, 1, 'nej', '2026-12-07 08:10:00'),
  (1, 2, 'nej', '2026-12-07 08:20:00'),
  (1, 3, 'nej', '2026-12-07 08:30:00'),
  (1, 5, 'nej', '2026-12-07 08:40:00'),
  (1, 6, 'nej', '2026-12-07 08:50:00');
