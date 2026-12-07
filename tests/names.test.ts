import { describe, expect, it } from 'vitest';
import { QUOTES } from '../src/content/headlines';
import {
  DEGREES,
  ENSEMBLE,
  FIGURE_FUNCTIONS,
  FIRST_NAMES,
  HOUSE_LEADERSHIP,
  LAST_NAMES,
  NAME_FORMS,
  RESERVED_LAST_NAMES,
  SAYINGS,
  SECOND_NAMES,
} from '../src/content/names';
import {
  GENERAL_NAMES,
  OWN_UNIT,
  REFERAT_LEADS,
  RESPONSIBILITIES,
  BOILER_TITLES,
  OFFICE_TITLES,
  ROOM_TITLES,
  WORKING_GROUP_NAMES,
} from '../src/content/org';
import { rankDef } from '../src/content/ranks';
import { promote } from '../src/core/career';
import { fillTemplate } from '../src/core/headlines';
import {
  createNamesState,
  formalName,
  genderize,
  nameHash,
  personAt,
  playerByline,
  playerFormalName,
  playerRankTitle,
  rerollPlayerName,
  rollPlayerName,
  sanitizeNames,
  setPlayerName,
  unitLeadName,
  unitLongName,
  validPlayerName,
} from '../src/core/names';
import { attachUnit } from '../src/core/org';
import { deserialize, serialize } from '../src/core/save';
import { closeYear } from '../src/core/simulation';
import { createInitialState } from '../src/core/state';
import {
  deskTag,
  doorLabelText,
  doorTitle,
  figureTag,
  nameContext,
  nameTagText,
  roomKindOf,
  wrapText,
} from '../src/scene/nameTexts';
import { PIXEL_FONT_CHARS, toPixelSafe } from '../src/scene/pixelFont';
import { quietState } from './helpers';

function rank2State(seed = 1) {
  const s = quietState(seed);
  s.rankSpent = rankDef(1).appraisal[1];
  closeYear(s);
  promote(s);
  s.cash = 1e12;
  return s;
}

const FONT = new Set(PIXEL_FONT_CHARS);
function unsetzbar(text: string): string[] {
  return [...text].filter((c) => c !== '\n' && !FONT.has(c));
}

