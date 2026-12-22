(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG } = AlpineGame;

  AlpineGame.PHASES = Object.freeze({
    TITLE: "title",
    PLAYING: "playing",
    PAUSED: "paused",
  });

  AlpineGame.createGameState = function createGameState() {
    return {
      phase: AlpineGame.PHASES.TITLE,
      elapsed: 0,
      runTime: 0,
      score: 0,
      bestScore: 0,
      crystalsCollected: 0,
      frameCount: 0,
      fps: 60,
      screenShake: 0,

      // World ambient winter atmosphere state
      clouds: [],
      farClouds: [],
      snowflakes: [],
      iceGlints: [],
      windWisps: [],
      lanterns: [],
      peakPlumes: [],

      // Active gameplay entities
      player: {
        x: CONFIG.PLAYER.spawnX,
        y: CONFIG.PLAYER.spawnY,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        radius: CONFIG.PLAYER.radius,
        stride: 0,
        bumpFlash: 0,
        trailTimer: 0,
      },
      boulders: [],
      crystals: [],
      particles: [],
      skidMarks: [],
    };
  };

  AlpineGame.resetRunState = function resetRunState(state, preserveBest = true) {
    const best = preserveBest ? state.bestScore : 0;
    state.score = 0;
    state.bestScore = best;
    state.runTime = 0;
    state.crystalsCollected = 0;
    state.screenShake = 0;
    state.particles.length = 0;
    state.skidMarks.length = 0;

    state.player.x = CONFIG.PLAYER.spawnX;
    state.player.y = CONFIG.PLAYER.spawnY;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.facingX = 0;
    state.player.facingY = 1;
    state.player.stride = 0;
    state.player.bumpFlash = 0;
    state.player.trailTimer = 0;
  };

  AlpineGame.setPhase = function setPhase(state, nextPhase) {
    state.phase = nextPhase;
  };
})();
