(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG, PHASES, environment, entities } = AlpineGame;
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

      // Top-left crystal score card
      drawCartoonPanel(22, 16, 182, 52, 14);

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("CRYSTALS", 38, 25);

      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`${state.score}`, 38, 39);

      ctx.fillStyle = COLORS.uiAccent;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "right";
      ctx.fillText(`x${state.crystalsCollected}`, 188, 45);

      // Top-right timer & controls card
      drawCartoonPanel(WIDTH - 252, 16, 230, 52, 14);

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("TIME", WIDTH - 236, 25);

      const mins = Math.floor(state.runTime / 60);
      const secs = Math.floor(state.runTime % 60);
      const clock = `${mins}:${secs.toString().padStart(2, "0")}`;

      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(clock, WIDTH - 236, 40);

      ctx.fillStyle = COLORS.uiMuted;
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "right";
      ctx.fillText("E Interact · P Pause · R Reset", WIDTH - 36, 45);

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

    function drawWorldEntities(state) {
      entities.drawSkidMarks(ctx, state);

      // Depth-sort boulders, interactive props, crystals, and explorer by ground Y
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

      for (const crystal of state.crystals) {
        drawList.push({
          sortY: crystal.y + 10,
          draw: () => entities.drawCrystal(ctx, crystal, state.elapsed),
        });
      }

      drawList.push({
        sortY: state.player.y + 12,
        draw: () => entities.drawPlayer(ctx, state.player, state.elapsed),
      });

      drawList.sort((a, b) => a.sortY - b.sortY);
      for (const item of drawList) {
        item.draw();
      }

      entities.drawParticles(ctx, state);
      if (state.phase === PHASES.PLAYING) {
        entities.drawInteractPrompt(ctx, state);
        entities.drawActiveMessage(ctx, state);
      }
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

      // 5. Clipped animated icefield atmosphere: sparkling glints & sweeping wind wisps
      ctx.save();
      environment.traceIcefieldPath(ctx, 4);
      ctx.clip();
      environment.drawWindWisps(ctx, state);
      environment.drawIceGlints(ctx, state);
      ctx.restore();

      // 6. Warm pulsing golden lantern posts contrasting the cool glacier ice
      environment.drawLanterns(ctx, state);

      // 7. Depth-sorted cartoon entities on the icefield
      drawWorldEntities(state);

      // 8. Multi-layer parallax winter snowfall (distant dust, crisp mid, bokeh foreground)
      environment.drawSnowfall(ctx, state);

      // 9. Soft winter frame vignette for immersive focus
      drawAtmosphereVignette();

      ctx.restore();

      // 10. Crisp cartoon HUD & overlays
      if (state.phase === PHASES.TITLE) {
        drawTitleOverlay(state);
      } else {
        drawHud(state);
        if (state.phase === PHASES.PAUSED) {
          drawPausedOverlay();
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