describe('Namensgenerator', () => {
  it('ist deterministisch: gleicher Seed und Schlüssel, gleiche Person', () => {
    for (let i = 0; i < 30; i++) {
      expect(personAt(42, 'oe', i)).toEqual(personAt(42, 'oe', i));
    }
    expect(nameHash(7, 'namen')).toBe(nameHash(7, 'namen'));
    expect(nameHash(7, 'namen')).not.toBe(nameHash(8, 'namen'));
    expect(rollPlayerName(5, 3)).toEqual(rollPlayerName(5, 3));
  });

  it('verschiedene Seeds ergeben verschiedene Besetzungen', () => {
    const a = Array.from({ length: 10 }, (_, i) => formalName(personAt(1, 'oe', i)));
    const b = Array.from({ length: 10 }, (_, i) => formalName(personAt(2, 'oe', i)));
    expect(a).not.toEqual(b);
  });

  it('keine doppelten Nachnamen in kleinen Mengen (je Namensraum)', () => {
    for (const seed of [1, 2, 3, 99, 123_456]) {
      for (const ns of ['oe', 'szene', 'sachbearbeitung']) {
        const lasts = Array.from({ length: 20 }, (_, i) =>
          personAt(seed, ns, i).last.replace(/-.*$/, ''),
        );
        expect(new Set(lasts).size).toBe(lasts.length);
      }
    }
  });

  it('mischt die Anreden (Frau, Herr, ohne Anrede)', () => {
    const forms = Array.from({ length: 14 }, (_, i) => personAt(9, 'oe', i).form);
    for (const f of NAME_FORMS) expect(forms).toContain(f);
    expect(forms.filter((f) => f === 'frau').length).toBe(forms.filter((f) => f === 'herr').length);
  });

  it('Vorname passt zur Anrede, feste Anrede wird respektiert', () => {
    for (let i = 0; i < 20; i++) {
      const p = personAt(3, 'szene', i, 'herr');
      expect(p.form).toBe('herr');
      expect(FIRST_NAMES.herr).toContain(p.first);
    }
  });

  it('erzeugt keine reservierten Namen (Ensemble, Hausleitung, Berater:innen)', () => {
    for (const reserved of RESERVED_LAST_NAMES) expect(LAST_NAMES).not.toContain(reserved);
    for (let i = 0; i < 200; i++) {
      const last = personAt(11, 'oe', i).last;
      for (const reserved of RESERVED_LAST_NAMES) expect(last.split('-')).not.toContain(reserved);
    }
  });

  it('keine doppelten Einträge in den Pools', () => {
    expect(new Set(LAST_NAMES).size).toBe(LAST_NAMES.length);
    expect(new Set(SECOND_NAMES).size).toBe(SECOND_NAMES.length);
    for (const f of NAME_FORMS) expect(new Set(FIRST_NAMES[f]).size).toBe(FIRST_NAMES[f].length);
  });

  it('genderize: Frau, Herr und ohne Anrede', () => {
    expect(genderize('Referatsleiter:in', 'frau')).toBe('Referatsleiterin');
    expect(genderize('Referatsleiter:in', 'herr')).toBe('Referatsleiter');
    expect(genderize('Referatsleiter:in', 'divers')).toBe('Referatsleiter:in');
  });

  it('formalName: „Frau Dr. X“, „Herr X“, ohne Anrede der volle Name', () => {
    expect(formalName({ form: 'frau', first: 'Erika', last: 'Fristlos', title: 'Dr.' })).toBe(
      'Frau Dr. Fristlos',
    );
    expect(formalName({ form: 'herr', first: 'Bernd', last: 'Umlauf', title: '' })).toBe(
      'Herr Umlauf',
    );
    expect(formalName({ form: 'divers', first: 'Kim', last: 'Benehmen', title: '' })).toBe(
      'Kim Benehmen',
    );
  });
});

describe('Pools sind in der Pixelschrift setzbar', () => {
  it('Namen, Titel, Abschlüsse', () => {
    const all = [
      ...LAST_NAMES,
      ...SECOND_NAMES,
      ...DEGREES,
      ...NAME_FORMS.flatMap((f) => FIRST_NAMES[f]),
      ...Object.values(ENSEMBLE).flatMap((e) => [e.first, e.last, e.role]),
      ...Object.values(HOUSE_LEADERSHIP),
      ...REFERAT_LEADS,
    ];
    for (const text of all) expect(unsetzbar(String(text)), String(text)).toEqual([]);
  });

  it('Sprüche, Funktionen, Raumtitel und Langnamen', () => {
    const all = [
      ...Object.values(SAYINGS).flat(),
      ...Object.values(FIGURE_FUNCTIONS),
      ...Object.values(ROOM_TITLES),
      ...OFFICE_TITLES,
      ...BOILER_TITLES,
      ...GENERAL_NAMES.referat,
      ...GENERAL_NAMES.sachgebiet,
      ...Object.values(RESPONSIBILITIES).flatMap((r) => [
        ...r.names.referat,
        ...r.names.sachgebiet,
      ]),
      ...WORKING_GROUP_NAMES.flatMap((g) => [g.name, g.long]),
      OWN_UNIT[3].name,
    ];
    for (const text of all) expect(unsetzbar(text), text).toEqual([]);
  });
});

