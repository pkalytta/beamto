import { describe, expect, it } from 'vitest';
import { ORDER_BY_ID } from '../src/content/achievements';
import { YEAR_SECONDS } from '../src/content/balance';
import { CHANNEL_BY_ID, CHANNEL_IDS } from '../src/content/channels';
import { HELP_BY_ID, HINTS } from '../src/content/help';
import {
  LOBBY,
  LOBBY_OFFER_BY_ID,
  LOBBY_OFFER_IDS,
  LOBBY_OFFERS,
  type LobbyOfferDef,
  type LobbyOfferId,
} from '../src/content/lobby';
import { checkOrders } from '../src/core/achievements';
import { channelRate, filesRate, nextPrice } from '../src/core/economy';
import { formatMoney, formatNumber, formatPercent } from '../src/core/format';
import {
  acceptOffer,
  acknowledgeAffair,
  affairTarget,
  declineOffer,
  eligibleOffers,
  fileRegisterEntry,
  holdComplianceTraining,
  lobbyLevel,
  presentOffer,
  registerCost,
  startAffair,
  trainingCost,
  updateLobby,
} from '../src/core/lobby';
import { applyOffline } from '../src/core/offline';
import { deserialize, serialize, type SaveStorage } from '../src/core/save';
import { scandalForSpending } from '../src/core/scandal';
import { advance, advanceTicks, buyChannel, canBuy, startNextYear } from '../src/core/simulation';
import { createInitialState, type GameState } from '../src/core/state';
import { GameController } from '../src/game';
import { quietState } from './helpers';

/** Ruhiger Spielstand im zweiten Haushaltsjahr (Angebote erlaubt), mit ein paar Kanälen. */
function lobbyState(seed = 1): GameState {
  const s = quietState(seed);
  s.playTime = LOBBY.firstOfferAt + 1;
  s.owned.kanonenofen = 4;
  s.owned.fortbildung = 2;
  s.owned.fachtagung = 1;
  s.owned.lizenzen = 1;
  s.approved.fachtagung = true;
  s.approved.lizenzen = true;
  s.budget = 1_000_000;
  s.cash = 1_000_000;
  s.files = 500;
  return s;
}

/** Simuliert `seconds` nur die Lobby (ohne Wirtschaft), mit fortlaufender Spielzeit. */
function tickLobby(s: GameState, seconds: number, dt = 0.1): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    updateLobby(s, dt);
    s.playTime += dt;
  }
}

describe('Lobby: Inhalte', () => {
  it('hat die vier Verbände aus dem GDD und weitere, alle mit Absender und Wirkung', () => {
    expect(LOBBY_OFFERS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(LOBBY_OFFER_IDS).size).toBe(LOBBY_OFFERS.length);
    const senders = LOBBY_OFFERS.map((o) => o.sender).join(' | ');
    for (const name of [
      'Verband der Tagungshotellerie e. V.',
      'Bundesvereinigung Beratender Berater',
      'Initiative Digitale Souveränität (gesponsert von Lizenzhaus AG)',
    ]) {
      expect(senders).toContain(name);
    }
    expect(LOBBY_OFFERS.some((o) => o.gift.includes('Parlamentarischen Abend'))).toBe(true);
    for (const o of LOBBY_OFFERS) {
      expect(o.lobby).toBeGreaterThan(0);
      expect(o.lobby).toBeLessThan(0.5);
      if ('channel' in o.effect) expect(CHANNEL_IDS).toContain(o.effect.channel);
    }
    // Rang 1 und Rang 2 haben eigene Verbände.
    expect(
      (LOBBY_OFFERS as readonly LobbyOfferDef[]).filter((o) => (o.minRank ?? 1) === 1).length,
    ).toBeGreaterThanOrEqual(5);
    expect(
      (LOBBY_OFFERS as readonly LobbyOfferDef[]).filter((o) => (o.minRank ?? 1) === 2).length,
    ).toBeGreaterThanOrEqual(3);
  });
});

