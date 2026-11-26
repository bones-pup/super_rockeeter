import { Game } from './game/Game.js';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  const uiOverlay = document.getElementById('ui-overlay');

  if (canvas && uiOverlay) {
    const game = new Game(canvas, uiOverlay);

    const params = new URLSearchParams(window.location.search);
    const screen = params.get('screen');
    if (screen === 'build') {
      game.enterBuildStage();
    } else if (screen === 'play') {
      game.enterBuildStage();
      game.startFlight();
    }
  }
});
