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
      canvas.width = Math.round(WIDTH * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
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

    function drawHud(state) {
      ctx.save();
      const stats = pyrometers.getCalibrationStats(state);

      // Top-left crystal score + pyrometer calibration + safe temp + core health card
      drawCartoonPanel(22, 16, 408, 52, 14);

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("CRYSTALS", 36, 25);

      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${state.score}`, 36, 39);

      ctx.fillStyle = COLORS.uiAccent;
      ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`x${state.crystalsCollected}`, 106, 45);

      // Divider 1
      ctx.strokeStyle = "rgba(216, 242, 255, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(146, 26);
      ctx.lineTo(146, 58);
      ctx.stroke();

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("PYROMETERS", 160, 25);

      ctx.fillStyle = stats.calibrated === stats.totalAssemblies ? "#ffd86b" : COLORS.uiText;
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${stats.calibrated}/${stats.totalAssemblies}`, 160, 40);

      ctx.fillStyle = COLORS.uiAccent;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${stats.connectedNodes}/${stats.totalNodes}`, 212, 45);

      // Divider 2
      ctx.strokeStyle = "rgba(216, 242, 255, 0.25)";
      ctx.beginPath();
      ctx.moveTo(260, 26);
      ctx.lineTo(260, 58);
      ctx.stroke();

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("TEMP OK", 274, 25);

      ctx.fillStyle =
        stats.overheatCount > 0
          ? "#ff5c4d"
          : stats.safeCount === stats.totalAssemblies
            ? "#33d982"
            : "#69d4ff";
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${stats.safeCount}/${stats.totalAssemblies}`, 274, 40);

      // Divider 3
      ctx.strokeStyle = "rgba(216, 242, 255, 0.25)";
      ctx.beginPath();
      ctx.moveTo(338, 26);
      ctx.lineTo(338, 58);
      ctx.stroke();

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("CORE HP", 352, 25);

      ctx.fillStyle =
        stats.minCoreHp < 32 ? "#ff4f42" : stats.minCoreHp < 65 ? "#ffcb47" : "#68f4ff";
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${stats.minCoreHp}%`, 352, 40);

      // Top-right timer, fog visibility level & controls card
      drawCartoonPanel(WIDTH - 318, 16, 296, 52, 14);

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("TIME", WIDTH - 302, 25);

      const mins = Math.floor(state.runTime / 60);
      const secs = Math.floor(state.runTime % 60);
      const clock = `${mins}:${secs.toString().padStart(2, "0")}`;

      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(clock, WIDTH - 302, 40);

      // Divider
      ctx.strokeStyle = "rgba(216, 242, 255, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(WIDTH - 246, 26);
      ctx.lineTo(WIDTH - 246, 58);
      ctx.stroke();

      const fog = state.fog || { label: "Clear", density: 0.06 };
      const fogVis = Math.max(0, Math.min(1, 1 - fog.density / CONFIG.FOG.maxDensity));
      const fogColor =
        fog.density > 0.6
          ? "#ff7566"
          : fog.density > 0.35
            ? "#ffd166"
            : "#a8e6ff";

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("FOG", WIDTH - 234, 24);

      ctx.fillStyle = fogColor;
      ctx.font = '800 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${fog.label}`, WIDTH - 234, 38);

      // Compact live visibility bar showing fog closing in
      ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
      ctx.beginPath();
      ctx.roundRect(WIDTH - 234, 55, 76, 4.5, 2.2);
      ctx.fill();
      ctx.fillStyle = fogColor;
      ctx.beginPath();
      ctx.roundRect(WIDTH - 234, 55, Math.max(4, 76 * fogVis), 4.5, 2.2);
      ctx.fill();

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '600 10.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "right";
      ctx.fillText("E · Q/F · P · R", WIDTH - 36, 44);

      // Compact top-center badge when player is carrying a colored filament plug
      if (state.heldFilament) {
        const fc = CONFIG.FILAMENT_COLORS[state.heldFilament.colorKey];
        const bw = 186;
        const bh = 36;
        const bx = (WIDTH - bw) / 2;
        const by = 24;
        drawCartoonPanel(bx, by, bw, bh, 18);

        ctx.fillStyle = fc.hex;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx + 22, by + bh / 2, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = fc.key === "yellow" ? COLORS.ink : "#ffffff";
        ctx.font = '900 9px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(fc.code, bx + 22, by + bh / 2 + 0.5);

        ctx.fillStyle = COLORS.uiText;
        ctx.textAlign = "left";
        ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`Holding: ${fc.name}`, bx + 38, by + bh / 2 + 0.5);
      }

      ctx.restore();
    }

    function drawTitleOverlay(state) {
      const pulse = 0.55 + Math.sin(state.elapsed * 3.4) * 0.45;
      ctx.save();

      // Playful bold cartoon header framed in the upper sky
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '900 54px "Segoe UI", system-ui, sans-serif';

      // Crisp dark ink cartoon outline + offset drop shadow
      ctx.fillStyle = "rgba(18, 44, 68, 0.55)";
      ctx.fillText("ALPINE ICEFIELD", WIDTH / 2, 70);

      ctx.lineWidth = 8;
      ctx.lineJoin = "round";
      ctx.strokeStyle = COLORS.ink;
      ctx.strokeText("ALPINE ICEFIELD", WIDTH / 2, 65);

      const titleGrad = ctx.createLinearGradient(0, 38, 0, 88);
      titleGrad.addColorStop(0, "#ffffff");
      titleGrad.addColorStop(1, "#bdeeff");
      ctx.fillStyle = titleGrad;
      ctx.fillText("ALPINE ICEFIELD", WIDTH / 2, 65);

      // Compact start prompt pill tucked near the bottom snowbank
      const pillW = 318;
      const pillH = 44;
      const pillX = (WIDTH - pillW) / 2;
      const pillY = HEIGHT - 58;

      ctx.fillStyle = COLORS.uiShadow;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY + 3, pillW, pillH, 22);
      ctx.fill();

      ctx.fillStyle = `rgba(22, 50, 74, ${0.8 + pulse * 0.12})`;
      ctx.strokeStyle = `rgba(120, 235, 255, ${0.65 + pulse * 0.35})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f6fcff";
      ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Use Arrow Keys, SPACE or Click to Play", WIDTH / 2, pillY + pillH / 2 + 1);

      ctx.restore();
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

    function drawGameOverOverlay(state) {
      const stats = pyrometers.getCalibrationStats(state);
      ctx.save();
      ctx.fillStyle = "rgba(10, 22, 36, 0.56)";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const cardW = 388;
      const cardH = 198;
      const cardX = (WIDTH - cardW) / 2;
      const cardY = (HEIGHT - cardH) / 2;

      drawCartoonPanel(cardX, cardY, cardW, cardH, 20);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillStyle = COLORS.dangerRed;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 4;
      ctx.font = '900 34px "Segoe UI", system-ui, sans-serif';
      ctx.strokeText("GAME OVER", WIDTH / 2, cardY + 48);
      ctx.fillText("GAME OVER", WIDTH / 2, cardY + 48);

      ctx.fillStyle = COLORS.uiText;
      ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(state.failureReason || "Fell into a glacial crevasse!", WIDTH / 2, cardY + 88);

      ctx.fillStyle = COLORS.uiAccent;
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `Score: ${state.score}  ·  Pyrometers: ${stats.calibrated}/${stats.totalAssemblies}  ·  Best: ${state.bestScore}`,
        WIDTH / 2,
        cardY + 122
      );

      // Compact retry pill
      ctx.fillStyle = "#ffd86b";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 122, cardY + 144, 244, 34, 17);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.ink;
      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("Press SPACE / R or Click to Retry", WIDTH / 2, cardY + 161.5);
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

      // 9. Soft winter frame vignette for immersive focus
      drawAtmosphereVignette();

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