describe('Lobby: Meter und Angebote', () => {
  it('beginnt leer und hat einen eigenen Zufallsstrom', () => {
    const s = createInitialState(7);
    expect(s.lobby.meter).toBe(0);
    expect(s.lobby.offer).toBeNull();
    expect(s.lobby.rng).not.toBe(s.rng);
    expect(lobbyLevel(s)).toBe(0);
  });

  it('klingt langsam ab', () => {
    const s = lobbyState();
    s.lobby.meter = 0.5;
    s.lobby.cooldownUntil = Number.POSITIVE_INFINITY;
    tickLobby(s, 100);
    expect(s.lobby.meter).toBeCloseTo(0.5 - 100 * LOBBY.decayPerSecond, 6);
    tickLobby(s, YEAR_SECONDS * 5);
    expect(s.lobby.meter).toBe(0);
  });

  it('bringt im ersten Haushaltsjahr keine Angebote', () => {
    const s = quietState();
    s.owned.kanonenofen = 3;
    advanceTicks(s, YEAR_SECONDS - 1);
    expect(s.lobby.offer).toBeNull();
    expect(s.lobby.lastOffer).toBeNull();
  });

  it('würfelt Angebote deterministisch mit eigenem Zufall und lässt state.rng unberührt', () => {
    const run = (seed: number): (LobbyOfferId | null)[] => {
      const s = lobbyState(seed);
      const rng = s.rng;
      const seen: (LobbyOfferId | null)[] = [];
      for (let i = 0; i < 6000; i++) {
        updateLobby(s, 0.1);
        s.playTime += 0.1;
        if (s.lobby.offer && seen[seen.length - 1] !== s.lobby.offer.id) {
          seen.push(s.lobby.offer.id);
        }
      }
      expect(s.rng).toBe(rng);
      return seen;
    };
    const a = run(3);
    expect(a.length).toBeGreaterThan(2);
    expect(run(3)).toEqual(a);
    expect(run(4)).not.toEqual(a);
    // Nie zweimal derselbe Verband hintereinander.
    for (let i = 1; i < a.length; i++) expect(a[i]).not.toBe(a[i - 1]);
  });

  it('schickt nur Verbände, deren Angebot gerade nützt', () => {
    const s = quietState();
    s.playTime = LOBBY.firstOfferAt + 1;
    // Nichts vorhanden: nur Papier und Parlamentarischer Abend, und die Berater (Gutachten-Genehmigung)
    expect(eligibleOffers(s).sort()).toEqual(['berater', 'papier', 'parlamentarischer-abend']);
    s.approved.gutachten = true;
    s.owned.kanonenofen = 1;
    expect(eligibleOffers(s)).toContain('ofenbau');
    expect(eligibleOffers(s)).not.toContain('berater');
    expect(eligibleOffers(s)).not.toContain('druckerei');
    s.rank = 2;
    s.owned.broschuere = 1;
    expect(eligibleOffers(s)).toContain('druckerei');
  });

  it('lässt ignorierte Angebote verfallen und macht danach Pause', () => {
    const s = lobbyState();
    presentOffer(s, 'ofenbau');
    tickLobby(s, LOBBY.visibleSeconds + 0.2);
    expect(s.lobby.offer).toBeNull();
    expect(s.lobby.meter).toBe(0);
    expect(s.lobby.cooldownUntil).toBeGreaterThan(s.playTime + LOBBY.cooldownSeconds - 1);
  });

  it('bringt im Dienstschluss keine Angebote', () => {
    const s = lobbyState();
    s.lobby.meter = 0.4;
    applyOffline(s, 4 * 60 * 60);
    expect(s.lobby.offer).toBeNull();
    expect(s.lobby.meter).toBeLessThan(0.4);
  });
});

