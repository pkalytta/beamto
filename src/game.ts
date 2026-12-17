import { signal } from '@preact/signals';
import { ORDER_IDS, type OrderId } from './content/achievements';
import type { ChannelId } from './content/channels';
import { checkMeta } from './core/achievements';
import {
  advanceTicks,
  approveChannel,
  buyChannel,
  clickBurnDetailed,
  startNextYear,
  type ApproveResult,
  type BuyResult,
} from './core/simulation';
import {
  answerAudit,
  claimGrant,
  fixAccident,
  requestSpecialFunds,
  type AuditAnswer,
  type AuditResult,
  type GrantEffect,
  type SpecialFundsResult,
} from './core/events';
import {
  applyOffline,
  combineReports,
  isDienstschluss,
  skipToYearEnd,
  type OfflineReport,
  type SkipReport,
} from './core/offline';
import { awardSecretOrder, type SecretOrderId } from './core/eggs';
import { holdXmasParty, type XmasPartyResult } from './core/xmasParty';
import {
  buyGear,
  claimGoldenNote,
  type ClickBreakdown,
  type GearResult,
  type GoldenEffect,
} from './core/handwork';
import { randomSeed } from './core/rng';
import {
  exportSave,
  importSave,
  loadGame,
  saveGame,
  SaveError,
  type SaveStorage,
} from './core/save';
import {
  claimMemoryGap,
  commissionReport,
  foundWorkingGroup,
  type CountermeasureResult,
} from './core/scandal';
import { createInitialState, pushNews, type GameState } from './core/state';
import { buyUpgrade, type UpgradeResult } from './core/upgrades';
import {
  acceptOffer,
  acknowledgeAffair,
  declineOffer,
  fileRegisterEntry,
  holdComplianceTraining,
  type LobbyResult,
} from './core/lobby';
import type { ChannelCategory } from './content/channels';
import type { NetworkNodeId } from './content/network';
import { promote } from './core/career';
import { tendNetwork, unlockNode, type CareCheck, type UnlockCheck } from './core/network';
import {
  attachUnit,
  restaffUnit,
  setResponsibility,
  type OrgCheck,
  type PostMode,
} from './core/org';
import { fillAllPosts, fillPost, type FillScope, type PostCheck } from './core/staffing';
import type { PostId } from './content/staffing';
import { STAFFING } from './content/balance';
import type { OrgUnitType } from './content/org';
import type { PromotionRecord } from './core/state';
import type { UpgradeId } from './content/upgrades';
import { DEFAULT_HELP_CHAPTER, type HelpChapterId, type HintId } from './content/help';
import {
  DEFAULT_HINT_SETTINGS,
  loadHintSettings,
  markHintSeen,
  saveHintSettings,
  shouldShowHint,
  type HintSettings,
} from './core/hints';
import {
  acknowledgeQuota,
  closeTutorial,
  reopenTutorial,
  resetTutorial,
  skipTutorial,
} from './core/tutorial';
import {
  acknowledgeCircular,
  acknowledgeElection,
  buyJubileeItem,
  callSupplementary,
  needsCircular,
  type JubileeResult,
} from './core/politics';
import { isCampaign } from './core/politicsEffects';
import {
  confirmPlayerName,
  rerollPlayerName,
  setPlayerName,
  type PlayerName,
  type PlayerNameInput,
} from './core/names';
import type { NameForm } from './content/names';
import type { JubileeItemId } from './content/politics';
import {
  acknowledgeAffairNotice,
  answerDividendClaim,
  approveNachtrag,
  commissionMaut,
  commissionPanzer,
  commissionSchiff,
  decommissionPanzer,
  signMaut,
  type AffairResult,
  type DividendAnswer,
} from './core/affairs';

/** Längster Zeitschritt, der in einem Frame nachsimuliert wird. Längere Pausen behandelt der Dienstschluss. */
const MAX_FRAME_MS = 1000;
/** UI-Aktualisierung mit ca. 10 Hz statt in jedem Frame. */
const UI_INTERVAL_MS = 100;