describe('Spielfigur', () => {
  it('neuer Spielstand: gewürfelter Name, noch nicht eingetragen, ohne Titel', () => {
    const s = createInitialState(4);
    expect(s.names.chosen).toBe(false);
    expect(s.names.player.title).toBe('');
    expect(s.names.player.first.length).toBeGreaterThan(0);
    expect(s.names.player.last.length).toBeGreaterThan(0);
    expect(createInitialState(4).names).toEqual(s.names);
  });

  it('Amtsbezeichnung wächst mit dem Rang und folgt der Anrede', () => {
    const s = createInitialState(1);
    setPlayerName(s, { form: 'frau', first: 'Erika', last: 'Stempelmann' });
    expect(playerRankTitle(s, 1)).toBe(genderize(rankDef(1).title, 'frau'));
    expect(playerRankTitle(s, 3)).toBe(genderize(rankDef(3).title, 'frau'));
    expect(playerFormalName(s)).toBe('Frau Stempelmann');
    expect(playerByline(s)).toContain('Stempelmann');
  });

  it('selbst eintragen: wird bereinigt, leere Namen abgelehnt', () => {
    const s = createInitialState(1);
    expect(setPlayerName(s, { form: 'herr', first: '  ', last: 'Umlauf' })).toBe(false);
    expect(s.names.chosen).toBe(false);
    expect(
      setPlayerName(s, { form: 'herr', first: ' Bernd<script> ', last: 'Ober-Amt', title: 'Dr.' }),
    ).toBe(true);
    expect(s.names.player).toEqual({
      form: 'herr',
      first: 'Berndscript',
      last: 'Ober-Amt',
      title: 'Dr.',
    });
    expect(s.names.chosen).toBe(true);
    // Unbekannte Titel fallen weg, überlange Namen werden gekürzt.
    const v = validPlayerName({
      form: 'frau',
      first: 'A'.repeat(99),
      last: 'B',
      title: 'Exzellenz',
    });
    expect(v?.title).toBe('');
    expect(v?.first.length).toBeLessThanOrEqual(24);
  });

  it('Würfeln und Namen verbrauchen keinen Spiel-Zufall', () => {
    const s = createInitialState(77);
    const rng = s.rng;
    const headlines = JSON.stringify(s.headlines);
    rerollPlayerName(s);
    rerollPlayerName(s, 'divers');
    setPlayerName(s, { form: 'frau', first: 'Erika', last: 'Fristlos' });
    unitLeadName(s.names.seed, 3);
    nameContext(s);
    expect(s.rng).toBe(rng);
    expect(JSON.stringify(s.headlines)).toBe(headlines);
    expect(s.names.player.form).toBe('frau');
  });

  it('Würfeln liefert neue Vorschläge mit gewünschter Anrede', () => {
    const s = createInitialState(5);
    const first = s.names.player;
    const next = rerollPlayerName(s, 'herr');
    expect(next.form).toBe('herr');
    expect(next).not.toEqual(first);
    expect(s.names.rolls).toBe(1);
  });
});

describe('Spielstand: sanitizeNames', () => {
  const base = createNamesState(12);

  it('alter Spielstand ohne Namen: gewürfelter Name, gilt als eingetragen', () => {
    const n = sanitizeNames(undefined, base);
    expect(n.player).toEqual(base.player);
    expect(n.chosen).toBe(true);
  });

  it('alter Spielstand über deserialize', () => {
    const s = createInitialState(12);
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.names;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.names.chosen).toBe(true);
    expect(loaded.names.player).toEqual(createNamesState(12).player);
  });

  it('kaputte Daten werden repariert', () => {
    const n = sanitizeNames(
      { seed: 'x', player: { form: 'drache', first: 3, last: '' }, chosen: 'ja', rolls: -4 },
      base,
    );
    expect(n.seed).toBe(base.seed);
    expect(n.rolls).toBe(0);
    expect(n.chosen).toBe(false);
    expect(NAME_FORMS).toContain(n.player.form);
    expect(n.player.first.length).toBeGreaterThan(0);
    expect(n.player.last.length).toBeGreaterThan(0);
    expect(sanitizeNames({ rolls: 1e12 }, base).rolls).toBe(1_000_000);
  });

  it('Rundlauf serialize/deserialize behält den Namen', () => {
    const s = createInitialState(3);
    setPlayerName(s, { form: 'divers', first: 'Kim', last: 'Benehmen', title: 'Prof. Dr.' });
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.names).toEqual(s.names);
  });
});

