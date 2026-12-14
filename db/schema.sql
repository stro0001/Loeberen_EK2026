-- DATALAG: skema for Løberen Forespørgselssystem (T011, data-model.md)
-- Køres automatisk af MySQL ved første opstart (/docker-entrypoint-initdb.d).
-- Navne følger research R13: snake_case, ental, dansk uden æøå.
-- Alle tidspunkter gemmes i UTC (backend sætter dem, research R9).

SET NAMES utf8mb4;

CREATE TABLE butik (
  id              INT          NOT NULL AUTO_INCREMENT,
  kode            VARCHAR(4)   NOT NULL,
  navn            VARCHAR(50)  NOT NULL,
  sorteringsorden TINYINT      NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_butik_kode (kode)
);

CREATE TABLE kundeseddel (
  id                  INT          NOT NULL AUTO_INCREMENT,
  oprettende_butik_id INT          NOT NULL,
  initialer           VARCHAR(10)  NOT NULL,
  kunde_navn          VARCHAR(100) NULL,      -- NULL efter anonymisering (FR-032)
  kunde_telefon       VARCHAR(20)  NULL,      -- NULL efter anonymisering (FR-032)
  oprettet            DATETIME     NOT NULL,
  frist               DATETIME     NOT NULL,  -- oprettet + 5 døgn (FR-025)
  afhentet            DATETIME     NULL,      -- kunden har hentet varerne (fase 5 -> afsluttet)
  afsluttet           DATETIME     NULL,
  anonymiseret        DATETIME     NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_kundeseddel_butik FOREIGN KEY (oprettende_butik_id) REFERENCES butik (id),
  KEY ix_kundeseddel_oprettet (oprettet),
  KEY ix_kundeseddel_butik_oprettet (oprettende_butik_id, oprettet)
);

-- Varekatalog (FR-011b): ét stylenr har ét varenavn. Grundlaget er Løberens varesortiment
-- (db/seeds/varesortiment.sql, fra_sortiment = 1), hvor navnet er låst. Et nyt stylenr huskes første gang,
-- det bruges, og dets navn må alle butikker rette. Kategorien hører ikke til stylenummeret og ligger på varelinjen.
CREATE TABLE vare (
  stylenr              VARCHAR(50)  NOT NULL,  -- store bogstaver, tal, - og / (FR-011a)
  varenavn             VARCHAR(150) NOT NULL,
  fra_sortiment        BOOLEAN      NOT NULL DEFAULT 0,  -- 1 = fra varesortimentet, navnet kan ikke rettes
  oprettet_af_butik_id INT          NULL,
  oprettet             DATETIME     NOT NULL,
  rettet_af_butik_id   INT          NULL,
  rettet               DATETIME     NULL,
  PRIMARY KEY (stylenr),
  CONSTRAINT fk_vare_oprettet_af FOREIGN KEY (oprettet_af_butik_id) REFERENCES butik (id),
  CONSTRAINT fk_vare_rettet_af FOREIGN KEY (rettet_af_butik_id) REFERENCES butik (id)
);

CREATE TABLE varelinje (
  id                INT          NOT NULL AUTO_INCREMENT,
  kundeseddel_id    INT          NOT NULL,
  kategori          ENUM('loebesko','loebetoej','tilbehoer') NOT NULL,
  stylenr           VARCHAR(50)  NOT NULL,  -- varenavnet står i vare
  antal             SMALLINT     NOT NULL DEFAULT 1,
  bemaerkning       VARCHAR(500) NULL,
  stoerrelse        VARCHAR(10)  NULL,
  koen              ENUM('herre','dame','unisex','junior') NULL,
  farve             VARCHAR(50)  NULL,
  note              VARCHAR(255) NULL,
  status            ENUM('aaben','afventer_modtagelse','modtaget','ikke_tilgaengelig','udloebet')
                    NOT NULL DEFAULT 'aaben',
  afsender_butik_id INT          NULL,
  status_aendret    DATETIME     NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_varelinje_kundeseddel FOREIGN KEY (kundeseddel_id) REFERENCES kundeseddel (id),
  CONSTRAINT fk_varelinje_afsender FOREIGN KEY (afsender_butik_id) REFERENCES butik (id),
  CONSTRAINT fk_varelinje_vare FOREIGN KEY (stylenr) REFERENCES vare (stylenr),
  CONSTRAINT ck_varelinje_antal CHECK (antal >= 1),
  KEY ix_varelinje_status (status),
  KEY ix_varelinje_kundeseddel (kundeseddel_id),
  KEY ix_varelinje_afsender (afsender_butik_id)
);

CREATE TABLE svar (
  id           INT           NOT NULL AUTO_INCREMENT,
  varelinje_id INT           NOT NULL,
  butik_id     INT           NOT NULL,
  svar         ENUM('ja','nej') NOT NULL,
  kommentar    VARCHAR(500)  NULL,
  tidspunkt    DATETIME      NOT NULL,
  PRIMARY KEY (id),
  -- Ét svar pr. butik pr. vare. Et nej kan ikke ændres (spec, Assumptions)
  UNIQUE KEY uq_svar_varelinje_butik (varelinje_id, butik_id),
  CONSTRAINT fk_svar_varelinje FOREIGN KEY (varelinje_id) REFERENCES varelinje (id),
  CONSTRAINT fk_svar_butik FOREIGN KEY (butik_id) REFERENCES butik (id)
);

CREATE TABLE notifikation (
  id             INT          NOT NULL AUTO_INCREMENT,
  butik_id       INT          NOT NULL,  -- modtageren
  type           ENUM('ny_forespoergsel','status_aendret') NOT NULL,
  kundeseddel_id INT          NOT NULL,
  varelinje_id   INT          NULL,      -- ved status_aendret
  tekst          VARCHAR(255) NOT NULL,
  laest          BOOLEAN      NOT NULL DEFAULT 0,
  oprettet       DATETIME     NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_notifikation_butik FOREIGN KEY (butik_id) REFERENCES butik (id),
  CONSTRAINT fk_notifikation_kundeseddel FOREIGN KEY (kundeseddel_id) REFERENCES kundeseddel (id),
  CONSTRAINT fk_notifikation_varelinje FOREIGN KEY (varelinje_id) REFERENCES varelinje (id),
  KEY ix_notifikation_butik_laest (butik_id, laest)
);

CREATE TABLE sms_besked (
  id             INT          NOT NULL AUTO_INCREMENT,
  kundeseddel_id INT          NOT NULL,
  type           ENUM('afhentning','ikke_tilgaengelig','afslag') NOT NULL,
  modtager       VARCHAR(20)  NULL,      -- NULL efter anonymisering
  tekst          TEXT         NOT NULL,  -- '[anonymiseret]' efter anonymisering
  oprettet       DATETIME     NOT NULL,
  sendt          DATETIME     NULL,      -- sat, når sms-simulatoren har svaret 2xx
  fejl           VARCHAR(255) NULL,      -- sidste fejl, kan sendes igen
  PRIMARY KEY (id),
  CONSTRAINT fk_sms_kundeseddel FOREIGN KEY (kundeseddel_id) REFERENCES kundeseddel (id)
);

-- De 7 butikker (FR-001). Kan ikke oprettes via systemet.
INSERT INTO butik (kode, navn, sorteringsorden) VALUES
  ('KBH',  'København', 1),
  ('LY',   'Lyngby',    2),
  ('HILL', 'Hillerød',  3),
  ('RO',   'Roskilde',  4),
  ('VE',   'Vejle',     5),
  ('AAL',  'Aalborg',   6),
  ('AAR',  'Aarhus',    7);
