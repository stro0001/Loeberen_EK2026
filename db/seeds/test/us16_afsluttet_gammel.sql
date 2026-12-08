-- US16 (testdato 2026-12-07 10:00): kundeseddel 1 blev afsluttet for 31 døgn siden, kundeseddel 2 for
-- 10 døgn siden, og kundeseddel 3 er ikke afsluttet (selv om den er gammel).
INSERT INTO kundeseddel (id, oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist, afsluttet) VALUES
  (1, 4, 'MJ', 'Mette Jensen', '12345678', '2026-11-01 10:00:00', '2026-11-06 10:00:00', '2026-11-06 10:00:00'),
  (2, 4, 'MJ', 'Ole Hansen',   '87654321', '2026-11-20 10:00:00', '2026-11-25 10:00:00', '2026-11-27 10:00:00'),
  (3, 4, 'MJ', 'Anna Berg',    '11223344', '2026-10-01 10:00:00', '2026-10-06 10:00:00', NULL);
-- Varekatalog (FR-011b): ét navn pr. varenummer
INSERT INTO vare (varenummer, varenavn, oprettet) VALUES
  ('P41', 'Pegasus 41', '2026-12-01 08:00:00'),
  ('T1', 'Løbetrøje', '2026-12-01 08:00:00'),
  ('P40', 'Pegasus 40', '2026-12-01 08:00:00');
INSERT INTO varelinje (id, kundeseddel_id, kategori, varenummer, antal, stoerrelse, koen, status, afsender_butik_id, status_aendret) VALUES
  (1, 1, 'loebesko', 'P41', 1, 'US 9', 'herre', 'modtaget', 7, '2026-11-04 10:00:00'),
  (2, 2, 'loebetoej', 'T1', 1, 'M', 'dame', 'ikke_tilgaengelig', NULL, '2026-11-27 10:00:00'),
  (3, 3, 'loebesko', 'P40', 1, 'US 8', 'dame', 'afventer_modtagelse', 1, '2026-10-02 10:00:00');
INSERT INTO svar (varelinje_id, butik_id, svar, tidspunkt) VALUES
  (1, 7, 'ja', '2026-11-02 10:00:00'),
  (3, 1, 'ja', '2026-10-02 10:00:00');
INSERT INTO sms_besked (kundeseddel_id, type, modtager, tekst, oprettet, sendt) VALUES
  (1, 'afhentning', '12345678', 'Hej Mette Jensen. Din bestilling er klar …', '2026-11-06 10:00:00', '2026-11-06 10:00:00'),
  (2, 'afslag',     '87654321', 'Hej Ole Hansen. Vi kunne desværre ikke skaffe …', '2026-11-27 10:00:00', '2026-11-27 10:00:00');
