import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { execSync } from 'node:child_process';
import pkg from './package.json' with { type: 'json' };

/** Kurzer Commit-Hash für die Versionsanzeige (ohne Git: „dev“). */
function commitShort(): string {
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

export default defineConfig({
  // Relativer Pfad, damit das Spiel auf GitHub Pages unter /<repo>/ läuft.
  base: './',
  plugins: [preact(), tailwindcss()],
  // Spielversion (Bestenliste M10, Einstellungen) und Build-Kennung für die Versionsanzeige.
  define: {
    __GAME_VERSION__: JSON.stringify(pkg.version),
    __GAME_COMMIT__: JSON.stringify(commitShort()),
    __GAME_BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  // Agenten-Worktrees liegen unter .claude/ und sollen den Dev-Server nicht neu laden.
  server: { watch: { ignored: ['**/.claude/**'] } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600, // Phaser allein ist ~1,2 MB
  },
  test: {
    include: ['tests/**/*.test.ts', 'server/tests/**/*.test.ts'],
    environment: 'node',
  },
});
