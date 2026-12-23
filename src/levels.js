(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const STORAGE_KEY = "alpine_icefield_unlocked_level";

  const LEVELS = Object.freeze([
    Object.freeze({
      id: 1,
      code: "L1",
      name: "Frost Meadow",
      subtitle: "Color-matching & 2 bridges",
      crevasseCount: 1,
      assemblyIds: Object.freeze(["nw_pyro", "sw_pyro"]),
      simpleFilaments: true, // 2 filaments per assembly on Level 1
      kilnIds: Object.freeze(["kiln_west"]),
      kilnDriftMult: 0.42,
      corniceCount: 0,
      icePatchIds: Object.freeze(["slide_center_south"]),
      snowDropEnabled: false,
      snowDropIntervalBase: 99,
      snowDropIntervalMin: 99,
      fogMaxDensity: 0.24,
      fogRampDuration: 150,
      fogWindPush: 0,
      mismatchSpike: 10,
      coreDamageRate: 10,
      parTime: 45,
    }),
    Object.freeze({
      id: 2,
      code: "L2",
      name: "Glacier Crossing",
      subtitle: "Twin chasms & 4 bridges",
      crevasseCount: 2,
      assemblyIds: Object.freeze(["nw_pyro", "sw_pyro", "ne_pyro"]),
      simpleFilaments: false,
      kilnIds: Object.freeze(["kiln_west", "kiln_center"]),
      kilnDriftMult: 0.78,
      corniceCount: 2,
      icePatchIds: Object.freeze(["slide_west", "slide_center_south"]),
      snowDropEnabled: true,
      snowDropIntervalBase: 6.4,
      snowDropIntervalMin: 4.0,
      fogMaxDensity: 0.46,
      fogRampDuration: 115,
      fogWindPush: 12,
      mismatchSpike: 13,
      coreDamageRate: 12,
      parTime: 75,
    }),
    Object.freeze({
      id: 3,
      code: "L3",
      name: "Twin Chasms",
      subtitle: "All bridges & 3 kilns",
      crevasseCount: 2,
      assemblyIds: Object.freeze(["nw_pyro", "sw_pyro", "ne_pyro", "se_pyro"]),
      simpleFilaments: false,
      kilnIds: Object.freeze(["kiln_west", "kiln_center", "kiln_east"]),
      kilnDriftMult: 1.0,
      corniceCount: 4,
      icePatchIds: Object.freeze(["slide_west", "slide_center_north", "slide_center_south", "slide_east"]),
      snowDropEnabled: true,
      snowDropIntervalBase: 4.8,
      snowDropIntervalMin: 2.4,
      fogMaxDensity: 0.68,
      fogRampDuration: 95,
      fogWindPush: 22,
      mismatchSpike: 15,
      coreDamageRate: 14,
      parTime: 105,
    }),
    Object.freeze({
      id: 4,
      code: "L4",
      name: "Whiteout Peak",
      subtitle: "Peak storm & fast drift",
      crevasseCount: 2,
      assemblyIds: Object.freeze(["nw_pyro", "sw_pyro", "ne_pyro", "se_pyro"]),
      simpleFilaments: false,
      kilnIds: Object.freeze(["kiln_west", "kiln_center", "kiln_east"]),
      kilnDriftMult: 1.38,
      corniceCount: 4,
      icePatchIds: Object.freeze(["slide_west", "slide_center_north", "slide_center_south", "slide_east"]),
      snowDropEnabled: true,
      snowDropIntervalBase: 3.1,
      snowDropIntervalMin: 1.7,
      fogMaxDensity: 0.84,
      fogRampDuration: 68,
      fogWindPush: 34,
      mismatchSpike: 18,
      coreDamageRate: 17,
      parTime: 120,
    }),
  ]);

  function loadUnlockedLevel() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(STORAGE_KEY);
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= LEVELS.length) {
        return parsed;
      }
    } catch (_) {}
    return 1;
  }

  function saveUnlockedLevel(levelNum) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, String(levelNum));
      }
    } catch (_) {}
  }

  function getLevelConfig(levelNumber) {
    const idx = Math.max(1, Math.min(LEVELS.length, levelNumber || 1)) - 1;
    return LEVELS[idx];
  }

  function unlockNextLevel(state) {
    const next = Math.min(LEVELS.length, state.currentLevel + 1);
    if (next > state.unlockedLevel) {
      state.unlockedLevel = next;
      saveUnlockedLevel(next);
      return true;
    }
    return false;
  }

  function getTitleLevelButtons(width, height) {
    const btnW = 72;
    const btnH = 34;
    const gap = 10;
    const totalW = LEVELS.length * btnW + (LEVELS.length - 1) * gap;
    const startX = (width - totalW) / 2;
    const y = height - 108;
    return LEVELS.map((lvl, i) => ({
      level: lvl.id,
      code: lvl.code,
      name: lvl.name,
      x: startX + i * (btnW + gap),
      y,
      w: btnW,
      h: btnH,
    }));
  }

  function hitTestTitleLevel(state, x, y, width, height) {
    const buttons = getTitleLevelButtons(width, height);
    for (const btn of buttons) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        if (btn.level <= state.unlockedLevel) {
          return btn.level;
        }
        return -btn.level; // Clicked locked button
      }
    }
    return 0;
  }

  AlpineGame.levels = {
    LEVELS,
    COUNT: LEVELS.length,
    loadUnlockedLevel,
    saveUnlockedLevel,
    getLevelConfig,
    unlockNextLevel,
    getTitleLevelButtons,
    hitTestTitleLevel,
  };
})();
