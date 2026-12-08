/** Versionsanzeige (Einstellungen): Spielversion aus package.json, Commit und Build-Datum aus vite.config.ts. */
export const VERSION = typeof __GAME_VERSION__ === 'string' ? __GAME_VERSION__ : 'dev';
export const COMMIT = typeof __GAME_COMMIT__ === 'string' ? __GAME_COMMIT__ : 'dev';
const BUILD_DATE = typeof __GAME_BUILD_DATE__ === 'string' ? __GAME_BUILD_DATE__ : '';

/** „Version 0.12.0 · Build 1b95d5f · 07.12.2026“ */
export function versionLine(): string {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(BUILD_DATE);
  const parts = [`Version ${VERSION}`, `Build ${COMMIT}`];
  if (date) parts.push(`${date[3]}.${date[2]}.${date[1]}`);
  return parts.join(' · ');
}
