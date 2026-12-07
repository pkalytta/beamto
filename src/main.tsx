import '@fontsource/pixelify-sans/400.css';
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/vt323/400.css';
import './styles/main.css';

import { render } from 'preact';
import { audio } from './audio/AudioController';
import { game } from './game';
import { App } from './ui/App';

async function boot(): Promise<void> {
  // Phaser rendert Texte in die Canvas: Die Schriften müssen vorher geladen sein.
  await Promise.all([
    document.fonts.load('16px "VT323"'),
    document.fonts.load('16px "Pixelify Sans"'),
  ]).catch(() => undefined);

  const root = document.getElementById('app');
  if (!root) throw new Error('#app fehlt in index.html');
  render(<App game={game} />, root);
  // Ton erst nach der ersten Eingabe (Autoplay-Regeln der Browser), siehe GDD 12.1.
  audio.attach(game);

  // Für Tests und Debugging im Dev-Server: window.game
  if (import.meta.env.DEV) Object.assign(window, { game, audio });
}

void boot();
