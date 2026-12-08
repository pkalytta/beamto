/** Spielversion aus package.json (vite.config.ts, `define`). */
declare const __GAME_VERSION__: string;
/** Kurzer Commit-Hash des Builds. */
declare const __GAME_COMMIT__: string;
/** Build-Datum (JJJJ-MM-TT). */
declare const __GAME_BUILD_DATE__: string;

interface ImportMetaEnv {
  /** Adresse des Bestenlisten-Servers (M10), z. B. https://scores.amt.ky6.dev. Leer = keine Bestenliste. */
  readonly VITE_SCORES_URL?: string;
}
