import { useEffect, useRef } from 'preact/hooks';
import type { GameController } from '../game';
import { createPhaserGame } from '../scene/createGame';
import { ChannelPanel } from './ChannelPanel';
import { SummaryPanel } from './SummaryPanel';
import { Ticker } from './Ticker';
import { TopBar } from './TopBar';
import { YearEndModal } from './YearEndModal';

export function App({ game }: { game: GameController }) {
  // Abonniert die UI-Aktualisierung (ca. 10 Hz). Alle Kinder lesen danach direkt aus game.state.
  void game.version.value;

  return (
    <div class="flex min-h-full flex-col lg:h-full">
      <TopBar game={game} />
      <main class="grid flex-1 grid-cols-1 gap-4 p-4 lg:min-h-0 lg:grid-cols-[360px_1fr_300px] lg:items-stretch">
        <ScenePanel game={game} />
        <ChannelPanel game={game} />
        <SummaryPanel game={game} />
      </main>
      <Ticker />
      <YearEndModal game={game} />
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
      <div class="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
        <button
          type="button"
          class="stamp stamp-red pointer-events-auto -rotate-1 px-8 py-3 shadow-hard"
          onClick={() => game.clickBurn()}
        >
          <span class="block text-[24px] leading-7">Geldschein verbrennen</span>
          <span class="block font-body text-sm font-normal normal-case tracking-normal">
            +10 € Sofortabfluss · oder auf den Ofen klicken
          </span>
        </button>
      </div>
    </section>
  );
}
