import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameController } from '../game';
import { createPhaserGame } from '../scene/createGame';
import { specialFundsAvailable } from '../core/events';
import { formatFactor, formatMoney } from '../core/format';
import { comboMultiplier, isFrenzyActive, nextClickValue } from '../core/handwork';
import { burnItem } from '../content/handwork';
import { HANDWORK } from '../content/balance';
import { attention } from './attentionStore';
import { AuditModal } from './AuditModal';
import { AffairNoticeModal, DividendModal } from './AffairModals';
import { IntroModal } from './IntroModal';
import { ChannelPanel } from './ChannelPanel';
import { ConsultingAffairModal, ConsultingPortal } from './ConsultingPortal';
import { AccidentToast, GrantFlyer, RushBanner } from './EventToasts';
import { EasterEggs } from './EasterEggs';
import { HelpDialog } from './HelpDialog';
import { HintNote } from './HintNote';
import { LobbyAffairModal, LobbyOfferCard, LobbyPanel } from './Lobby';
import { MobileTabBar, mobileTab } from './MobileNav';
import { MobileTopBar } from './MobileTopBar';
import { NetworkDialog } from './NetworkDialog';
import { PoliticsModals } from './PoliticsModals';
import { PressPanel } from './PressPanel';
import { IncidentToast, ProjectPortal } from './ProjectPortal';
import { OrderToast } from './OrderToast';
import { OrgPlan } from './OrgPlan';
import { Personalakte, PersonalakteContent } from './Personalakte';
import { Scoreboard } from './Scoreboard';
import { SettingsDialog } from './SettingsDialog';
import { SpecialFundsButton } from './SpecialFundsButton';
import { SkipYearButton } from './SkipYearButton';
import { canSkipToYearEnd } from '../core/offline';
import { XmasBoostBanner } from './XmasParty';
import { GoldenNoteFlyer } from './GoldenNote';
import { Digits } from './Digits';
import { SummaryPanel } from './SummaryPanel';
import { Ticker } from './Ticker';
import { TopBar } from './TopBar';
import { TutorialCard } from './TutorialCard';
import { WelcomeBackModal } from './WelcomeBackModal';
import { YearEndModal } from './YearEndModal';

export function App({ game }: { game: GameController }) {
  // Abonniert die UI-Aktualisierung (ca. 10 Hz). Alle Kinder lesen danach direkt aus game.state.
  void game.version.value;
  const [settingsOpen, setSettingsOpen] = useState(false);

  const openSettings = () => setSettingsOpen(true);

  // Hinweis-Punkte: beim ersten Start und nach Spielwechsel gilt Vorhandenes als gesehen.
  useEffect(() => {
    attention.sync(game);
  });

  // Desktop (ab lg): Kopfzeile, drei Spalten, Ticker. Mobil (GDD 12.2): kompakte Kopfzeile, Szene fest oben,
  // darunter der Inhalt des aktiven Reiters und unten die Reiterleiste. Welcher Inhalt zu welchem Reiter
  // gehört, steht in data-tab; die Wrapper sind ab lg „display: contents“ und verändern das Raster nicht.
  return (
    <div class="flex h-dvh flex-col max-lg:pr-[env(safe-area-inset-right)] max-lg:pl-[env(safe-area-inset-left)] lg:h-full lg:min-h-full">
      <MobileTopBar game={game} onOpenSettings={openSettings} />
      <div class="hidden lg:contents">
        <TopBar game={game} onOpenSettings={openSettings} />
      </div>
      <main
        data-active-tab={mobileTab.value}
        class="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[360px_1fr_300px] lg:items-stretch lg:gap-4 lg:p-4"
      >
        <ScenePanel game={game} />
        <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-3 lg:contents">
          <div data-tab="kanaele" class="lg:contents">
            <ChannelPanel game={game} />
          </div>
          <div data-tab="haushalt" class="lg:contents">
            <SummaryPanel game={game} />
          </div>
          {/* Nur mobil: Presse als eigener Reiter mit Ticker; auf dem Desktop steckt PressPanel in SummaryPanel. */}
          <div data-tab="presse" class="flex flex-col gap-3 lg:hidden">
            <Ticker game={game} />
            <PressPanel game={game} />
            <LobbyPanel game={game} />
          </div>
          <div data-tab="akte" class="flex min-h-[60vh] flex-col lg:hidden">
            <PersonalakteContent game={game} embedded />
          </div>
        </div>
      </main>
      <div class="hidden lg:contents">
        <Ticker game={game} />
      </div>
      <TutorialCard game={game} placement="mobile" />
      <MobileTabBar game={game} />
      <div class="fixed inset-x-2 top-[calc(env(safe-area-inset-top)+60px)] z-10 flex justify-center lg:inset-x-auto lg:top-auto lg:right-4 lg:bottom-16 lg:block">
        <AccidentToast game={game} />
        <IncidentToast game={game} />
      </div>
      <AuditModal game={game} />
      <DividendModal game={game} />
      <AffairNoticeModal game={game} />
      <LobbyAffairModal game={game} />
      <ConsultingAffairModal game={game} />
      <YearEndModal game={game} />
      <PoliticsModals game={game} />
      <WelcomeBackModal game={game} />
      {settingsOpen && <SettingsDialog game={game} onClose={() => setSettingsOpen(false)} />}
      <Personalakte game={game} />
      <OrgPlan game={game} />
      <ProjectPortal game={game} />
      <ConsultingPortal game={game} />
      <NetworkDialog game={game} />
      <Scoreboard game={game} />
      <OrderToast game={game} />
      <HintNote game={game} />
      <HelpDialog game={game} />
      <EasterEggs game={game} />
      <IntroModal game={game} />
    </div>
  );
}