describe('Lobby: Annehmen und Ablehnen', () => {
  it('Kanal-Vergünstigung erhöht die Rate für die Laufzeit und füllt das Meter', () => {
    const s = lobbyState();
    const before = channelRate(s, 'fachtagung');
    presentOffer(s, 'tagungshotellerie');
    expect(acceptOffer(s)).toBe('ok');
    expect(s.lobby.offer).toBeNull();
    expect(s.lobby.meter).toBeCloseTo(LOBBY_OFFER_BY_ID.tagungshotellerie.lobby);
    expect(s.lobby.accepted).toBe(1);
    expect(channelRate(s, 'fachtagung')).toBeCloseTo(before * 2);
    expect(channelRate(s, 'kanonenofen')).toBeGreaterThan(0);
    expect(s.news[0]).toBeDefined();
    tickLobby(s, YEAR_SECONDS / 2 + 1);
    expect(s.lobby.boosts).toEqual([]);
    expect(channelRate(s, 'fachtagung')).toBeCloseTo(before);
  });

  it('Preis-, Vorgänge- und Skandal-Vergünstigungen wirken über die Modifikatoren', () => {
    const s = lobbyState();
    s.rank = 2;
    s.owned.dienstwagen = 2;
    const price = nextPrice(s, 'dienstwagen');
    const files = filesRate(s);
    const scandal = scandalForSpending(s, 1000, 1);
    for (const id of ['autohaus', 'papier', 'parlamentarischer-abend'] as const) {
      presentOffer(s, id);
      expect(acceptOffer(s)).toBe('ok');
    }
    expect(nextPrice(s, 'dienstwagen')).toBe(Math.ceil(price * 0.75));
    expect(filesRate(s)).toBeCloseTo(files * 1.25);
    expect(scandalForSpending(s, 1000, 1)).toBeCloseTo(scandal * 0.6);
  });

  it('Berater genehmigen das Gutachten sofort und ohne Vorgänge', () => {
    const s = lobbyState();
    const files = s.files;
    presentOffer(s, 'berater');
    acceptOffer(s);
    expect(s.approved.gutachten).toBe(true);
    expect(s.files).toBe(files);
    expect(canBuy(s, 'gutachten')).toBe('ok');
  });

  it('Absage-Schreiben kostet Vorgänge und senkt das Meter', () => {
    const s = lobbyState();
    s.lobby.meter = 0.5;
    presentOffer(s, 'ofenbau');
    expect(declineOffer(s)).toBe('ok');
    expect(s.files).toBe(500 - LOBBY.declineFiles);
    expect(s.lobby.meter).toBeCloseTo(0.5 - LOBBY.declineEffect);
    expect(s.lobby.declined).toBe(1);
    expect(declineOffer(s)).toBe('no-offer');
    presentOffer(s, 'papier');
    s.files = 0;
    expect(declineOffer(s)).toBe('too-expensive');
    expect(s.lobby.offer).not.toBeNull();
  });

  it('nichts geht ohne Angebot oder nach dem Jahresabschluss', () => {
    const s = lobbyState();
    expect(acceptOffer(s)).toBe('no-offer');
    presentOffer(s, 'papier');
    s.yearEnd = {
      year: s.year,
      budget: 1,
      spent: 1,
      quota: 1,
      rest: 0,
      reprimands: 0,
      peakScandal: 0,
      nextBudget: 1,
    };
    expect(acceptOffer(s)).toBe('not-possible');
    expect(fileRegisterEntry(s)).toBe('not-possible');
  });
});

describe('Lobby: Lobbyaffäre', () => {
  it('bei 100 %: Skandal +50 %, Boni weg, größter beteiligter Kanal ein Jahr gesperrt, Vermerk', () => {
    const s = lobbyState();
    presentOffer(s, 'ofenbau');
    acceptOffer(s);
    s.lobby.meter = 0.9;
    s.scandal = 0.1;
    // Lizenzen sind der größere Posten unter den beteiligten Kanälen.
    presentOffer(s, 'souveraenitaet');
    expect(affairTarget(s, 'lizenzen')).toBe('lizenzen');
    expect(acceptOffer(s)).toBe('ok');

    expect(s.lobby.affairs).toBe(1);
    expect(s.scandal).toBeCloseTo(0.1 + LOBBY.affairScandal);
    expect(s.lobby.boosts).toEqual([]);
    expect(s.lobby.meter).toBe(LOBBY.afterAffair);
    expect(s.lobby.block?.channel).toBe('lizenzen');
    expect(channelRate(s, 'lizenzen')).toBe(0);
    expect(canBuy(s, 'lizenzen')).toBe('blocked');
    expect(buyChannel(s, 'lizenzen')).toBe('blocked');
    expect(channelRate(s, 'kanonenofen')).toBeGreaterThan(0);
    expect(s.notes.at(-1)).toMatchObject({ kind: 'lobby', channel: 'lizenzen', year: s.year });
    expect(s.lobby.notice?.channel).toBe('lizenzen');
    expect(acknowledgeAffair(s)).toBe(true);
    expect(s.lobby.notice).toBeNull();

    // Pause für Verbände, dann läuft die Sperre ab.
    expect(s.lobby.cooldownUntil).toBeGreaterThanOrEqual(s.playTime + LOBBY.affairCooldownSeconds);
    tickLobby(s, LOBBY.blockSeconds + 1);
    expect(s.lobby.block).toBeNull();
    expect(canBuy(s, 'lizenzen')).not.toBe('blocked');
    expect(s.news.some((n) => n.includes('Vergabesperre aufgehoben'))).toBe(true);
  });

  it('ohne beteiligten Kanal trifft es den größten Posten, ohne Kanäle gibt es keine Sperre', () => {
    const s = lobbyState();
    expect(affairTarget(s)).toBe('lizenzen');
    const empty = quietState();
    startAffair(empty);
    expect(empty.lobby.block).toBeNull();
    expect(empty.notes.at(-1)?.kind).toBe('lobby');
  });

  it('eine Affäre bei hohem Skandal setzt den U-Ausschuss ein', () => {
    const s = lobbyState();
    s.scandal = 0.6;
    startAffair(s);
    expect(s.inquiry).not.toBeNull();
  });

  it('verleiht „Offenes Ohr“ und „Landschaftspflege“', () => {
    const s = lobbyState();
    s.lobby.accepted = ORDER_BY_ID.offenesohr.goal;
    startAffair(s);
    expect(checkOrders(s)).toEqual(expect.arrayContaining(['offenesohr', 'landschaftspflege']));
  });
});

