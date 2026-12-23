(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});

  AlpineGame.CONFIG = Object.freeze({
    // Logical 16:9 canvas dimensions (scaled crisply for HiDPI displays)
    WIDTH: 1280,
    HEIGHT: 720,

    // Single-screen timing bounds
    FIXED_STEP: 1 / 60,
    MAX_DT: 0.05,

    // Playable frozen alpine basin (rounded-rectangle inside snowbanks & cliffs)
    ICEFIELD: Object.freeze({
      x: 112,
      y: 264,
      width: 1056,
      height: 392,
      cornerRadius: 88,
      horizonY: 238,
    }),

    // Player explorer movement, animation & collision bounds
    PLAYER: Object.freeze({
      radius: 18,
      colliderOffsetY: 5,
      acceleration: 960,
      maxSpeed: 265,
      iceFriction: 3.1,
      bounceDamping: 0.34,
      spawnX: 640,
      spawnY: 468,
      stepInterval: 0.24,
      walkCycleSpeed: 0.052,
      collisionPasses: 3,
      invulnDuration: 0.9,
    }),

    // Gameplay loop values
    CRYSTALS: Object.freeze({
      initialCount: 5,
      radius: 14,
      points: 10,
      chestBonus: 25,
    }),

    SCORING: Object.freeze({
      filamentMatch: 25,
      assemblyCalibrated: 60,
      levelCompleteBase: 100,
      coreHpBonusPerPct: 1.5,
      perfectCoreBonus: 120,
      timeBonusPerSec: 3,
      timeBonusMax: 200,
      noMismatchBonus: 50,
    }),

    INTERACTION: Object.freeze({
      range: 74,
      messageDuration: 2.8,
    }),

    HAZARDS: Object.freeze({
      warningRange: 44,
      fallDuration: 0.85,
      bridgeEdgeGrace: 6,
      crevasseEdgeGrace: 5,
      corniceWarningDuration: 1.5,
      corniceFallDuration: 0.48,
      corniceRespawnMin: 5.5,
      corniceRespawnMax: 9.5,
      corniceKnockback: 210,
      snowDropIntervalBase: 4.8,
      snowDropIntervalMin: 2.2,
      snowDropWarning: 1.35,
      snowDropFall: 0.42,
      snowDropKnockback: 165,
      slushDuration: 4.2,
      icePatchFriction: 0.52,
      icePatchSlideAccel: 155,
      slushFriction: 6.2,
      stunSlowDuration: 0.7,
    }),

    PYROMETERS: Object.freeze({
      interactRange: 62,
      filamentBonus: 25,
      assemblyBonus: 60,
      feedbackDuration: 1.25,
      trimStep: 6,
      trimMin: -28,
      trimMax: 28,
      mismatchSpike: 14,
      mismatchDecayRate: 8,
      coreMaxHp: 100,
      coreDamageRate: 14,
      coreRegenRate: 3.5,
    }),

    KILNS: Object.freeze({
      interactRange: 72,
      adjustStep: 14,
      minTemp: 110,
      maxTemp: 310,
    }),

    FOG: Object.freeze({
      initialDensity: 0.06,
      maxDensity: 0.78,
      rampDuration: 90,
      bankCount: 16,
      minSightRadius: 168,
      maxSightRadius: 460,
      maxWindPush: 26,
    }),

    FILAMENT_COLORS: Object.freeze({
      red: Object.freeze({
        key: "red",
        name: "Red",
        code: "R",
        hex: "#ff544a",
        rim: "#ffd4d1",
        dark: "#a8241d",
      }),
      blue: Object.freeze({
        key: "blue",
        name: "Blue",
        code: "B",
        hex: "#3d98ff",
        rim: "#cce4ff",
        dark: "#1952a3",
      }),
      green: Object.freeze({
        key: "green",
        name: "Green",
        code: "G",
        hex: "#33d982",
        rim: "#ccffe3",
        dark: "#167d47",
      }),
      yellow: Object.freeze({
        key: "yellow",
        name: "Yellow",
        code: "Y",
        hex: "#ffd13b",
        rim: "#fff4c2",
        dark: "#a87900",
      }),
    }),

    SNOW: Object.freeze({
      flakeCount: 135,
      windBase: -28,
      windGust: 20,
    }),

    // Vibrant 2D cartoon winter alpine palette with crisp slate ink outlines
    COLORS: Object.freeze({
      ink: "#223f59",
      inkSoft: "rgba(34, 63, 89, 0.42)",

      // Luminous winter sky transitioning to warm peach-cream horizon
      skyTop: "#2f6ea4",
      skyMid: "#62a9d6",
      skyLow: "#b8e3f4",
      skyHorizon: "#fbe6d4",
      sunCore: "#fff9e6",
      sunGlow: "#ffe2a6",

      // Distant atmospheric cartoon peaks
      farMountainLight: "#cfe1f2",
      farMountainShade: "#8fb0d1",
      midMountainLight: "#e8f3fb",
      midMountainShade: "#6f9bc4",
      heroMountainLight: "#f7fbff",
      heroMountainShade: "#5884ad",
      heroMountainDeep: "#3d668c",
      mountainMist: "rgba(218, 238, 250, 0.52)",

      // Sweeping glacier & faceted ice cliffs
      glacierLight: "#d8f6ff",
      glacierMid: "#7bd3f0",
      glacierDeep: "#3c97c4",
      cliffTop: "#eefaff",
      cliffLight: "#8fe0f7",
      cliffMid: "#4ea8d4",
      cliffDark: "#2d6d99",
      cliffDeep: "#214f73",

      // Fluffy cartoon snowbanks
      snowHighlight: "#ffffff",
      snowTop: "#f1f8fd",
      snowMid: "#d4e8f7",
      snowShadow: "#9dc0de",
      bankLip: "#7aa5c9",

      // Cozy pine trees
      pineDark: "#1d4f5c",
      pineMid: "#2c717d",
      pineLight: "#3f8d96",
      pineSnow: "#f5fbff",
      trunk: "#5c4334",

      // Warm lantern accent contrasting the cool ice
      lanternWood: "#6c4832",
      lanternGold: "#ffd86b",
      lanternCore: "#fff8d6",

      // Frozen glacial lake surface
      iceDeep: "#5aa9d1",
      iceMid: "#8ad0ea",
      iceBright: "#c8eefb",
      iceGloss: "rgba(255, 255, 255, 0.38)",
      iceCrack: "rgba(240, 251, 255, 0.72)",
      iceCrackDeep: "rgba(35, 92, 130, 0.38)",

      // Obstacles & characters
      rockLight: "#98bad1",
      rockMid: "#6c8ea8",
      rockDark: "#456580",

      playerSuit: "#ee5a45",
      playerSuitShade: "#c43f31",
      playerTrim: "#fffaf0",
      playerScarf: "#ffcb4c",
      playerDark: "#20394f",
      playerBlush: "#ff9b8f",

      crystalCore: "#f0feff",
      crystalLight: "#78efff",
      crystalBody: "#2ec4e8",
      crystalDeep: "#147aa8",

      // Dangerous crevasses, abyss & hazard warnings
      abyssTop: "#1f5a80",
      abyssMid: "#0e314d",
      abyssDeep: "#071829",
      crevasseWallLight: "#65bce0",
      crevasseWallDark: "#245c82",
      dangerRed: "#ff5c4d",
      dangerAmber: "#ffbe45",
      warningStripe: "#fff6ee",

      // Bridge materials
      woodLight: "#c88d59",
      woodMid: "#9c633a",
      woodDark: "#6a4025",
      ropeColor: "#e6c373",
      stoneLight: "#c8d9e6",
      stoneMid: "#8fa9bd",
      stoneDark: "#58738a",

      // Cartoon rounded UI framing
      uiPanel: "rgba(22, 50, 74, 0.84)",
      uiPanelTop: "rgba(56, 102, 136, 0.42)",
      uiBorder: "#d8f2ff",
      uiShadow: "rgba(12, 30, 48, 0.48)",
      uiText: "#f6fcff",
      uiMuted: "#bce0f5",
      uiAccent: "#78ebff",
    }),
  });

  // Deterministic PRNG (Mulberry32) so procedural cartoon scenery stays consistent
  AlpineGame.createRng = function createRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
})();