function ScenePanel({ game }: { game: GameController }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host.current) return;
    const phaser = createPhaserGame(host.current, game);
    // Für Tests im Dev-Server: window.phaser (Szene über phaser.scene.getScene(...)).
    if (import.meta.env.DEV) Object.assign(window, { phaser });
    return () => phaser.destroy(true);
  }, [game]);

  return (
    <section
      aria-label="Isometrische Spielszene"
      class="relative order-first flex h-[40dvh] min-w-0 shrink-0 flex-col overflow-hidden border-y-2 border-pc-dark bg-night lg:h-auto lg:min-h-0 lg:shrink lg:overflow-visible lg:border-2 lg:shadow-hard lg:order-none lg:col-start-2 lg:row-start-1"
    >
      <div ref={host} class="min-h-0 flex-1 overflow-hidden lg:min-h-[320px]" />
      <RushBanner game={game} />
      <XmasBoostBanner game={game} />
      <GrantFlyer game={game} />
      <GoldenNoteFlyer game={game} />
      <LobbyOfferCard game={game} />
      <TutorialCard game={game} placement="scene" />
      <div class="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center lg:bottom-6">
        <div class="pointer-events-auto">
          {canSkipToYearEnd(game.state) ? (
            <div class="flex flex-wrap items-end justify-center gap-3">
              {specialFundsAvailable(game.state) && <SpecialFundsButton game={game} large />}
              <SkipYearButton game={game} large />
            </div>
          ) : (
            <BurnButton game={game} />
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Verbrennen-Knopf (GDD 5.2): Das Brenngut wächst mit dem Rang (Geldschein → Bündel → Koffer → Palette →
 * Anordnung). Darüber hängen Kombo und Klickrausch als Stempel.
 */
function BurnButton({ game }: { game: GameController }) {
  // Abonniert die UI-Aktualisierung (Kombo verfällt laufend, Betrag wächst mit dem Ansatz).
  void game.version.value;
  const s = game.state;
  const item = burnItem(s.rank);
  const value = formatMoney(nextClickValue(s));
  const combo = comboMultiplier(s);
  const frenzy = isFrenzyActive(s);
  return (
    <div class="relative">
      {(combo > 1.05 || frenzy) && (
        <p
          class="pointer-events-none absolute -top-7 right-0 z-10 rotate-2 border-[3px] border-double border-fire bg-night px-2 whitespace-nowrap text-ember"
          aria-live="polite"
        >
          {frenzy && (
            <>
              <span class="font-display text-sm uppercase">Klickrausch</span>{' '}
              <Digits
                class="font-pc text-xl leading-5"
                text={`${formatFactor(HANDWORK.frenzyMultiplier)} ${Math.ceil(s.handwork.frenzyUntil - s.playTime)} s`}
              />
              {combo > 1.05 && ' · '}
            </>
          )}
          {combo > 1.05 && (
            <>
              <span class="font-display text-sm uppercase">Kombo</span>{' '}
              <Digits
                class="font-pc text-xl leading-5"
                text={formatFactor(Math.floor(combo * 10) / 10)}
              />
            </>
          )}
        </p>
      )}
      <button
        type="button"
        class="stamp stamp-red -rotate-1 px-3 py-1 shadow-hard lg:px-8 lg:py-3"
        data-burn-item={item.particle}
        onClick={() => game.clickBurn()}
      >
        <span class="block text-[16px] leading-5 lg:text-[24px] lg:leading-7">
          {item.noun} verbrennen
        </span>
        <span class="block font-body text-sm normal-case tracking-normal max-lg:hidden">
          <Digits class="font-pc text-lg leading-4" text={`−${value}`} /> Sofortabfluss · oder auf
          einen Ofen klicken
        </span>
        <span class="block font-body text-xs whitespace-nowrap normal-case tracking-normal lg:hidden">
          <Digits class="font-pc text-base leading-4" text={`−${value}`} /> je Klick
        </span>
      </button>
    </div>
  );
}
