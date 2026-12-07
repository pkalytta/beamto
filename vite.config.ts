import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  // Relativer Pfad, damit das Spiel auf GitHub Pages unter /<repo>/ läuft.
  base: './',
  plugins: [preact(), tailwindcss()],
  // Spielversion für die Bestenliste (M10).
  define: { __GAME_VERSION__: JSON.stringify(pkg.version) },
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
