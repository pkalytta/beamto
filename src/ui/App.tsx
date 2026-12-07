import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameController } from '../game';
import { createPhaserGame } from '../scene/createGame';
import { specialFundsAvailable } from '../core/events';
import { AuditModal } from './AuditModal';
import { ChannelPanel } from './ChannelPanel';
import { AccidentToast, GrantFlyer, RushBanner } from './EventToasts';
import { OrderToast } from './OrderToast';
import { Personalakte } from './Personalakte';
import { SettingsDialog } from './SettingsDialog';
import { SpecialFundsButton } from './SpecialFundsButton';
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

  return (
    <div class="flex min-h-full flex-col lg:h-full">
      <TopBar game={game} onOpenSettings={() => setSettingsOpen(true)} />
      <main class="grid flex-1 grid-cols-1 gap-4 p-4 lg:min-h-0 lg:grid-cols-[360px_1fr_300px] lg:items-stretch">
        <ScenePanel game={game} />
        <ChannelPanel game={game} />
        <SummaryPanel game={game} />
      </main>
      <Ticker game={game} />
      <div class="fixed right-4 bottom-16 z-10">
        <AccidentToast game={game} />
      </div>
      <TutorialCard game={game} />
      <AuditModal game={game} />
      <YearEndModal game={game} />
      <WelcomeBackModal game={game} />
      {settingsOpen && <SettingsDialog game={game} onClose={() => setSettingsOpen(false)} />}
      <Personalakte game={game} />
      <OrderToast game={game} />
    </div>
  );
}

function ScenePanel({ game }: { game: GameController }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host.current) return;
    const phaser = createPhaserGame(host.current, game);
    return () => phaser.destroy(true);
  }, [game]);

  return (
    <section
      aria-label="Isometrische Spielszene"
      class="relative order-first flex min-h-[420px] flex-col lg:min-h-0 border-2 border-pc-dark bg-night shadow-hard lg:order-none lg:col-start-2 lg:row-start-1"
    >
      <div ref={host} class="min-h-[320px] flex-1 overflow-hidden" />
      <RushBanner game={game} />
      <GrantFlyer game={game} />
      <div class="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
        <div class="pointer-events-auto">
          {specialFundsAvailable(game.state) ? (
            <SpecialFundsButton game={game} large />
          ) : (
            <button
              type="button"
              class="stamp stamp-red -rotate-1 px-8 py-3 shadow-hard"
              onClick={() => game.clickBurn()}
            >
              <span class="block text-[24px] leading-7">Geldschein verbrennen</span>
              <span class="block font-body text-sm normal-case tracking-normal">
                −10 € Sofortabfluss · oder auf einen Ofen klicken
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
