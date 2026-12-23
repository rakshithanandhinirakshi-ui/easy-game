(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG, PHASES, environment, hazards, collision, pyrometers, kilns, entities } = AlpineGame;
  const { WIDTH, HEIGHT, COLORS } = CONFIG;

  AlpineGame.createRenderer = function createRenderer(canvas) {
    const ctx = canvas.getContext("2d");
    const { skyLayer, landscapeLayer } = environment.buildBackdropLayers();

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(WIDTH * dpr);
      const targetH = Math.round(HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
    }

    function drawCartoonPanel(x, y, w, h, r) {
      // Soft comic drop shadow
      ctx.fillStyle = COLORS.uiShadow;
      ctx.beginPath();
      ctx.roundRect(x, y + 4, w, h, r);
      ctx.fill();

      // Main frosted dark-slate card
      ctx.fillStyle = COLORS.uiPanel;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();

      // Glossy top rim sheen
      ctx.save();
      ctx.clip();
      ctx.fillStyle = COLORS.uiPanelTop;
      ctx.fillRect(x, y, w, h * 0.42);
      ctx.restore();

      ctx.strokeStyle = COLORS.uiBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.stroke();
    }

    function getHudObjective(state, stats, kilnStats) {
      if (stats.overheatCount > 0) {
        return { text: "Cool overheating assembly!", tone: "#ff5c4d" };
      }
      if (kilnStats.high > 0 || kilnStats.low > 0) {
        return { text: "Keep all kilns in SAFE range!", tone: "#ffd166" };
      }
      if (state.heldFilament) {
        const asm = state.pyrometers.find((a) => a.id === state.heldFilament.assemblyId);
        const fc = CONFIG.FILAMENT_COLORS[state.heldFilament.colorKey];
        return {
          text: `Plug ${fc.name} into ${asm ? asm.code : "?"}'s ${fc.name} socket`,
          tone: fc.hex,
        };
      }
      if (stats.calibrated < stats.totalAssemblies) {
        return {
          text: `Match filaments (${stats.connectedNodes}/${stats.totalNodes})`,
          tone: "#78ebff",
        };
      }
      return { text: "All pyrometers online! Stay safe!", tone: "#33d982" };
    }

    function drawMiniBar(x, y, w, h, ratio, fillColor) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, h / 2);
      ctx.fill();
      if (ratio > 0) {
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.roundRect(x, y, Math.max(h, w * Math.min(1, ratio)), h, h / 2);
        ctx.fill();
      }
    }

    function drawDivider(x, y1, y2) {
      ctx.strokeStyle = "rgba(216, 242, 255, 0.22)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.lineTo(x, y2);
      ctx.stroke();
    }

    function drawHud(state) {
      ctx.save();
      const stats = pyrometers.getCalibrationStats(state);
      const kilnStats = kilns.getKilnStats(state);
      const avgTemp =
        state.pyrometers.length > 0
          ? Math.round(
              state.pyrometers.reduce((sum, asm) => sum + asm.temp, 0) / state.pyrometers.length
            )
          : 0;
      const tempColor =
        stats.overheatCount > 0
          ? "#ff5c4d"
          : stats.safeCount === stats.totalAssemblies
            ? "#33d982"
            : "#69d4ff";
      const coreColor =
        stats.minCoreHp < 32 ? "#ff4f42" : stats.minCoreHp < 65 ? "#ffcb47" : "#68f4ff";

      // ────────────────────────────────────────────────────────────────────────
      // TOP-LEFT: Progress, Score, Current Temperature & Core Health (20..424)
      // ────────────────────────────────────────────────────────────────────────
      drawCartoonPanel(20, 14, 404, 56, 14);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      // Score
      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("SCORE", 34, 22);
      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${state.score}`, 34, 35);
      ctx.fillStyle = COLORS.uiAccent;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`x${state.crystalsCollected}`, 86, 44);

      drawDivider(120, 23, 60);

      // Progress (Pyrometers & filaments)
      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("PROGRESS", 132, 22);
      ctx.fillStyle = stats.calibrated === stats.totalAssemblies ? "#ffd86b" : COLORS.uiText;
      ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${stats.calibrated}/${stats.totalAssemblies}`, 132, 34);
      ctx.fillStyle = COLORS.uiAccent;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${stats.connectedNodes}/${stats.totalNodes}`, 176, 40);
      drawMiniBar(
        132,
        55,
        82,
        5,
        stats.totalNodes > 0 ? stats.connectedNodes / stats.totalNodes : 0,
        stats.calibrated === stats.totalAssemblies ? "#33d982" : "#78ebff"
      );

      drawDivider(226, 23, 60);

      // Current Temperature
      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("TEMP", 238, 22);
      ctx.fillStyle = tempColor;
      ctx.beginPath();
      ctx.arc(243, 45, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${avgTemp}°C`, 252, 35);
      ctx.fillStyle = tempColor;
      ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${stats.safeCount}/${stats.totalAssemblies} OK`, 238, 53);

      drawDivider(318, 23, 60);

      // Fragile Energy Core Health
      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("CORE HP", 330, 22);
      ctx.fillStyle = coreColor;
      ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${stats.minCoreHp}%`, 330, 34);
      drawMiniBar(330, 55, 78, 5, stats.minCoreHp / 100, coreColor);

      // ────────────────────────────────────────────────────────────────────────
      // TOP-CENTER: Objective Indicator & A/B/C/D Checklist (446..834)
      // ────────────────────────────────────────────────────────────────────────
      const obj = getHudObjective(state, stats, kilnStats);
      drawCartoonPanel(446, 14, 388, 56, 14);

      // OBJECTIVE panel: dynamic level badge + checklist
      const lvlCode = state.levelConfig ? state.levelConfig.code : "L1";
      const lvlName = state.levelConfig ? state.levelConfig.name : "Icefield";
      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.fillText(`${lvlCode} · ${lvlName.toUpperCase()}`, 462, 22);

      // Dynamic assembly checklist pills anchored cleanly on right side of objective card
      const badgeStartX = 822 - state.pyrometers.length * 27;
      state.pyrometers.forEach((asm, idx) => {
        const px = badgeStartX + idx * 27;
        const py = 26;
        const st = asm.thermalStatus || "cold";
        const badgeFill = asm.calibrated
          ? "#33d982"
          : st === "overheat"
            ? "#ff5c4d"
            : "rgba(255, 255, 255, 0.14)";
        ctx.fillStyle = badgeFill;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(px, py - 7, 22, 16, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = asm.calibrated || st === "overheat" ? COLORS.ink : "#dceef8";
        ctx.font = '900 9.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(asm.calibrated ? "✓" : asm.code, px + 11, py + 1.5);
      });

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = obj.tone;
      ctx.font = '700 13.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(obj.text, 462, 41);

      // ────────────────────────────────────────────────────────────────────────
      // TOP-RIGHT: Timer, Fog Visibility Meter & Quick Controls (856..1260)
      // ────────────────────────────────────────────────────────────────────────
      drawCartoonPanel(WIDTH - 424, 14, 404, 56, 14);

      // Timer
      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("TIME", WIDTH - 408, 22);
      const mins = Math.floor(state.runTime / 60);
      const secs = Math.floor(state.runTime % 60);
      const clock = `${mins}:${secs.toString().padStart(2, "0")}`;
      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(clock, WIDTH - 408, 36);

      drawDivider(WIDTH - 332, 23, 60);

      // Fog level & visibility bar
      const fog = state.fog || { label: "Clear", density: 0.06 };
      const fogVis = Math.max(0, Math.min(1, 1 - fog.density / CONFIG.FOG.maxDensity));
      const fogColor =
        fog.density > 0.6 ? "#ff7566" : fog.density > 0.35 ? "#ffd166" : "#a8e6ff";

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("FOG", WIDTH - 320, 22);
      ctx.fillStyle = fogColor;
      ctx.font = '800 13.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(fog.label, WIDTH - 320, 35);
      drawMiniBar(WIDTH - 320, 55, 102, 5, fogVis, fogColor);

      drawDivider(WIDTH - 204, 23, 60);

      // Compact key legend + live audio mute state
      const isMuted = state.audio && state.audio.isMuted();
      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("CONTROLS", WIDTH - 192, 22);
      ctx.fillStyle = isMuted ? "#ff8a7a" : "#78ebff";
      ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "right";
      ctx.fillText(isMuted ? "SFX OFF [M]" : "SFX ON [M]", WIDTH - 34, 22);
      ctx.textAlign = "left";
      ctx.fillStyle = "#eaf6ff";
      ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("WASD/Arrows · E Interact", WIDTH - 192, 36);
      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Q/F Kilns · C Box · P · R", WIDTH - 192, 51);

      // Compact floating badge tucked right under Objective when carrying a filament
      if (state.heldFilament) {
        const fc = CONFIG.FILAMENT_COLORS[state.heldFilament.colorKey];
        const bw = 176;
        const bh = 32;
        const bx = (WIDTH - bw) / 2;
        const by = 78;
        drawCartoonPanel(bx, by, bw, bh, 16);

        ctx.fillStyle = fc.hex;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx + 19, by + bh / 2, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = fc.key === "yellow" ? COLORS.ink : "#ffffff";
        ctx.font = '900 8.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(fc.code, bx + 19, by + bh / 2 + 0.5);

        ctx.fillStyle = COLORS.uiText;
        ctx.textAlign = "left";
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`Holding: ${fc.name}`, bx + 34, by + bh / 2 + 0.5);
      }

      ctx.restore();
    }

    function drawTitleOverlay(state) {
      if (AlpineGame.menu) {
        AlpineGame.menu.drawMenuOverlay(ctx, state, drawCartoonPanel);
        return;
      }
    }

    function drawPausedOverlay() {
      ctx.save();
      ctx.fillStyle = "rgba(12, 32, 50, 0.42)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const cardW = 308;
      const cardH = 132;
      const cardX = (WIDTH - cardW) / 2;
      const cardY = (HEIGHT - cardH) / 2;

      drawCartoonPanel(cardX, cardY, cardW, cardH, 18);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("PAUSED", WIDTH / 2, cardY + 50);

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Press P / ESC or Click to Resume", WIDTH / 2, cardY + 90);
      ctx.restore();
    }

    function drawAtmosphereVignette() {
      ctx.save();
      const vig = ctx.createRadialGradient(
        WIDTH / 2,
        HEIGHT * 0.46,
        WIDTH * 0.34,
        WIDTH / 2,
        HEIGHT * 0.5,
        WIDTH * 0.66
      );
      vig.addColorStop(0, "rgba(18, 48, 76, 0)");
      vig.addColorStop(1, "rgba(18, 48, 76, 0.24)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.restore();
    }

    function drawScoreRow(label, value, x, y, width, color) {
      ctx.fillStyle = "#c8e3f5";
      ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x, y);

      ctx.fillStyle = color || "#f6fcff";
      ctx.font = '800 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "right";
      ctx.fillText(value, x + width, y);
    }

    function drawVictoryOverlay(state) {
      const totalLevels = AlpineGame.levels ? AlpineGame.levels.COUNT : 4;
      const hasNext = state.currentLevel < totalLevels;
      const summary = state.finalScoreSummary;
      const lvlName = state.levelConfig ? `${state.levelConfig.code} · ${state.levelConfig.name}` : "Level";
      const mins = Math.floor(state.runTime / 60);
      const secs = Math.floor(state.runTime % 60);
      const clock = `${mins}:${secs.toString().padStart(2, "0")}`;
      const parSec = summary ? summary.parTime : 60;
      const parClock = `${Math.floor(parSec / 60)}:${Math.floor(parSec % 60).toString().padStart(2, "0")}`;

      ctx.save();
      ctx.fillStyle = "rgba(8, 28, 42, 0.58)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Gentle celebratory winter confetti sparkles around the victory card
      const confettiColors = ["#ffd86b", "#33d982", "#78ebff", "#ff8a7a", "#ffffff"];
      for (let i = 0; i < 24; i += 1) {
        const cx = ((i * 97 + Math.sin(state.elapsed * 1.4 + i) * 32) % WIDTH + WIDTH) % WIDTH;
        const cy = ((i * 53 + state.elapsed * (42 + (i % 5) * 10)) % HEIGHT);
        const s = 4 + (i % 3) * 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(state.elapsed * (i % 2 === 0 ? 1.8 : -1.8) + i);
        ctx.fillStyle = confettiColors[i % confettiColors.length];
        ctx.globalAlpha = 0.78;
        ctx.fillRect(-s / 2, -s / 3, s, s * 0.66);
        ctx.restore();
      }

      const cardW = 468;
      const cardH = 382;
      const cardX = (WIDTH - cardW) / 2;
      const cardY = (HEIGHT - cardH) / 2;

      drawCartoonPanel(cardX, cardY, cardW, cardH, 22);

      // Header
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#33d982";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 4;
      ctx.font = '900 31px "Segoe UI", system-ui, sans-serif';
      ctx.strokeText(hasNext ? "LEVEL COMPLETE!" : "SUMMIT CLEARED!", WIDTH / 2, cardY + 38);
      ctx.fillText(hasNext ? "LEVEL COMPLETE!" : "SUMMIT CLEARED!", WIDTH / 2, cardY + 38);

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${lvlName}  ·  Time ${clock} / Par ${parClock}`, WIDTH / 2, cardY + 68);

      // Rank badge medallion on top-right of card
      const rank = summary ? summary.rank : "B";
      const rankColor = rank === "S" ? "#ffd86b" : rank === "A" ? "#33d982" : rank === "B" ? "#69c8ff" : "#b8d0e0";
      ctx.fillStyle = rankColor;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cardX + cardW - 44, cardY + 46, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.ink;
      ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(rank, cardX + cardW - 44, cardY + 47);

      // Score breakdown panel
      const bx = cardX + 28;
      const bw = cardW - 56;
      const by = cardY + 86;
      const bh = 192;
      ctx.fillStyle = "rgba(10, 26, 42, 0.42)";
      ctx.strokeStyle = "rgba(216, 242, 255, 0.22)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.stroke();

      const rx = bx + 16;
      const rw = bw - 32;
      if (summary) {
        drawScoreRow("Objective Complete", `+${summary.levelBase}`, rx, by + 22, rw, "#f6fcff");
        drawScoreRow(
          `Filaments (${summary.filamentMatches} matched)`,
          `+${summary.filaments}`,
          rx,
          by + 46,
          rw,
          "#78ebff"
        );
        drawScoreRow(
          `Assemblies (${summary.calibratedCount} calibrated)`,
          `+${summary.assemblies}`,
          rx,
          by + 70,
          rw,
          "#78ebff"
        );
        drawScoreRow(
          `Crystals & Chest (x${summary.crystalsCollected})`,
          `+${summary.crystalsAndChest}`,
          rx,
          by + 94,
          rw,
          "#bdeeff"
        );
        const coreTotal = summary.coreBonus + summary.perfectCoreBonus;
        drawScoreRow(
          summary.allCoresPerfect
            ? "Core Protection (PERFECT 100%)"
            : `Core Protection (Avg ${summary.avgCoreHp}%)`,
          `+${coreTotal}`,
          rx,
          by + 118,
          rw,
          summary.allCoresPerfect ? "#ffd86b" : "#33d982"
        );
        drawScoreRow(
          summary.speedBonus > 0 ? "Speed Bonus (Under Par!)" : "Speed Bonus",
          `+${summary.speedBonus}`,
          rx,
          by + 142,
          rw,
          summary.speedBonus > 0 ? "#ffd86b" : "#8fb0c7"
        );
        if (summary.cleanBonus > 0) {
          drawScoreRow("Clean Match Bonus (0 errors)", `+${summary.cleanBonus}`, rx, by + 168, rw, "#33d982");
        } else {
          drawScoreRow(`Connection Errors: ${summary.mismatches}`, "+0", rx, by + 168, rw, "#ff8b7a");
        }
      }

      // Final score highlight line
      const fy = cardY + 298;
      ctx.textAlign = "left";
      ctx.fillStyle = "#f6fcff";
      ctx.font = '900 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("FINAL SCORE", bx + 6, fy);

      ctx.textAlign = "right";
      ctx.fillStyle = "#ffd86b";
      ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${state.score}`, bx + bw - 6, fy);

      ctx.textAlign = "center";
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      const subBits = [];
      if (summary && summary.isNewBest) subBits.push("NEW BEST!");
      else subBits.push(`Best: ${summary ? summary.levelBest : state.bestScore}`);
      if (state.newlyUnlockedLevel) subBits.push(`Level ${state.currentLevel + 1} Unlocked!`);
      ctx.fillStyle = state.newlyUnlockedLevel || (summary && summary.isNewBest) ? "#ffd86b" : COLORS.uiAccent;
      ctx.fillText(subBits.join("  ·  "), WIDTH / 2, cardY + 322);

      // Action button pill
      ctx.fillStyle = "#33d982";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 144, cardY + 338, 288, 34, 17);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.ink;
      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        hasNext ? `SPACE / Click → Level ${state.currentLevel + 1}` : "SPACE / Click → Replay L1",
        WIDTH / 2,
        cardY + 355.5
      );
      ctx.restore();
    }

    function drawGameOverOverlay(state) {
      const stats = pyrometers.getCalibrationStats(state);
      const summary = state.finalScoreSummary;
      ctx.save();
      ctx.fillStyle = "rgba(10, 22, 36, 0.58)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const cardW = 420;
      const cardH = 248;
      const cardX = (WIDTH - cardW) / 2;
      const cardY = (HEIGHT - cardH) / 2;

      drawCartoonPanel(cardX, cardY, cardW, cardH, 20);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillStyle = COLORS.dangerRed;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 4;
      ctx.font = '900 34px "Segoe UI", system-ui, sans-serif';
      ctx.strokeText("GAME OVER", WIDTH / 2, cardY + 42);
      ctx.fillText("GAME OVER", WIDTH / 2, cardY + 42);

      ctx.fillStyle = COLORS.uiText;
      ctx.font = '600 14.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(state.failureReason || "Fell into a glacial crevasse!", WIDTH / 2, cardY + 78);

      // Compact partial score breakdown box
      const bx = cardX + 28;
      const bw = cardW - 56;
      ctx.fillStyle = "rgba(10, 26, 42, 0.4)";
      ctx.strokeStyle = "rgba(216, 242, 255, 0.2)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, cardY + 98, bw, 76, 10);
      ctx.fill();
      ctx.stroke();

      drawScoreRow(
        `Filaments (${summary ? summary.filamentMatches : stats.connectedNodes} matched)`,
        `+${summary ? summary.filaments : 0}`,
        bx + 14,
        cardY + 116,
        bw - 28,
        "#78ebff"
      );
      drawScoreRow(
        `Assemblies (${stats.calibrated}/${stats.totalAssemblies})`,
        `+${summary ? summary.assemblies : 0}`,
        bx + 14,
        cardY + 137,
        bw - 28,
        "#78ebff"
      );
      drawScoreRow("Final Score", `${state.score}`, bx + 14, cardY + 159, bw - 28, "#ffd86b");

      // Compact retry pill
      ctx.fillStyle = "#ffd86b";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 122, cardY + 194, 244, 34, 17);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.ink;
      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Press SPACE / R or Click to Retry", WIDTH / 2, cardY + 211.5);
      ctx.restore();
    }

    function drawPlayerWithFall(state) {
      if (state.phase === PHASES.FALLING && state.fallState) {
        const t = Math.min(1, state.fallState.timer / state.fallState.duration);
        const s = Math.max(0.12, 1 - t * 0.88);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t * 0.92);
        ctx.translate(state.player.x, state.player.y);
        ctx.rotate(t * 1.45);
        ctx.scale(s, s);
        ctx.translate(-state.player.x, -state.player.y);
        entities.drawPlayer(ctx, state.player, state.elapsed);
        ctx.restore();
        return;
      }
      if (state.phase === PHASES.GAMEOVER) return;
      entities.drawPlayer(ctx, state.player, state.elapsed);
    }

    function drawWorldEntities(state) {
      entities.drawSkidMarks(ctx, state);

      // Glowing color-coded filament cables running from connection points to each pyrometer core
      pyrometers.drawFilamentLinks(ctx, state);

      // Draw filament connection terminal buttons on the ice beside each bridge
      for (const asm of state.pyrometers) {
        for (const node of asm.nodes) {
          pyrometers.drawFilamentNode(ctx, node, asm, state);
        }
      }

      // Depth-sort boulders, interactive props, pyrometer assemblies, crystals, and explorer
      const drawList = [];

      for (const boulder of state.boulders) {
        drawList.push({
          sortY: boulder.y + boulder.radius * 0.4,
          draw: () => entities.drawBoulder(ctx, boulder),
        });
      }

      for (const prop of state.props) {
        drawList.push({
          sortY: prop.y + 10,
          draw: () => entities.drawProp(ctx, prop, state),
        });
      }

      for (const asm of state.pyrometers) {
        drawList.push({
          sortY: asm.y + 12,
          draw: () => pyrometers.drawPyrometerAssembly(ctx, asm, state),
        });
      }

      for (const kiln of state.kilns) {
        drawList.push({
          sortY: kiln.y + 12,
          draw: () => kilns.drawKiln(ctx, kiln, state),
        });
      }

      for (const crystal of state.crystals) {
        drawList.push({
          sortY: crystal.y + 10,
          draw: () => entities.drawCrystal(ctx, crystal, state.elapsed),
        });
      }

      drawList.push({
        sortY: state.phase === PHASES.FALLING ? -999 : state.player.y + 12,
        draw: () => drawPlayerWithFall(state),
      });

      drawList.sort((a, b) => a.sortY - b.sortY);
      for (const item of drawList) {
        item.draw();
      }

      entities.drawParticles(ctx, state);
    }

    function render(state) {
      ctx.save();

      if (state.screenShake > 0.1) {
        const sx = (Math.random() - 0.5) * state.screenShake * 2;
        const sy = (Math.random() - 0.5) * state.screenShake * 2;
        ctx.translate(sx, sy);
      }

      // 1. Vibrant winter sky & radiant sunbeams
      ctx.drawImage(skyLayer, 0, 0);

      // 2. Parallax cartoon clouds drifting BEHIND the snowy mountain peaks
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, WIDTH, CONFIG.ICEFIELD.horizonY);
      ctx.clip();
      environment.drawClouds(ctx, state);
      ctx.restore();

      // 3. Snowy mountain ranges, sweeping glacier, ice cliffs, pine groves & frozen basin
      ctx.drawImage(landscapeLayer, 0, 0);

      // 4. Wind-swept snow plumes streaming off the high hero summits
      environment.drawPeakPlumes(ctx, state);

      // 5. Clipped icefield surface: slick ice, slush, crevasses, bridges, warning stakes, wind wisps & glints
      ctx.save();
      environment.traceIcefieldPath(ctx, 4);
      ctx.clip();
      environment.drawWindWisps(ctx, state);
      environment.drawIceGlints(ctx, state);
      hazards.drawIcePatches(ctx, state);
      hazards.drawSlushZones(ctx, state);
      hazards.drawCrevasses(ctx, state);
      hazards.drawBridges(ctx, state);
      hazards.drawWarningMarkers(ctx, state);
      ctx.restore();

      // 6. Warm pulsing golden lantern posts contrasting the cool glacier ice
      environment.drawLanterns(ctx, state);

      // 7. Depth-sorted cartoon entities on the icefield
      drawWorldEntities(state);

      // 7a. Optional sprite collision box debug view (press C to toggle)
      if (collision && state.showHitboxes) {
        collision.drawDebugHitboxes(ctx, state);
      }

      // 7b. Dynamic environmental hazards: overhanging unstable cornices & falling snow clumps
      hazards.drawCornices(ctx, state);
      hazards.drawFallingSnow(ctx, state);

      // 8. Multi-layer parallax winter snowfall (distant dust, crisp mid, bokeh foreground)
      environment.drawSnowfall(ctx, state);

      // 8b. Naturally drifting thickening alpine fog & soft beacon glows shining through mist
      environment.drawDriftingFog(ctx, state);
      environment.drawIndicatorGlowThroughFog(ctx, state);

      // 8c. Keep player danger warnings & interaction prompts readable above the fog
      if (state.phase === PHASES.PLAYING) {
        hazards.drawPlayerDangerWarning(ctx, state);
        if (state.nearbyComponent) {
          pyrometers.drawComponentPrompt(ctx, state);
        } else if (state.nearbyKilnId && !state.nearbyPropId) {
          kilns.drawKilnPrompt(ctx, state);
        } else {
          entities.drawInteractPrompt(ctx, state);
        }
        entities.drawActiveMessage(ctx, state);
      }

      // 9. Soft winter frame vignette + subtle red pulse when near crevasse drop-off
      drawAtmosphereVignette();
      if (hazards.drawCrevasseEdgeAlert) {
        hazards.drawCrevasseEdgeAlert(ctx, state);
      }

      ctx.restore();

      // 10. Crisp cartoon HUD, kiln status strip & overlays
      if (state.phase === PHASES.TITLE) {
        drawTitleOverlay(state);
      } else {
        drawHud(state);
        kilns.drawKilnHudStrip(ctx, state);
        if (state.phase === PHASES.PAUSED) {
          drawPausedOverlay();
        } else if (state.phase === PHASES.GAMEOVER) {
          drawGameOverOverlay(state);
        } else if (state.phase === PHASES.VICTORY) {
          drawVictoryOverlay(state);
        }
      }
    }

    resize();

    return {
      resize,
      render,
    };
  };
})();
