-- US13/US14: kendte tal. Forventet for hele kæden uden periode:
--   4 forespørgsler, 3 forsendelser (vare 1, 2, 4), gns. tid til ja (4 + 24 + 2) / 3 = 10 timer
--   sender mest: RO 1, VE 1, AAR 1, resten 0. Modtager mest: RO 2, VE 1, resten 0
--   top: P41/løbesko 3, T1/løbetøj 2, S1/tilbehør 1
--   status: åben 1, afventer 1, modtaget 2, ikke tilgængelig 1, udløbet 1
INSERT INTO kundeseddel (id, oprettende_butik_id, initialer, kunde_navn, kunde_telefon, oprettet, frist) VALUES
  (1, 4, 'MJ', 'Kunde 1', '11111111', '2026-11-10 10:00:00', '2026-11-15 10:00:00'),
  (2, 4, 'MJ', 'Kunde 2', '22222222', '2026-11-20 10:00:00', '2026-11-25 10:00:00'),
  (3, 5, 'AB', 'Kunde 3', '33333333', '2026-12-01 10:00:00', '2026-12-06 10:00:00'),
  (4, 1, 'CD', 'Kunde 4', '44444444', '2026-12-05 10:00:00', '2026-12-10 10:00:00');
-- Varekatalog (FR-011b): ét navn pr. varenummer
INSERT INTO vare (varenummer, varenavn, oprettet) VALUES
  ('P41', 'Pegasus 41', '2026-12-01 08:00:00'),
  ('S1', 'Sokker', '2026-12-01 08:00:00'),
  ('T1', 'Løbetrøje', '2026-12-01 08:00:00');
INSERT INTO varelinje (id, kundeseddel_id, kategori, varenummer, antal, stoerrelse, koen, note, status, afsender_butik_id) VALUES
  (1, 1, 'loebesko', 'P41', 1, 'US 9', 'herre', NULL, 'modtaget', 7),
  (2, 2, 'loebesko', 'P41', 1, 'US 8', 'dame', NULL, 'afventer_modtagelse', 5),
  (3, 2, 'tilbehoer', 'S1', 1, NULL, NULL, 'one size', 'ikke_tilgaengelig', NULL),
  (4, 3, 'loebesko', 'P41', 1, 'US 10', 'herre', NULL, 'modtaget', 4),
  (5, 3, 'loebetoej', 'T1', 1, 'M', 'dame', NULL, 'udloebet', NULL),
  (6, 4, 'loebetoej', 'T1', 1, 'S', 'dame', NULL, 'aaben', NULL);
INSERT INTO svar (varelinje_id, butik_id, svar, tidspunkt) VALUES
  (1, 7, 'ja',  '2026-11-10 14:00:00'),
  (1, 1, 'nej', '2026-11-10 11:00:00'),
  (2, 5, 'ja',  '2026-11-21 10:00:00'),
  (4, 4, 'ja',  '2026-12-01 12:00:00');