/** Autosave-Intervall. */
export const AUTOSAVE_MS = 30_000;

/** Woher ein Klick-Verbrennen kam: aus dem UI-Knopf oder von einem Objekt der Szene (Weltkoordinaten). */
export type BurnSource = 'ui' | { x: number; y: number };
/**
 * Meldung eines Klicks an Szene und Ton: Betrag, Herkunft und Zusammensetzung (Schaufel-Anteil, Kombo, Rausch)
 * für die passende Animation.
 */
type BurnListener = (amount: number, source: BurnSource, click?: ClickBreakdown) => void;

export type ImportResult = { ok: true } | { ok: false; error: string };

export interface GameControllerOptions {
  /** Ablage für den Spielstand. Standard: localStorage, falls vorhanden. null = nie speichern. */
  storage?: SaveStorage | null;
  /** Uhr in ms seit 1970 (für Tests austauschbar). Standard: Date.now. */
  now?: () => number;
  /** Liefert den Seed für ein neues Spiel. Standard: randomSeed. */
  seed?: () => number;
}

/** localStorage, falls erreichbar (in privaten Fenstern oder Sandbox-iframes kann der Zugriff werfen). */
function browserStorage(): SaveStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Verbindet den Spielkern mit Szene und UI.
 * Szene und UI ändern den Zustand nur über die Methoden dieser Klasse.
 */
export class GameController {
  state: GameState;
  /** Wird hochgezählt, wenn sich der Zustand sichtbar geändert hat. UI-Komponenten abonnieren das. */
  readonly version = signal(0);
  /** Bericht über den letzten Dienstschluss. null = nichts anzuzeigen. */
  readonly offlineReport = signal<OfflineReport | null>(null);
  /** Zeitpunkt (ms seit 1970) des letzten erfolgreichen Speicherns. null = noch nie. */
  readonly lastSavedAt = signal<number | null>(null);
  /** Neu verliehene Verdienstorden, die noch als Toast „Verliehen“ angezeigt werden (ältester zuerst). */
  readonly orderToasts = signal<readonly OrderId[]>([]);
  /** Personalakte geöffnet? */
  readonly personalakteOpen = signal(false);
  /** Organigramm „ORGA-PLAN 2.0“ geöffnet? */
  readonly orgPlanOpen = signal(false);
  /** Netzwerk-Baum (Seilschaften) geöffnet? */
  readonly networkOpen = signal(false);
  /** In der Szene angeklickter Kanal (Schreibtisch, Rack …), z. B. zum Hervorheben in der Kanal-Liste. */
  readonly selectedChannel = signal<ChannelId | null>(null);
  /** „Dienstanweisung“ (Hilfe) geöffnet? */
  readonly helpOpen = signal(false);
  /** Aufgeschlagenes Kapitel der Dienstanweisung. */
  readonly helpChapter = signal<HelpChapterId>(DEFAULT_HELP_CHAPTER);
  /** Direkt zu einem Kapitel geöffnet (Kontext-Hilfe)? Mobil zeigt die Hilfe dann gleich das Kapitel. */
  readonly helpDeepLink = signal(false);
  /** Erstkontakt-Hinweise: eingeschaltet? schon gelesen? (eigener Speicher-Eintrag, nicht im Spielstand) */
  readonly hintSettings = signal<HintSettings>(DEFAULT_HINT_SETTINGS);
  /** Wartende Umlaufzettel, der erste wird angezeigt. */
  readonly hintQueue = signal<readonly HintId[]>([]);

  private uiAccumulator = 0;
  private readonly burnListeners = new Set<BurnListener>();

  private readonly storage: SaveStorage | null;
  private readonly now: () => number;
  private readonly newSeed: () => number;
  /** Seit wann der Tab verborgen ist (null = sichtbar). Bis dahin ist der Zustand fortgeschrieben. */
  private hiddenAt: number | null = null;
  /** Orden, die schon angekündigt wurden (für die Toasts). */
  private knownOrders = new Set<OrderId>();

