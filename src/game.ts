import { signal } from '@preact/signals';
import { ORDER_IDS, type OrderId } from './content/achievements';
import type { ChannelId } from './content/channels';
import { checkMeta } from './core/achievements';
import {
  advanceTicks,
  approveChannel,
  buyChannel,
  clickBurn,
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
import { applyOffline, combineReports, isDienstschluss, type OfflineReport } from './core/offline';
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
import type { ChannelCategory } from './content/channels';
import type { NetworkNodeId } from './content/network';
import { promote } from './core/career';
import { unlockNode, type UnlockCheck } from './core/network';
import { attachUnit, restaffUnit, setResponsibility, type OrgCheck } from './core/org';
import type { PromotionRecord } from './core/state';
import type { UpgradeId } from './content/upgrades';
import {
  acknowledgeQuota,
  closeTutorial,
  reopenTutorial,
  resetTutorial,
  skipTutorial,
} from './core/tutorial';

/** Längster Zeitschritt, der in einem Frame nachsimuliert wird. Längere Pausen behandelt der Dienstschluss. */
const MAX_FRAME_MS = 1000;
/** UI-Aktualisierung mit ca. 10 Hz statt in jedem Frame. */
const UI_INTERVAL_MS = 100;

/** Autosave-Intervall. */
export const AUTOSAVE_MS = 30_000;

/** Woher ein Klick-Verbrennen kam: aus dem UI-Knopf oder von einem Objekt der Szene (Weltkoordinaten). */
export type BurnSource = 'ui' | { x: number; y: number };
type BurnListener = (amount: number, source: BurnSource) => void;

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
    advanceTicks(this.state, ms / 1000);
    this.uiAccumulator += ms;
    if (this.uiAccumulator >= UI_INTERVAL_MS) {
      this.uiAccumulator = 0;
      this.notify();
    }
  }

  clickBurn(source: BurnSource = 'ui'): number {
    const amount = clickBurn(this.state);
    if (amount > 0) this.burnListeners.forEach((fn) => fn(amount, source));
    this.afterAction();
    return amount;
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

  /** Sachgebiet anhängen, optional mit Zuständigkeit. */
  attachUnit(responsibility: ChannelCategory | null = null): OrgCheck {
    return this.act(() => attachUnit(this.state, responsibility));
  }

  /** „Stelle ausschreiben“: unbesetzte OE wiederbesetzen. */
  restaffUnit(unitId: number): OrgCheck {
    return this.act(() => restaffUnit(this.state, unitId));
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

  requestSpecialFunds(): SpecialFundsResult {
    return this.act(() => requestSpecialFunds(this.state));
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

  openPersonalakte(): void {
    this.personalakteOpen.value = true;
  }

  closePersonalakte(): void {
    this.personalakteOpen.value = false;
  }

  openOrgPlan(): void {
    this.orgPlanOpen.value = true;
  }

  closeOrgPlan(): void {
    this.orgPlanOpen.value = false;
  }

  openNetwork(): void {
    this.networkOpen.value = true;
  }

  closeNetwork(): void {
    this.networkOpen.value = false;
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
    this.version.value++;
  }
}

export const game = new GameController();
if (typeof document !== 'undefined') game.attachToPage();