describe('Lobby: Gegenmaßnahmen', () => {
  it('Lobbyregister kostet Vorgänge, Compliance-Schulung Geld (als Abfluss), beide steigen im Jahr', () => {
    const s = lobbyState();
    s.lobby.meter = 0.9;
    const files = s.files;
    const register = registerCost(s);
    expect(register).toBe(LOBBY.registerFiles);
    expect(fileRegisterEntry(s)).toBe('ok');
    expect(s.files).toBe(files - register);
    expect(s.lobby.meter).toBeCloseTo(0.9 - LOBBY.registerEffect);
    expect(registerCost(s)).toBe(Math.ceil(LOBBY.registerFiles * LOBBY.costGrowth));

    const training = trainingCost(s);
    expect(training).toBe(Math.ceil(s.budget * LOBBY.trainingBudgetShare));
    const spent = s.spentThisYear;
    expect(holdComplianceTraining(s)).toBe('ok');
    expect(s.spentThisYear).toBe(spent + training);
    expect(s.lobby.meter).toBeCloseTo(0.9 - LOBBY.registerEffect - LOBBY.trainingEffect);
    expect(trainingCost(s)).toBe(Math.ceil(training * LOBBY.costGrowth));

    s.files = 0;
    expect(fileRegisterEntry(s)).toBe('too-expensive');
    s.cash = 0;
    expect(holdComplianceTraining(s)).toBe('too-expensive');
  });

  it('Kosten beginnen jedes Haushaltsjahr von vorn, ohne leeres Meter geht nichts', () => {
    const s = lobbyState();
    s.lobby.meter = 1;
    fileRegisterEntry(s);
    fileRegisterEntry(s);
    expect(registerCost(s)).toBeGreaterThan(LOBBY.registerFiles);
    advance(s, YEAR_SECONDS);
    startNextYear(s);
    expect(registerCost(s)).toBe(LOBBY.registerFiles);
    expect(trainingCost(s)).toBe(
      Math.ceil(Math.max(LOBBY.trainingMinCost, s.budget * LOBBY.trainingBudgetShare)),
    );
    s.lobby.meter = 0;
    s.files = 1000;
    expect(fileRegisterEntry(s)).toBe('not-possible');
  });
});