  /** Lädt den Spielstand aus dem Speicher und rechnet die Abwesenheit als Dienstschluss an. */
  constructor(options: GameControllerOptions = {}) {
    this.storage = options.storage === undefined ? browserStorage() : options.storage;
    this.now = options.now ?? Date.now;
    this.newSeed = options.seed ?? randomSeed;

    this.hintSettings.value = loadHintSettings(this.storage);
    const loaded = loadGame(this.storage, this.newSeed());
    this.state = loaded.state;
    this.rememberOrders();
    if (loaded.status === 'corrupt') {
      pushNews(
        this.state,
        'Spielstand beschädigt. Die Akte wurde der Registratur übergeben, ein neues Amt eröffnet.',
      );
    }
    if (loaded.lastSeen > 0) this.catchUp(this.now() - loaded.lastSeen);
  }

  /** Pro Frame von der Phaser-Szene aufgerufen. */
  update(deltaMs: number): void {
    const ms = Math.min(Math.max(deltaMs, 0), MAX_FRAME_MS);
    // Haushaltsrundschreiben: Die Uhr steht, bis es abgezeichnet ist (GDD 2.3).
    if (needsCircular(this.state)) return;
    advanceTicks(this.state, ms / 1000);
    this.uiAccumulator += ms;
    if (this.uiAccumulator >= UI_INTERVAL_MS) {
      this.uiAccumulator = 0;
      this.notify();
    }
  }

  clickBurn(source: BurnSource = 'ui'): number {
    const result = clickBurnDetailed(this.state);
    const amount = result?.paid ?? 0;
    if (result) this.burnListeners.forEach((fn) => fn(amount, source, result.click));
    this.afterAction();
    return amount;
  }

  /** Nächste Ausrüstungsstufe für die Belegschaft beschaffen (Schaufel, Schubkarre …). */
  buyGear(): GearResult {
    return this.act(() => buyGear(this.state));
  }

  /** Sonderschein in der Szene angeklickt. */
  claimGoldenNote(): GoldenEffect | null {
    return this.act(() => claimGoldenNote(this.state));
  }

  buy(id: ChannelId): BuyResult {
    return this.act(() => buyChannel(this.state, id));
  }

  approve(id: ChannelId): ApproveResult {
    return this.act(() => approveChannel(this.state, id));
  }

  /** Antrag bewilligen (Upgrade kaufen). */
  buyUpgrade(id: UpgradeId): UpgradeResult {
    return this.act(() => buyUpgrade(this.state, id));
  }

  startNextYear(): void {
    this.act(() => startNextYear(this.state));
  }

  /** Beförderung zum Jahreswechsel annehmen (statt `startNextYear`). */
  promote(): PromotionRecord | null {
    return this.act(() => promote(this.state));
  }

  unlockNode(id: NetworkNodeId): UnlockCheck {
    return this.act(() => unlockNode(this.state, id));
  }

  /** Eine Stufe des Dauerknotens „Netzwerkpflege“ kaufen. */
  tendNetwork(): CareCheck {
    return this.act(() => tendNetwork(this.state));
  }

  /**
   * OE anhängen, optional mit Zuständigkeit. Standard: Sachgebiet unter dem ersten Knoten mit freiem Platz;
   * ab Rang 3 auch Referate und Arbeitsgruppen (`parent` = übergeordnetes Referat eines Sachgebiets).
   */
  attachUnit(
    responsibility: ChannelCategory | null = null,
    type: OrgUnitType = 'sachgebiet',
    parent?: number | null,
  ): OrgCheck {
    return this.act(() => attachUnit(this.state, responsibility, type, parent));
  }

  /** „Stelle ausschreiben“: unbesetzte OE wiederbesetzen. */
  restaffUnit(unitId: number): OrgCheck {
    return this.act(() => restaffUnit(this.state, unitId));
  }

  /**
   * Planstelle besetzen (Stellenplan): Beamtenstelle ausschreiben oder befristet nach Tarif einstellen.
   * `unitId` 0 = eigener Knoten.
   */
  /** Alle freien Stellen einer OE und der OEs darunter besetzen (soweit die Kasse reicht). */
  fillAllPosts(unitId: number, scope: FillScope = 'tree'): number {
    return this.act(() => fillAllPosts(this.state, unitId, scope));
  }

