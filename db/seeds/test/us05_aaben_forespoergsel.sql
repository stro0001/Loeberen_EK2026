-- US5: én kundeseddel fra Roskilde med 2 åbne varer (A og B). Butik-id: KBH 1, LY 2, HILL 3, RO 4, VE 5, AAL 6, AAR 7
INSERT INTO kundeseddel (id, oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist) VALUES
  (1, 4, 'MJ', 'Mette Jensen', '12345678', '2026-12-07 08:00:00', '2026-12-12 08:00:00');
-- Varekatalog (FR-011b): ét navn pr. varenummer
INSERT INTO vare (varenummer, varenavn, oprettet) VALUES
  ('P41', 'Pegasus 41', '2026-12-01 08:00:00'),
  ('T1', 'Løbetrøje', '2026-12-01 08:00:00');
INSERT INTO varelinje (id, kundeseddel_id, kategori, varenummer, antal, stoerrelse, koen, status) VALUES
  (1, 1, 'loebesko', 'P41', 1, 'US 9', 'herre', 'aaben'),
  (2, 1, 'loebetoej', 'T1', 1, 'M', 'dame', 'aaben');
