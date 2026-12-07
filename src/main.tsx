import '@fontsource/pixelify-sans/400.css';
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/vt323/400.css';
import './styles/main.css';

import { render } from 'preact';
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

  // Für Tests und Debugging im Dev-Server: window.game
  if (import.meta.env.DEV) Object.assign(window, { game });
}

void boot();