  fillPost(unitId: number, post: PostId, mode: PostMode = 'beamte'): PostCheck {
    return this.act(() => fillPost(this.state, unitId, post, mode));
  }

  setResponsibility(unitId: number, responsibility: ChannelCategory | null): boolean {
    return this.act(() => setResponsibility(this.state, unitId, responsibility));
  }

  /** Kanal in der Szene angeklickt (null = Auswahl aufheben). */
  selectChannel(id: ChannelId | null): void {
    this.selectedChannel.value = id;
  }

  answerAudit(answer: AuditAnswer): AuditResult {
    return this.act(() => answerAudit(this.state, answer));
  }

  fixAccident(): boolean {
    return this.act(() => fixAccident(this.state));
  }

  claimGrant(): GrantEffect | null {
    return this.act(() => claimGrant(this.state));
  }

  /** Kasse leer: Dienstschluss bis zum 31.12. (oder bis wieder Geld da ist). */
  skipToYearEnd(): SkipReport | null {
    return this.act(() => skipToYearEnd(this.state));
  }

  requestSpecialFunds(): SpecialFundsResult {
    return this.act(() => requestSpecialFunds(this.state));
  }

  /** Weihnachtsfeier beantragen (einmal je Haushaltsjahr im Dezember des Spielkalenders). */
  holdXmasParty(): XmasPartyResult {
    return this.act(() => holdXmasParty(this.state));
  }

  commissionReport(): CountermeasureResult {
    return this.act(() => commissionReport(this.state));
  }

  foundWorkingGroup(): CountermeasureResult {
    return this.act(() => foundWorkingGroup(this.state));
  }

  claimMemoryGap(): CountermeasureResult {
    return this.act(() => claimMemoryGap(this.state));
  }

  // --- Lobby (GDD 6.4) ------------------------------------------------------------

  acceptLobbyOffer(): LobbyResult {
    return this.act(() => acceptOffer(this.state));
  }

  declineLobbyOffer(): LobbyResult {
    return this.act(() => declineOffer(this.state));
  }

  fileLobbyRegister(): LobbyResult {
    return this.act(() => fileRegisterEntry(this.state));
  }

  holdComplianceTraining(): LobbyResult {
    return this.act(() => holdComplianceTraining(this.state));
  }

  /** Umlauf zur Lobbyaffäre abzeichnen. */
  acknowledgeLobbyAffair(): boolean {
    return this.act(() => acknowledgeAffair(this.state));
  }

  // --- Wahlen und Haushaltsereignisse (GDD 2.3) ------------------------------

  /** Wahlabend und Koalitionsvertrag gelesen. */
  acknowledgeElection(): void {
    this.act(() => acknowledgeElection(this.state));
  }

  /** Haushaltsrundschreiben abgezeichnet: Die Uhr läuft wieder. */
  acknowledgeCircular(): void {
    this.act(() => acknowledgeCircular(this.state));
  }

  /** Nachtragshaushalt abrufen. Liefert den Betrag (0 = nicht möglich). */
  callSupplementary(): number {
    return this.act(() => callSupplementary(this.state));
  }

  /** Festschrift oder Festakt im Jubiläumsjahr beschaffen. */
  buyJubilee(id: JubileeItemId): JubileeResult {
    return this.act(() => buyJubileeItem(this.state, id));
  }

  // --- Affären und Sondervorhaben (src/core/affairs.ts) ----------------------------

  /** Infrastrukturabgabe beschließen (ab Rang 3). */
  commissionMaut(): AffairResult {
    return this.act(() => commissionMaut(this.state));
  }

  /** Betreiberverträge unterschreiben, bevor das Gericht entschieden hat. */
  signMaut(): AffairResult {
    return this.act(() => signMaut(this.state));
  }

  /** Erstattungsantrag (Dividendenkarussell) prüfen oder auszahlen. */
  answerDividendClaim(answer: DividendAnswer): AffairResult {
    return this.act(() => answerDividendClaim(this.state, answer));
  }

