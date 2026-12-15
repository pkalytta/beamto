import { describe, expect, it } from 'vitest';
import { YEAR_SECONDS } from '../src/content/balance';
import { CHANNEL_IDS } from '../src/content/channels';
import {
  CHATTER_MOODS,
  CHATTER_PURCHASES,
  CHATTER_REACTIONS,
  CHATTER_TOPICS,
  type ChatterTopic,
} from '../src/content/chatter';
import { CONSULTING_FIRM_IDS } from '../src/content/consulting';
import { PROJECT_BY_ID, PROJECT_IDS } from '../src/content/projects';
import { commissionConsulting } from '../src/core/consulting';
import { attachUnit } from '../src/core/org';
import { yearIndex } from '../src/core/politicsEffects';
import { commissionProject } from '../src/core/projects';
import { buyChannel } from '../src/core/simulation';
import type { GameState } from '../src/core/state';
import {
  activeMoods,
  bubbleDuration,
  bubbleText,
  ChatterDirector,
  chatterSituation,
  chatterSnapshot,
  deskSpeaker,
  detectChatterEvents,
  fitsBubble,
  MAX_BUBBLES,
  reactionLines,
  speakerTopic,
  topicLines,
  type ChatterEvent,
  type ChatterSituation,
  type ChatterSpeaker,
} from '../src/scene/chatter';
import { PIXEL_FONT_CHARS } from '../src/scene/pixelFont';
import {
  FLURFUNK_SETTINGS_KEY,
  FlurfunkStore,
  parseFlurfunkSettings,
} from '../src/ui/flurfunkStore';
import { quietState } from './helpers';

function rich(state: GameState): GameState {
  state.cash = 1e15;
  state.budget = 1e15;
  state.files = 1e9;
  return state;
}

const CALM: ChatterSituation = {
  december: false,
  rush: false,
  broke: false,
  press: false,
  scandal: false,
  inquiry: false,
  election: false,
  frozen: false,
  accident: null,
  stoves: false,
  it: false,
  consultants: false,
  paused: false,
  xmas: false,
};

const CLERK: ChatterSpeaker = {
  id: 'sachbearbeitung#0',
  role: 'desk',
  roomKind: 'buero',
  channel: 'sachbearbeitung',
  x: 10,
  y: 10,
};

const ALL_LINES = [
  ...Object.values(CHATTER_TOPICS).flat(),
  ...Object.values(CHATTER_MOODS).flat(),
  ...Object.values(CHATTER_REACTIONS).flat(),
  ...Object.values(CHATTER_PURCHASES).flat(),
];

const FONT = new Set(PIXEL_FONT_CHARS);

/** Ein Durchlauf: Snapshot vorher, Änderung, Ereignisse. */
function events(state: GameState, change: (s: GameState) => void): ChatterEvent[] {
  const before = chatterSnapshot(state);
  change(state);
  return detectChatterEvents(before, chatterSnapshot(state));
}

