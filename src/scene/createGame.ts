import Phaser from 'phaser';
import type { GameController } from '../game';
import { OfficeScene } from './OfficeScene';

/** Startet Phaser im übergebenen Container. Die Canvas-Größe folgt dem Container. */
export function createPhaserGame(parent: HTMLElement, controller: GameController): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#23262B',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: parent.clientWidth,
      height: parent.clientHeight,
    },
    banner: false,
    scene: [new OfficeScene(controller)],
  });
}