  /** Schützenpanzer „Igel“ beschaffen (ab Rang 4). */
  commissionPanzer(): AffairResult {
    return this.act(() => commissionPanzer(this.state));
  }

  /** Schützenpanzer ausmustern (Nachrüstung endet). */
  decommissionPanzer(): AffairResult {
    return this.act(() => decommissionPanzer(this.state));
  }

  /** Sanierung des Segelschulschiffs beauftragen (ab Rang 2). */
  commissionSchiff(): AffairResult {
    return this.act(() => commissionSchiff(this.state));
  }

  /** Nachtrag der Werft für die nächste Phase bewilligen. */
  approveNachtrag(): AffairResult {
    return this.act(() => approveNachtrag(this.state));
  }

  /** Umlauf zu einer Affäre abzeichnen. */
  acknowledgeAffairNotice(): boolean {
    return this.act(() => acknowledgeAffairNotice(this.state));
  }

  /** Aktion aus einem eigenen UI-Modul (z. B. Projekte): ändert den Zustand, prüft Orden, meldet ans UI. */
  run<T>(fn: (state: GameState) => T): T {
    return this.act(() => fn(this.state));
  }

  /** Easter Egg gefunden (Aktenzeichen rückwärts, Fußnoten): versteckten Orden verleihen (GDD 14). */
  awardSecretOrder(id: SecretOrderId): boolean {
    return this.act(() => awardSecretOrder(this.state, id));
  }

  // --- Einarbeitung, Personalakte, Verdienstorden (M7) -----------------------

  /** Einarbeitungs-Schritt „Mittelabflussquote“ abzeichnen. */
  acknowledgeQuota(): void {
    this.act(() => acknowledgeQuota(this.state));
  }

  /** „Kenntnisnahme ohne Lektüre“: Mappe zuklappen (bringt die gleichnamige Ehrennadel). */
  skipTutorial(): boolean {
    return this.act(() => skipTutorial(this.state));
  }

  /** Mappe wieder hervorholen (Dienstvorschrift). Eine fertige Mappe beginnt von vorn. */
  reopenTutorial(): void {
    this.act(() => reopenTutorial(this.state));
  }

  /** Einarbeitung von vorn beginnen. */
  resetTutorial(): void {
    this.act(() => resetTutorial(this.state));
  }

  /** Erledigte Mappe zu den Akten legen. */
  closeTutorial(): void {
    this.act(() => closeTutorial(this.state));
  }

  // --- Namen (M12) ------------------------------------------------------------------

  /** Namen der Spielfigur eintragen (Einarbeitung oder Personalakte). false = Vor- oder Nachname fehlt. */
  setPlayerName(input: PlayerNameInput): boolean {
    return this.act(() => setPlayerName(this.state, input));
  }

  /** Neuen Namensvorschlag würfeln (verbraucht keinen Spiel-Zufall). */
  rerollPlayerName(form?: NameForm): PlayerName {
    return this.act(() => rerollPlayerName(this.state, form));
  }

  /** Gewürfelten Namen übernehmen. */
  confirmPlayerName(): void {
    this.act(() => confirmPlayerName(this.state));
  }

  openPersonalakte(): void {
    this.personalakteOpen.value = true;
  }

  closePersonalakte(): void {
    this.personalakteOpen.value = false;
  }

  openOrgPlan(): void {
    this.orgPlanOpen.value = true;
    this.showHint('organigramm');
    if (this.state.rank >= STAFFING.minRank) this.showHint('stellenplan');
  }

  closeOrgPlan(): void {
    this.orgPlanOpen.value = false;
  }

  openNetwork(): void {
    this.networkOpen.value = true;
    this.showHint('netzwerk');
  }

  closeNetwork(): void {
    this.networkOpen.value = false;
  }

  // --- Dienstanweisung und Umlaufzettel ------------------------------------------

  /** Dienstanweisung öffnen, optional gleich bei einem Kapitel (Kontext-Hilfe). */
  openHelp(chapter?: HelpChapterId): void {
    if (chapter) this.helpChapter.value = chapter;
    this.helpDeepLink.value = chapter !== undefined;
    this.helpOpen.value = true;
  }