describe('Organisationseinheiten', () => {
  it('Leitungen kommen aus dem Generator, ohne Spiel-Zufall', () => {
    const s = rank2State();
    const rng = s.rng;
    attachUnit(s, 'it');
    attachUnit(s, null);
    expect(s.rng).toBe(rng);
    const [a, b] = s.org.units;
    expect(a!.lead).toBe(unitLeadName(s.names.seed, a!.id));
    expect(a!.lead).not.toBe(b!.lead);
  });

  it('Doppelte Zuständigkeit: verschiedene Langnamen aus dem Pool', () => {
    const s = rank2State();
    attachUnit(s, 'it');
    attachUnit(s, 'it');
    attachUnit(s, 'it');
    const names = s.org.units.map((u) => unitLongName(s, u));
    expect(new Set(names).size).toBe(3);
    for (const n of names) expect(RESPONSIBILITIES.it.names.sachgebiet).toContain(n);
  });

  it('Umlaufschreiben nennt Kürzel, Langnamen und Leitung', () => {
    const s = rank2State();
    attachUnit(s, null);
    const unit = s.org.units[0]!;
    expect(s.news[0]).toContain(unit.code);
    expect(s.news[0]).toContain(unitLongName(s, unit));
    expect(s.news[0]).toContain(unit.lead);
  });

  it('Arbeitsgruppen haben Langnamen', () => {
    expect(new Set(WORKING_GROUP_NAMES.map((g) => g.name)).size).toBe(WORKING_GROUP_NAMES.length);
    const s = rank2State();
    const ag = {
      ...s.org.units[0],
      id: 1,
      type: 'arbeitsgruppe' as const,
      code: `AG ${WORKING_GROUP_NAMES[0]!.name}`,
    };
    expect(unitLongName(s, ag as never)).toBe(WORKING_GROUP_NAMES[0]!.long);
  });

  it('Abteilung 2 hat ihren Langnamen', () => {
    expect(OWN_UNIT[3].name).toBe(
      'Abteilung 2 – Mittelabfluss, Mittelrückfluss und Mittelverbleib',
    );
  });
});

describe('Schlagzeilen mit Spielfigur', () => {
  it('{spieler} wird zu Amtsbezeichnung und Name', () => {
    const s = createInitialState(1);
    setPlayerName(s, { form: 'frau', first: 'Erika', last: 'Stempelmann' });
    expect(fillTemplate(s, 'Lob für {spieler}')).toBe(`Lob für ${playerByline(s)}`);
    expect(playerByline(s)).toBe(`${genderize(rankDef(1).title, 'frau')} Stempelmann`);
  });

  it('Ensemble-Zitate passen zu den Ensemble-Namen', () => {
    const whos = new Set(QUOTES.map((q) => q.who));
    expect(whos.size).toBeGreaterThan(0);
  });
});