describe('Flurfunk: Sprüche', () => {
  it('sind reichlich, passen in eine Blase und in die Pixelschrift', () => {
    expect(ALL_LINES.length).toBeGreaterThanOrEqual(150);
    for (const line of ALL_LINES) {
      expect(fitsBubble(line), line).toBe(true);
      expect(
        [...line].filter((c) => !FONT.has(c)),
        line,
      ).toEqual([]);
      expect(line, line).not.toContain('…');
    }
  });

  it('wiederholen sich innerhalb eines Pools nicht', () => {
    const pools = [
      ...Object.values(CHATTER_TOPICS),
      ...Object.values(CHATTER_MOODS),
      ...Object.values(CHATTER_REACTIONS),
      ...Object.values(CHATTER_PURCHASES),
    ];
    for (const pool of pools) expect(new Set(pool).size).toBe(pool.length);
  });

  it('haben je Anlass mehrere Sprüche, je Kanal eigene', () => {
    for (const pool of Object.values(CHATTER_REACTIONS))
      expect(pool.length).toBeGreaterThanOrEqual(2);
    for (const pool of Object.values(CHATTER_MOODS)) expect(pool.length).toBeGreaterThanOrEqual(3);
    for (const id of CHANNEL_IDS) expect(CHATTER_PURCHASES[id].length).toBeGreaterThanOrEqual(2);
  });

  it('enthalten die Beispiele aus dem GDD', () => {
    expect(CHATTER_REACTIONS.berater).toContain('Ein weiterer Berater wird sicher helfen.');
    expect(CHATTER_PURCHASES.kanonenofen).toContain('Endlich wird es warm.');
    expect(CHATTER_REACTIONS.sachgebiet).toContain('Und wer ist jetzt zuständig?');
    expect(CHATTER_REACTIONS.itProjekt).toContain('Diesmal klappt es bestimmt.');
    expect(CHATTER_REACTIONS.changeRequest).toContain('Nur noch eine Kleinigkeit.');
    expect(CHATTER_REACTIONS.lobbyAngenommen).toContain('War das nicht der vom Golfclub?');
    expect(CHATTER_REACTIONS.haushaltssperre).toContain('Dann eben nächstes Jahr.');
    expect(CHATTER_MOODS.pleite).toContain('Mittel sind gesperrt.');
    expect(CHATTER_MOODS.presse).toContain('Kein Kommentar.');
    expect(CHATTER_MOODS.dezember).toContain('Muss bis Freitag raus!');
  });

  it('übernehmen passende Namensschild-Sprüche, aber nur, was in eine Blase passt', () => {
    const desk = topicLines('sachbearbeitung');
    expect(desk).toContain('Das haben wir schon immer so gemacht.');
    expect(desk).toContain('Zuständig? Ich?');
    for (const topic of Object.keys(CHATTER_TOPICS) as ChatterTopic[]) {
      for (const line of topicLines(topic)) expect(fitsBubble(line), line).toBe(true);
    }
  });

  it('setzt Blasentext zweizeilig und hält sie 2 bis 3 Sekunden', () => {
    expect(bubbleText('Ein weiterer Berater wird sicher helfen.')).toBe(
      'Ein weiterer Berater wird\nsicher helfen.',
    );
    expect(bubbleDuration('Mahlzeit!')).toBe(2000);
    expect(bubbleDuration('Die kennen sich hier besser aus als wir.')).toBeLessThanOrEqual(3000);
  });

  it('Kauf: Kanal-Sprüche, beim ersten Kauf dazu die allgemeinen', () => {
    expect(reactionLines({ reaction: 'kauf', channel: 'kanonenofen' })).toEqual(
      CHATTER_PURCHASES.kanonenofen,
    );
    const first = reactionLines({ reaction: 'kanalNeu', channel: 'kanonenofen' });
    expect(first).toEqual(
      expect.arrayContaining([...CHATTER_REACTIONS.kanalNeu, 'Endlich wird es warm.']),
    );
  });
});

describe('Flurfunk: Sprecher', () => {
  it('reden über ihre Tätigkeit', () => {
    expect(speakerTopic('desk', 'buero')).toBe('sachbearbeitung');
    expect(speakerTopic('desk', 'sachgebiet')).toBe('sachgebiet');
    expect(speakerTopic('desk', 'vorzimmer')).toBe('vorzimmer');
    expect(speakerTopic('clerk', 'reisestelle')).toBe('reisestelle');
    expect(speakerTopic('clerk', 'antragsportal')).toBe('antragsportal');
    expect(speakerTopic('moderatorin', 'moderationsraum')).toBe('moderation');
    expect(speakerTopic('moderatorin', 'strategieraum')).toBe('leitbild');
    expect(speakerTopic('coffee', 'agraum')).toBe('arbeitsgruppe');
    expect(speakerTopic('berater', 'leerstand')).toBe('beratung');
  });

  it('die Spielfigur selbst redet nicht in Blasen', () => {
    const desk = { id: 'chef', kind: 'chefdesk', channel: null, x: 2, y: 2, w: 2, d: 2 };
    expect(deskSpeaker(desk, 'dienstzimmer', 1)).toBeNull();
    expect(deskSpeaker(desk, 'abteilungsleitung', 3)).toBeNull();
    expect(deskSpeaker(desk, 'dienstzimmer', 3)).toMatchObject({ role: 'chef', x: 3, y: 3 });
    expect(deskSpeaker(desk, 'referatsleitung', 3)).toMatchObject({ role: 'chef' });
    expect(deskSpeaker({ ...desk, kind: 'desk' }, 'buero', 1)).toMatchObject({ role: 'desk' });
    expect(deskSpeaker({ ...desk, kind: 'emptydesk' }, 'sachgebiet', 2)).toBeNull();
  });

  it('Reaktionen kommen von der nächsten Figur, nie von Berater:innen', () => {
    const d = new ChatterDirector(1);
    const at = (id: string, x: number, role: ChatterSpeaker['role'] = 'desk') => ({
      info: { ...CLERK, id, role, x, y: 0 },
    });
    const list = [at('weit', 30), at('nah', 4), at('berater', 3, 'berater'), at('mittel', 10)];
    expect(d.rankSpeakers(list, { x: 3, y: 0 }).map((s) => s.info.id)).toEqual([
      'nah',
      'mittel',
      'weit',
    ]);
    expect(d.rankSpeakers(list, null)).toHaveLength(3);
  });
});