  closeHelp(): void {
    this.helpOpen.value = false;
  }

  /** Umlaufzettel in die Warteschlange stellen, falls eingeschaltet und noch nicht gelesen. */
  showHint(id: HintId): void {
    if (!shouldShowHint(this.hintSettings.value, id) || this.hintQueue.value.includes(id)) return;
    this.hintQueue.value = [...this.hintQueue.value, id];
  }

  /** Den angezeigten Umlaufzettel abzeichnen: gilt als gelesen und erscheint nicht wieder. */
  dismissHint(): void {
    const [current, ...rest] = this.hintQueue.value;
    if (!current) return;
    this.updateHintSettings(markHintSeen(this.hintSettings.value, current));
    this.hintQueue.value = rest;
  }

  /** Umlaufzettel ein- oder ausschalten. Ausschalten räumt wartende Zettel ab. */
  setHintsEnabled(enabled: boolean): void {
    this.updateHintSettings({ ...this.hintSettings.value, enabled });
    if (!enabled) this.hintQueue.value = [];
    else this.checkHints();
  }

  /** Alle Umlaufzettel wieder als ungelesen markieren. */
  resetHints(): void {
    this.updateHintSettings({ ...this.hintSettings.value, seen: [] });
    this.checkHints();
  }

  private updateHintSettings(settings: HintSettings): void {
    this.hintSettings.value = settings;
    saveHintSettings(this.storage, settings);
  }

  /** Erstkontakt mit Systemen, die nicht über einen Knopf geöffnet werden (Rang 2, Prüfung, U-Ausschuss). */
  private checkHints(): void {
    const s = this.state;
    if (!this.hintSettings.value.enabled) return;
    if (s.rank === 2 && !s.yearEnd) this.showHint('rang2');
    if (s.rank === 3 && !s.yearEnd) this.showHint('rang3');
    if (s.rank >= 4 && !s.yearEnd) this.showHint('rang4');
    if (s.audit && !s.yearEnd) this.showHint('rechnungshof');
    if (s.inquiry) this.showHint('ausschuss');
    if (s.lobby.offer && !s.yearEnd) this.showHint('lobby');
    if (isCampaign(s)) this.showHint('wahl');
    if (this.orgPlanOpen.value) this.showHint('organigramm');
    if (this.orgPlanOpen.value && s.rank >= STAFFING.minRank) this.showHint('stellenplan');
    if (this.networkOpen.value) this.showHint('netzwerk');
  }

  /** Den ältesten Toast „Verliehen“ entfernen. */
  dismissOrderToast(): void {
    this.orderToasts.value = this.orderToasts.value.slice(1);
  }

  /** Meldet jeden verbrannten Geldschein (für Animationen in der Szene). */
  onBurn(listener: BurnListener): () => void {
    this.burnListeners.add(listener);
    return () => this.burnListeners.delete(listener);
  }

  // --- Spielstand und Dienstschluss (M5) -----------------------------------

  /** Speichert den Spielstand. Liefert false, wenn kein Speicher verfügbar oder er voll ist. */
  save(): boolean {
    const ok = saveGame(this.storage, this.state, this.lastSeen());
    if (ok) this.lastSavedAt.value = this.now();
    return ok;
  }

  /** Spielstand als Base64-Code zum Kopieren. */
  exportSave(): string {
    return exportSave(this.state, this.lastSeen());
  }

  /** Übernimmt einen Export-Code. Bei ungültigem Code bleibt alles, wie es ist. */
  importSave(code: string): ImportResult {
    let state: GameState;
    try {
      state = importSave(code).state;
    } catch (e) {
      return {
        ok: false,
        error: e instanceof SaveError ? e.message : 'Der Code konnte nicht gelesen werden.',
      };
    }
    // Kein Dienstschluss für importierte Stände, sonst ließen sich Offline-Stunden horten.
    this.state = state;
    this.rememberOrders();
    this.offlineReport.value = null;
    this.save();
    this.notify();
    return { ok: true };
  }

