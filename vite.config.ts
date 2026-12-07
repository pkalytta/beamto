import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relativer Pfad, damit das Spiel auf GitHub Pages unter /<repo>/ läuft.
  base: './',
  plugins: [preact(), tailwindcss()],
  // Agenten-Worktrees liegen unter .claude/ und sollen den Dev-Server nicht neu laden.
  server: { watch: { ignored: ['**/.claude/**'] } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600, // Phaser allein ist ~1,2 MB
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