describe('Flurfunk: Lage', () => {
  it('erkennt Dezember, leere Kasse, Presse, Haushaltssperre und Wahljahr', () => {
    const s = quietState();
    expect(chatterSituation(s)).toMatchObject({ december: false, broke: false, press: false });
    s.elapsedInYear = YEAR_SECONDS - 1;
    s.cash = 0;
    s.scandal = 0.99;
    s.politics.freezeUntil = s.playTime + 100;
    s.year = s.year + (4 - yearIndex(s.year));
    expect(chatterSituation(s)).toMatchObject({
      december: true,
      broke: true,
      press: true,
      scandal: true,
      frozen: true,
      election: true,
    });
  });

  it('Lagen färben die Sprüche; bei einem Unfall am eigenen Platz geht es nur darum', () => {
    expect(activeMoods(CLERK, CALM, false)).toEqual([]);
    const moods = activeMoods(CLERK, { ...CALM, press: true, broke: true }, true).map(([m]) => m);
    expect(moods).toEqual(expect.arrayContaining(['presse', 'pleite', 'befoerdert']));
    expect(
      activeMoods(CLERK, { ...CALM, press: true, accident: 'sachbearbeitung' }, false),
    ).toEqual([['unfall', 0.9]]);
    // Leere Kasse schlägt Dezemberfieber.
    expect(
      activeMoods(CLERK, { ...CALM, december: true, broke: true }, false).map(([m]) => m),
    ).toEqual(['pleite']);
  });

  it('presse: die Mehrzahl der Sprüche ist geflüstert', () => {
    const d = new ChatterDirector(7);
    const s = { ...CALM, press: true, broke: true };
    const lines = Array.from({ length: 200 }, () => d.idleLine(CLERK, s));
    const mood = new Set([...CHATTER_MOODS.presse, ...CHATTER_MOODS.pleite]);
    const share = lines.filter((l) => mood.has(l)).length / lines.length;
    expect(share).toBeGreaterThan(0.6);
  });
});