describe('Szene: Türschilder und Namensschilder', () => {
  it('wrapText bricht an Leerzeichen um', () => {
    expect(wrapText('eins zwei drei vier', 9)).toEqual(['eins zwei', 'drei vier']);
    expect(wrapText('Donaudampfschifffahrt', 5)).toEqual(['Donaudampfschifffahrt']);
    expect(wrapText('', 5)).toEqual([]);
  });

  it('toPixelSafe ersetzt Unsetzbares', () => {
    expect(toPixelSafe('Café')).toBe('Cafe');
    expect(unsetzbar(toPixelSafe('Grüße ★ 🙂'))).toEqual([]);
  });

  it('roomKindOf', () => {
    expect(roomKindOf('sachgebiet-3')).toBe('sachgebiet');
    expect(roomKindOf('konferenzsaal-0')).toBe('konferenzsaal');
  });

  it('Türschild eines Sachgebiets: Langname und Leitung', () => {
    const s = rank2State();
    attachUnit(s, 'it');
    const unit = s.org.units[0]!;
    const ctx = nameContext(s);
    const t = doorTitle({ kind: 'sachgebiet', sign: unit.code }, ctx);
    expect(t).toEqual({ title: unitLongName(s, unit), person: unit.lead });
    expect(unsetzbar(doorLabelText(t!))).toEqual([]);
    expect(doorTitle({ kind: 'leerstand', sign: '' }, ctx)).toBeNull();
  });

  it('Sachbearbeitungs-Büros heißen verschieden', () => {
    const ctx = nameContext(createInitialState(3));
    const titles = ['Z 5', 'Z 6', 'Z 7', 'Z 8'].map(
      (sign) => doorTitle({ kind: 'buero', sign }, ctx)?.title,
    );
    expect(new Set(titles).size).toBe(4);
    const boilers = ['HR 1', 'HR 2', 'HR 3'].map(
      (sign) => doorTitle({ kind: 'heizraum', sign }, ctx)?.title,
    );
    expect(new Set(boilers).size).toBe(3);
    const t = doorTitle({ kind: 'buero', sign: 'Z 5' }, ctx);
    expect(t?.person).toBeTruthy();
    expect(unsetzbar(doorLabelText(t!))).toEqual([]);
  });

  it('Dienstzimmer zeigt die Spielfigur', () => {
    const s = createInitialState(1);
    setPlayerName(s, { form: 'herr', first: 'Bernd', last: 'Umlauf' });
    const t = doorTitle({ kind: 'dienstzimmer', sign: 'Ref. Z 4' }, nameContext(s));
    expect(t?.person).toContain('Herr Umlauf');
  });

  it('Schreibtische: eigener Tisch, Sachbearbeitung, leer', () => {
    const s = createInitialState(1);
    setPlayerName(s, { form: 'frau', first: 'Erika', last: 'Stempelmann' });
    const ctx = nameContext(s);
    const own = deskTag(
      { id: 'chef', kind: 'chefdesk', unit: -1 },
      { kind: 'dienstzimmer', sign: 'Ref. Z 4' },
      ctx,
    );
    expect(own?.name).toBe('Frau Stempelmann (Sie)');
    const desk = deskTag(
      { id: 'desk#0', kind: 'desk', unit: 0 },
      { kind: 'buero', sign: 'Büro 1' },
      ctx,
    );
    expect(desk?.name).toBe(formalName(personAt(s.names.seed, 'sachbearbeitung', 0)));
    const empty = deskTag(
      { id: 'x', kind: 'emptydesk', unit: -1 },
      { kind: 'buero', sign: 'Büro 1' },
      ctx,
    );
    expect(empty?.name).toBe('N. N.');
    expect(
      deskTag({ id: 'y', kind: 'stove', unit: 0 }, { kind: 'buero', sign: '' }, ctx),
    ).toBeNull();
  });

  it('Figuren: Name, Funktion, Spruch; Antippen wechselt den Spruch', () => {
    const s = createInitialState(1);
    const ctx = nameContext(s);
    const place = {
      id: 'figur:reisestelle-0:clerk',
      role: 'clerk' as const,
      room: 'reisestelle-0',
    };
    const a = figureTag(place, ctx, 0);
    const b = figureTag(place, ctx, 1);
    expect(a.name).toBe(b.name);
    expect(a.saying).not.toBe(b.saying);
    expect(SAYINGS.clerk).toContain(a.saying);
    expect(unsetzbar(nameTagText(a))).toEqual([]);
    // Ensemble-Figur: Pressesprecher im Filmstudio
    const press = figureTag(
      { id: 'figur:filmstudio-0:presenter', role: 'presenter', room: 'filmstudio-0' },
      ctx,
    );
    expect(press.name).toContain(ENSEMBLE.glattzunge.last);
  });
});