  /** Behörde auflösen: neues Spiel mit neuem Seed. Der alte Spielstand wird überschrieben. */
  reset(): void {
    this.state = createInitialState(this.newSeed());
    this.rememberOrders();
    this.hintQueue.value = [];
    this.offlineReport.value = null;
    this.save();
    this.notify();
  }

  dismissOfflineReport(): void {
    this.offlineReport.value = null;
  }

  /** Tab wird verborgen: Zeitpunkt merken und speichern. */
  handleHidden(): void {
    if (this.hiddenAt === null) this.hiddenAt = this.now();
    this.save();
  }

  /** Tab ist wieder sichtbar: kurze Pausen nachsimulieren, lange als Dienstschluss anrechnen. */
  handleVisible(): void {
    if (this.hiddenAt === null) return;
    const away = this.now() - this.hiddenAt;
    this.hiddenAt = null;
    this.catchUp(away);
    this.save();
    this.notify();
  }

  /**
   * Verbindet Autosave (alle 30 s, bei visibilitychange, pagehide und beforeunload) und
   * Dienstschluss mit der Browserseite. Liefert eine Funktion, die alles wieder abmeldet.
   */
  attachToPage(doc: Document = document, win: Window = window): () => void {
    const onVisibility = (): void => {
      if (doc.visibilityState === 'hidden') this.handleHidden();
      else this.handleVisible();
    };
    const onLeave = (): void => {
      this.save();
    };
    doc.addEventListener('visibilitychange', onVisibility);
    win.addEventListener('pagehide', onLeave);
    win.addEventListener('beforeunload', onLeave);
    const timer = win.setInterval(() => this.save(), AUTOSAVE_MS);
    if (doc.visibilityState === 'hidden') this.handleHidden();

    return () => {
      doc.removeEventListener('visibilitychange', onVisibility);
      win.removeEventListener('pagehide', onLeave);
      win.removeEventListener('beforeunload', onLeave);
      win.clearInterval(timer);
    };
  }

  /** Rechnet eine Abwesenheit von `ms` Millisekunden an (TECH.md Abschnitt 4). */
  private catchUp(ms: number): void {
    const seconds = ms / 1000;
    if (!(seconds > 0)) return;
    if (!isDienstschluss(seconds)) {
      advanceTicks(this.state, seconds);
      return;
    }
    const report = applyOffline(this.state, seconds);
    // Ist das Jahr schon abgeschlossen, gibt es nichts zu berichten.
    if (report.gameSeconds <= 0) return;
    const previous = this.offlineReport.value;
    this.offlineReport.value = previous ? combineReports(previous, report) : report;
  }

  /** Bis zu diesem Zeitpunkt ist der Zustand fortgeschrieben (im Hintergrund steht er still). */
  private lastSeen(): number {
    return this.hiddenAt ?? this.now();
  }

  /** Führt eine Aktion aus, prüft Einarbeitung und Orden und aktualisiert danach das UI. */
  private act<T>(fn: () => T): T {
    const result = fn();
    this.afterAction();
    return result;
  }

  private afterAction(): void {
    checkMeta(this.state);
    this.notify();
  }

  /** Bestehende Orden gelten als angekündigt (nach Laden, Import, Neubeginn). */
  private rememberOrders(): void {
    this.knownOrders = new Set(ORDER_IDS.filter((id) => this.state.orders[id] !== undefined));
    this.orderToasts.value = [];
  }

  /** Neu verliehene Orden in die Toast-Warteschlange stellen. */
  private announceOrders(): void {
    const fresh = ORDER_IDS.filter(
      (id) => this.state.orders[id] !== undefined && !this.knownOrders.has(id),
    );
    if (fresh.length === 0) return;
    fresh.forEach((id) => this.knownOrders.add(id));
    this.orderToasts.value = [...this.orderToasts.value, ...fresh];
  }

  private notify(): void {
    this.announceOrders();
    this.checkHints();
    this.version.value++;
  }
}

export const game = new GameController();
if (typeof document !== 'undefined') game.attachToPage();