describe('Flurfunk: Spieleraktionen', () => {
  it('Kauf eines Kanals, beim ersten Mal als neuer Kanal', () => {
    const s = rich(quietState());
    const first = events(s, (x) => expect(buyChannel(x, 'kanonenofen')).toBe('ok'));
    expect(first).toEqual([
      expect.objectContaining({
        reaction: 'kanalNeu',
        channel: 'kanonenofen',
        anchor: { kind: 'channel', channel: 'kanonenofen' },
      }),
    ]);
    const again = events(s, (x) => buyChannel(x, 'kanonenofen'));
    expect(again).toEqual([expect.objectContaining({ reaction: 'kauf', key: 'kauf:kanonenofen' })]);
  });

  it('Rückgänge (Jahreswechsel) und Beförderungs-Umbau lösen keinen Kauf aus', () => {
    const s = rich(quietState());
    s.owned.papierkorb = 5;
    expect(events(s, (x) => (x.owned.papierkorb = 0))).toEqual([]);
    const promo = events(s, (x) => {
      x.rank = 2;
      x.owned.papierkorb = 3;
    });
    expect(promo.map((e) => e.reaction)).toEqual(['befoerderung']);
  });

  it('Organigramm: neues Sachgebiet, Wiederbesetzung', () => {
    const s = rich(quietState());
    s.rank = 2;
    const attach = events(s, (x) => attachUnit(x));
    expect(attach).toHaveLength(1);
    expect(attach[0]!.reaction).toBe('sachgebiet');
    expect(attach[0]!.anchor).toEqual({ kind: 'unit', code: s.org.units[0]!.code });
    s.org.units[0]!.staffed = false;
    const restaff = events(s, (x) => (x.org.units[0]!.staffed = true));
    expect(restaff.map((e) => e.reaction)).toEqual(['wiederbesetzung']);
  });

  it('IT-Projekt und Change Request', () => {
    const s = rich(quietState());
    const id = PROJECT_IDS.find(
      (p) => PROJECT_BY_ID[p].type === 'it' && PROJECT_BY_ID[p].minRank === 1,
    )!;
    const started = events(s, (x) => expect(commissionProject(x, id)).toBe('ok'));
    const uid = s.projects.active[0]!.uid;
    expect(started).toEqual([
      expect.objectContaining({ reaction: 'itProjekt', anchor: { kind: 'project', uid } }),
    ]);
    const cr = events(s, (x) => {
      const p = x.projects.active[0]!;
      if (p.type === 'it') p.changeRequests++;
    });
    expect(cr.map((e) => e.reaction)).toEqual(['changeRequest']);
  });

  it('Beratervertrag, Verlängerung und die dritte Verlängerung', () => {
    const s = rich(quietState());
    s.rank = 2;
    const firm = CONSULTING_FIRM_IDS[0]!;
    const hired = events(s, (x) => expect(commissionConsulting(x, firm)).toBe('ok'));
    expect(hired.map((e) => e.reaction)).toEqual(['berater']);
    expect(hired[0]!.anchor).toEqual({ kind: 'consulting' });
    const e = s.consulting.engagements[0]!;
    expect(events(s, () => (e.generation = 1)).map((x) => x.reaction)).toEqual(['verlaengerung']);
    e.generation = 2;
    expect(events(s, () => (e.generation = 3)).map((x) => x.reaction)).toEqual(['verlaengerung3']);
  });

  it('Lobby, Haushaltssperre, Sondermittel, Wahl', () => {
    const s = rich(quietState());
    expect(events(s, (x) => x.lobby.accepted++).map((e) => e.reaction)).toEqual([
      'lobbyAngenommen',
    ]);
    expect(
      events(s, (x) => (x.politics.freezeUntil = x.playTime + 60)).map((e) => e.reaction),
    ).toEqual(['haushaltssperre']);
    expect(events(s, (x) => x.usesThisYear.specialFunds++).map((e) => e.reaction)).toEqual([
      'sondermittel',
    ]);
    expect(
      events(s, (x) => {
        x.politics.lastElection = {
          year: x.year,
          shares: {} as never,
          party: 'x' as never,
          partner: null,
          recount: false,
          scandal: 0,
        };
      }).map((e) => e.reaction),
    ).toEqual(['wahl']);
  });

  it('der Vergleich verändert den Spielstand nicht (auch nicht den Zufall)', () => {
    const s = rich(quietState(42));
    buyChannel(s, 'papierkorb');
    const before = JSON.stringify(s);
    chatterSnapshot(s);
    chatterSituation(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('Flurfunk: Regie', () => {
  const kauf: ChatterEvent = {
    reaction: 'kauf',
    channel: 'papierkorb',
    anchor: { kind: 'channel', channel: 'papierkorb' },
    key: 'kauf:papierkorb',
    priority: 1,
  };
  const sperre: ChatterEvent = {
    reaction: 'haushaltssperre',
    anchor: { kind: 'any' },
    key: 'haushaltssperre',
    priority: 3,
  };

  it('ist deterministisch aus dem Seed', () => {
    const a = new ChatterDirector(5);
    const b = new ChatterDirector(5);
    const seq = (d: ChatterDirector) => Array.from({ length: 20 }, () => d.idleLine(CLERK, CALM));
    expect(seq(a)).toEqual(seq(b));
  });

  it('wiederholt keinen Spruch direkt hintereinander', () => {
    const d = new ChatterDirector(3);
    for (const reaction of ['berater', 'haushaltssperre', 'verlaengerung3'] as const) {
      let last = '';
      for (let i = 0; i < 50; i++) {
        const line = d.reactionLine({ reaction });
        expect(line).not.toBe(last);
        expect(CHATTER_REACTIONS[reaction]).toContain(line);
        last = line;
      }
    }
    let last = '';
    for (let i = 0; i < 100; i++) {
      const line = d.idleLine(CLERK, CALM);
      expect(line).not.toBe(last);
      last = line;
    }
  });

  it('Reaktion kommt sofort, derselbe Anlass erst nach der Sperrfrist wieder', () => {
    const d = new ChatterDirector(1);
    const none = { idle: 0, total: 0 };
    d.push([kauf]);
    expect(d.next(16, CALM, none)).toEqual({ kind: 'reaction', event: kauf });
    d.push([kauf]);
    expect(d.pendingCount).toBe(0);
    for (let t = 0; t < 16_000; t += 1000) d.next(1000, { ...CALM, paused: true }, none);
    d.push([kauf]);
    expect(d.pendingCount).toBe(1);
  });

  it('wichtige Anlässe zuerst, Wartendes verfällt', () => {
    const d = new ChatterDirector(1);
    const none = { idle: 0, total: 0 };
    d.push([kauf, sperre]);
    expect(d.next(16, CALM, none)).toEqual({ kind: 'reaction', event: sperre });
    // Mindestabstand zwischen zwei Reaktionen
    expect(d.next(16, { ...CALM, paused: true }, none)).toBeNull();
    expect(d.next(1500, { ...CALM, paused: true }, none)).toEqual({
      kind: 'reaction',
      event: kauf,
    });
    d.push([{ ...sperre, key: 'x' }]);
    expect(d.next(7000, { ...CALM, paused: true }, none)).toBeNull();
  });

  it('beiläufig: ab und zu, höchstens eine (im Dezember zwei) Blase, nicht im Jahresabschluss', () => {
    const d = new ChatterDirector(9);
    let idle = 0;
    for (let t = 0; t < 120_000; t += 100) {
      if (d.next(100, CALM, { idle: 0, total: 0 })?.kind === 'idle') idle++;
    }
    // Alle 6 bis 12 Sekunden: in zwei Minuten etwa 10 bis 20 Sprüche.
    expect(idle).toBeGreaterThanOrEqual(9);
    expect(idle).toBeLessThanOrEqual(21);
    const busy = new ChatterDirector(9);
    for (let t = 0; t < 60_000; t += 100) {
      expect(busy.next(100, CALM, { idle: 1, total: 1 })).toBeNull();
      expect(
        busy.next(100, { ...CALM, december: true }, { idle: 2, total: MAX_BUBBLES }),
      ).toBeNull();
      expect(busy.next(100, { ...CALM, paused: true }, { idle: 0, total: 0 })).toBeNull();
    }
  });
});

describe('Flurfunk: Einstellung', () => {
  it('liest nur gültige Werte, Standard ist an', () => {
    expect(parseFlurfunkSettings(null)).toEqual({ enabled: true });
    expect(parseFlurfunkSettings('kaputt')).toEqual({ enabled: true });
    expect(parseFlurfunkSettings('{"enabled":"nein"}')).toEqual({ enabled: true });
    expect(parseFlurfunkSettings('{"enabled":false}')).toEqual({ enabled: false });
  });

  it('speichert je Gerät unter eigenem Schlüssel', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    const store = new FlurfunkStore(storage);
    expect(store.settings.value.enabled).toBe(true);
    expect(store.setEnabled(false)).toBe(true);
    expect(data.get(FLURFUNK_SETTINGS_KEY)).toBe('{"enabled":false}');
    expect(new FlurfunkStore(storage).settings.value.enabled).toBe(false);
    expect(new FlurfunkStore(null).setEnabled(false)).toBe(false);
  });
});
