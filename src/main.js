import { Game } from './game/Game.js';
import { STAGES } from './game/Constants.js';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  const uiOverlay = document.getElementById('ui-overlay');

  if (canvas && uiOverlay) {
    const game = new Game(canvas, uiOverlay);

    const params = new URLSearchParams(window.location.search);
    const stageParam = parseInt(params.get('stage'), 10);
    if (stageParam) {
      const found = STAGES.find(s => s.id === stageParam);
      if (found) game.currentStage = found;
    }
    const screen = params.get('screen');
    if (screen === 'build') {
      game.enterBuildStage();
    } else if (screen === 'play') {
      game.enterBuildStage();
      game.startFlight();
    } else if (screen === 'irondome') {
      game.startIronDome();
    } else if (screen === 'landing') {
      game.handleUIAction('startSpaceOp', 'landing');
    }
  }
});
