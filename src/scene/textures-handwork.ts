import type Phaser from 'phaser';
import type { BurnItemDef, GearSprite } from '../content/handwork';
import { PAL } from './pixels';

/*
 * Pixel-Kunst der Handarbeit (GDD 5.2): Brenngut je Rang (Bündel, Koffer, Palette, Anordnung; der Geldschein
 * kommt aus textures.ts) und die Werkzeuge der Belegschaft, die beim Klicken kurz neben den Figuren auftauchen.
 * Als Zeichenraster: jedes Zeichen ein Pixel, „.“ bleibt durchsichtig.
 */

const COLORS: Readonly<Record<string, number>> = {
  k: PAL.ink,
  g: PAL.folderGreenDark,
  m: PAL.money,
  l: 0xd8e8b0,
  w: PAL.wood,
  d: PAL.woodDark,
  L: PAL.woodLight,
  s: 0xb4b8bc,
  S: PAL.steel,
  i: PAL.iron,
  y: PAL.ember,
  f: PAL.fire,
  p: PAL.paper,
  r: PAL.stampRed,
  b: PAL.inkBlue,
  e: PAL.paperLine,
};

type Sprite = readonly string[];

const ITEMS: Readonly<Record<Exclude<BurnItemDef['particle'], 'note'>, Sprite>> = {
  // Bündel: drei Scheine mit Banderole
  'note-bundle': ['.gmmmmg', 'gmmlmmg', 'gmprpmg', 'gmmlmmg', 'gmmmmg.'],
  // Aktenkoffer mit Griff
  'note-case': ['..kkk..', '.k...k.', 'kdddddk', 'kwwywwk', 'kwwwwwk', 'kdddddk'],
  // Palette mit Scheinstapeln
  'note-pallet': ['.mmlmmlm.', 'gmmlmmlmg', 'gmmlmmlmg', 'LLLLLLLLL', 'd.d.d.d.d'],
  // Auszahlungsanordnung mit rotem Stempel
  'note-decree': ['pppppe', 'pbbbpe', 'pppppe', 'pbbppe', 'prrppe', 'prrppe', 'eeeeee'],
};

const TOOLS: Readonly<Record<GearSprite, Sprite>> = {
  // Schaufel: Stiel mit Griff, Blatt unten
  shovel: ['.dd.', '..w.', '..w.', '..w.', '..w.', '.sss', '.sSs', '..s.'],
  // Schubkarre mit Scheinen
  barrow: ['.mlm...', 'gmmmg..', 'sssss.w', '.sSs..w', '..i....'],
  // Gabelstapler (von der Seite)
  forklift: ['.kk....', '.k.k...', '.yyyy.s', 'yyyyy.s', 'yyyyysss', '.i..i...'],
  // Förderband mit Schein
  conveyor: ['..mlm...', 'ssssssss', 'iSiSiSiS', '.k....k.'],
  // Muldenkipper
  tipper: ['....mm.', 'fff.mmm', 'ffffffff', '.i...i..'],
  // Schaufelradbagger
  excavator: ['.sss....', 's.y.s...', '.sss.yy.', '..s.yyyy', '...yyyyy', '...i..i.'],
  // Rohr mit Flansch
  pipe: ['ss....', 'SssssS', 'SssssS', 'ss....'],
};

/** Mit `outline` bekommt das Bild einen Rand in Tinte (Werkzeuge heben sich so vom Boden ab). */
function paint(scene: Phaser.Scene, key: string, sprite: Sprite, outline = false): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const pad = outline ? 1 : 0;
  const width = Math.max(...sprite.map((row) => row.length)) + 2 * pad;
  const height = sprite.length + 2 * pad;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  const filled = (x: number, y: number): boolean => COLORS[sprite[y]?.[x] ?? '.'] !== undefined;
  const fill = (color: number, x: number, y: number): void => {
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.fillRect(x, y, 1, 1);
  };
  if (outline) {
    for (let y = -1; y <= sprite.length; y++) {
      for (let x = -1; x < width - 1; x++) {
        if (filled(x, y)) continue;
        if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
          fill(PAL.ink, x + pad, y + pad);
        }
      }
    }
  }
  sprite.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const color = COLORS[ch];
      if (color !== undefined) fill(color, x + pad, y + pad);
    });
  });
  tex.refresh();
}

/** Textur-Schlüssel eines Werkzeugs. */
export function toolKey(sprite: GearSprite): string {
  return `gear-${sprite}`;
}

/** Legt Brenngut- und Werkzeug-Texturen an (einmal beim Start der Szene). */
export function createHandworkTextures(scene: Phaser.Scene): void {
  for (const [key, sprite] of Object.entries(ITEMS)) paint(scene, key, sprite);
  for (const [name, sprite] of Object.entries(TOOLS))
    paint(scene, toolKey(name as GearSprite), sprite);
}
