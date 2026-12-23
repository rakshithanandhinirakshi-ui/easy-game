(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG } = AlpineGame;

  AlpineGame.PHASES = Object.freeze({
    TITLE: "title",
    PLAYING: "playing",
    PAUSED: "paused",
    FALLING: "falling",
    GAMEOVER: "gameover",
    VICTORY: "victory",
  });

  const BEST_SCORES_KEY = "alpine_icefield_best_scores";

  function loadBestScores() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(BEST_SCORES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_) {}
    return {};
  }

  function saveBestScores(map) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(map));
      }
    } catch (_) {}
  }

  function createScoreStats() {
    return {
      crystals: 0,
      chest: 0,
      filaments: 0,
      filamentMatches: 0,
      mismatches: 0,
      assemblies: 0,
      calibratedCount: 0,
      levelBase: 0,
      coreBonus: 0,
      perfectCoreBonus: 0,
      speedBonus: 0,
      cleanBonus: 0,
      avgCoreHp: 100,
      parTime: 45,
      finalScore: 0,
      rank: "C",
      isNewBest: false,
    };
  }

  AlpineGame.saveBestScores = saveBestScores;

  AlpineGame.createGameState = function createGameState() {
    const levels = AlpineGame.levels;
    const unlockedLevel = levels ? levels.loadUnlockedLevel() : 1;
    const currentLevel = 1;
    const levelBestScores = loadBestScores();
    const initialBest = Number(levelBestScores[currentLevel]) || 0;
    return {
      phase: AlpineGame.PHASES.TITLE,
      currentLevel,
      unlockedLevel,
      levelConfig: levels ? levels.getLevelConfig(currentLevel) : null,
      newlyUnlockedLevel: false,
      showInstructions: false,
      menuHover: null,
      elapsed: 0,
      runTime: 0,
      score: 0,
      bestScore: initialBest,
      levelBestScores,
      scoreStats: createScoreStats(),
      finalScoreSummary: null,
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
      fog: {
        density: CONFIG.FOG.initialDensity,
        level: 1,
        label: "Clear",
        sightRadius: CONFIG.FOG.maxSightRadius,
        banks: [],
        windForce: 0,
      },

      // Active gameplay entities
      player: {
        x: CONFIG.PLAYER.spawnX,
        y: CONFIG.PLAYER.spawnY,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        facingDir: "down",
        radius: CONFIG.PLAYER.radius,
        colliderOffsetY: CONFIG.PLAYER.colliderOffsetY,
        isMoving: false,
        moveBlend: 0,
        walkCycle: 0,
        stride: 0,
        bob: 0,
        squashX: 1,
        squashY: 1,
        stepTimer: 0,
        stepSide: 1,
        trailTimer: 0,
        blinkTimer: 2.8,
        isBlinking: false,
        bumpFlash: 0,
        bumpCooldown: 0,
        lastCollision: null,
        onIcePatch: false,
        inSlush: false,
        hazardSlowTimer: 0,
        hazardLabel: null,
      },
      boulders: [],
      props: [],
      crevasses: [],
      bridges: [],
      pyrometers: [],
      kilns: [],
      warningStakes: [],
      cornices: [],
      fallingSnow: [],
      slushZones: [],
      icePatches: [],
      snowDropTimer: 2.6,
      crystals: [],
      particles: [],
      skidMarks: [],
      nearbyPropId: null,
      nearbyComponent: null,
      nearbyKilnId: null,
      heldFilament: null,
      connectionFeedback: null,
      activeMessage: null,

      // Hazard & failure state
      dangerLevel: 0,
      dangerPoint: null,
      onBridgeId: null,
      fallState: null,
      failureReason: null,
      showHitboxes: false,
    };
  };

  AlpineGame.resetRunState = function resetRunState(state, preserveBest = true) {
    if (!preserveBest) {
      state.levelBestScores = {};
      saveBestScores(state.levelBestScores);
    }
    const levelBest = preserveBest ? (Number(state.levelBestScores && state.levelBestScores[state.currentLevel]) || 0) : 0;
    const overallBest = preserveBest ? Math.max(state.bestScore || 0, levelBest) : 0;
    state.score = 0;
    state.bestScore = overallBest;
    state.scoreStats = createScoreStats();
    state.finalScoreSummary = null;
    state.runTime = 0;
    state.crystalsCollected = 0;
    state.screenShake = 0;
    state.particles.length = 0;
    state.skidMarks.length = 0;
    state.nearbyPropId = null;
    state.nearbyComponent = null;
    state.nearbyKilnId = null;
    state.heldFilament = null;
    state.connectionFeedback = null;
    state.activeMessage = null;
    state.dangerLevel = 0;
    state.dangerPoint = null;
    state.onBridgeId = null;
    state.fallState = null;
    state.failureReason = null;
    state.newlyUnlockedLevel = false;
    state.levelConfig = AlpineGame.levels ? AlpineGame.levels.getLevelConfig(state.currentLevel) : null;
    state.fog.density = CONFIG.FOG.initialDensity;
    state.fog.level = 1;
    state.fog.label = "Clear";
    state.fog.sightRadius = CONFIG.FOG.maxSightRadius;
    state.fog.windForce = 0;

    state.player.x = CONFIG.PLAYER.spawnX;
    state.player.y = CONFIG.PLAYER.spawnY;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.facingX = 0;
    state.player.facingY = 1;
    state.player.facingDir = "down";
    state.player.isMoving = false;
    state.player.moveBlend = 0;
    state.player.walkCycle = 0;
    state.player.stride = 0;
    state.player.bob = 0;
    state.player.squashX = 1;
    state.player.squashY = 1;
    state.player.stepTimer = 0;
    state.player.stepSide = 1;
    state.player.trailTimer = 0;
    state.player.blinkTimer = 2.8;
    state.player.isBlinking = false;
    state.player.bumpFlash = 0;
    state.player.bumpCooldown = 0;
    state.player.lastCollision = null;
    state.player.onIcePatch = false;
    state.player.inSlush = false;
    state.player.hazardSlowTimer = 0;
    state.player.hazardLabel = null;
    state.fallingSnow.length = 0;
    state.slushZones.length = 0;
    state.snowDropTimer = 2.6;
  };

  AlpineGame.setPhase = function setPhase(state, nextPhase) {
    state.phase = nextPhase;
  };
})();