describe('Lobby: Spielstand', () => {
  it('übersteht Speichern und Laden vollständig (auch Unendlich)', () => {
    const s = lobbyState();
    presentOffer(s, 'tagungshotellerie');
    acceptOffer(s);
    presentOffer(s, 'papier');
    s.lobby.block = { channel: 'kanonenofen', until: 9999 };
    s.lobby.cooldownUntil = Number.POSITIVE_INFINITY;
    s.lobby.uses = { year: s.year, register: 2, training: 1 };
    s.lobby.notice = { year: s.year, month: 3, channel: 'kanonenofen' };
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.lobby).toEqual(s.lobby);
  });

  it('lädt alte Spielstände ohne Lobby mit leerer Besucherliste', () => {
    const s = lobbyState(9);
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    delete raw.state.lobby;
    const loaded = deserialize(JSON.stringify(raw)).state;
    expect(loaded.lobby).toEqual(createInitialState(9).lobby);
  });

  it('verwirft Unsinn: unbekannte Verbände und Kanäle, Zahlen außerhalb des Bereichs', () => {
    const s = lobbyState();
    const raw = JSON.parse(serialize(s, 0)) as { state: Record<string, unknown> };
    raw.state.lobby = {
      rng: 'x',
      meter: 7,
      offer: { id: 'echter-verband', expiresAt: 5 },
      boosts: [
        { offer: 'papier', until: 10 },
        { offer: 'papier', until: 20 },
        { offer: 'gibtsnicht' },
        3,
      ],
      block: { channel: 'raumschiff', until: 10 },
      uses: { year: -1, register: 'viel' },
      accepted: -4,
      notice: { year: 2030, month: 44, channel: 'raumschiff' },
    };
    const loaded = deserialize(JSON.stringify(raw)).state.lobby;
    expect(loaded.meter).toBe(1);
    expect(loaded.offer).toBeNull();
    expect(loaded.boosts).toEqual([{ offer: 'papier', until: 10 }]);
    expect(loaded.block).toBeNull();
    expect(loaded.uses).toEqual({ year: 0, register: 0, training: 0 });
    expect(loaded.accepted).toBe(0);
    expect(loaded.notice).toEqual({ year: 2030, month: 11, channel: null });
    expect(typeof loaded.rng).toBe('number');
  });

  it('Vermerke zur Lobbyaffäre behalten den Kanal', () => {
    const s = lobbyState();
    startAffair(s);
    const loaded = deserialize(serialize(s, 0)).state;
    expect(loaded.notes.at(-1)).toEqual(s.notes.at(-1));
  });
});

describe('Lobby: Dienstanweisung und Controller', () => {
  it('nennt die Werte aus den Konstanten', () => {
    const chapter = HELP_BY_ID.lobby;
    const text = chapter.sections
      .flatMap((sec) => [
        sec.title,
        ...sec.text,
        ...(sec.facts ?? []).map((f) => `${f.label} ${f.value}`),
      ])
      .join('\n');
    expect(text).toContain(`+${formatPercent(LOBBY.affairScandal, 0)}`);
    expect(text).toContain(`${formatNumber(LOBBY.registerFiles)} Vorgänge`);
    expect(text).toContain(formatMoney(LOBBY.trainingMinCost));
    for (const o of LOBBY_OFFERS) expect(text).toContain(o.sender);
    expect(HINTS.lobby.chapter).toBe('lobby');
    expect(HINTS.lobby.text).toContain(formatNumber(LOBBY.declineFiles));
    expect(chapter.live?.(lobbyState()).length).toBeGreaterThan(3);
  });

  it('Controller: Umlaufzettel beim ersten Angebot, Annehmen, Absagen, Gegenmaßnahmen', () => {
    const items = new Map<string, string>();
    const storage: SaveStorage = {
      getItem: (k) => items.get(k) ?? null,
      setItem: (k, v) => void items.set(k, v),
    };
    const game = new GameController({ storage, now: () => 1_000, seed: () => 3 });
    game.state = lobbyState(3);
    presentOffer(game.state, 'papier');
    game.update(150);
    expect(game.hintQueue.value).toContain('lobby');
    expect(game.acceptLobbyOffer()).toBe('ok');
    presentOffer(game.state, 'ofenbau');
    expect(game.declineLobbyOffer()).toBe('ok');
    expect(game.fileLobbyRegister()).toBe('ok');
    expect(game.holdComplianceTraining()).toBe('not-possible');
    game.state.lobby.meter = 0.99;
    presentOffer(game.state, 'parlamentarischer-abend');
    game.acceptLobbyOffer();
    expect(game.state.lobby.notice).not.toBeNull();
    expect(game.acknowledgeLobbyAffair()).toBe(true);
  });

  it('Kanalnamen in den Verbandstexten sind echte Kanäle', () => {
    for (const o of LOBBY_OFFERS) {
      if ('channel' in o.effect)
        expect(CHANNEL_BY_ID[o.effect.channel].name.length).toBeGreaterThan(3);
    }
  });
});
