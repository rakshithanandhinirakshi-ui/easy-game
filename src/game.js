(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const {
    CONFIG,
    PHASES,
    createGameState,
    resetRunState,
    setPhase,
    createInput,
    createRenderer,
    environment,
    entities,
  } = AlpineGame;

  AlpineGame.createGame = function createGame(canvas) {
    const state = createGameState();
    const renderer = createRenderer(canvas);

    environment.initAmbient(state);
    entities.initWorldObjects(state);

    let rafId = null;
    let lastTimestamp = 0;
    let accumulator = 0;
    let fpsSamples = 0;
    let fpsTimer = 0;

    function toCanvasCoords(event) {
      if (!event || typeof event.clientX !== "number" || !canvas.getBoundingClientRect) {
        return null;
      }
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        x: ((event.clientX - rect.left) / rect.width) * CONFIG.WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * CONFIG.HEIGHT,
      };
    }

    function handleStartOrConfirm() {
      if (state.phase === PHASES.TITLE || state.phase === PHASES.PAUSED) {
        setPhase(state, PHASES.PLAYING);
      } else if (state.phase === PHASES.GAMEOVER) {
        resetRun();
      } else if (state.phase === PHASES.PLAYING) {
        entities.interactWithNearby(state);
      }
    }

    function handleInteract() {
      if (state.phase === PHASES.PLAYING) {
        entities.interactWithNearby(state);
      } else if (state.phase === PHASES.TITLE) {
        setPhase(state, PHASES.PLAYING);
      } else if (state.phase === PHASES.GAMEOVER) {
        resetRun();
      }
    }

    function handleCanvasClick(event) {
      if (state.phase === PHASES.TITLE || state.phase === PHASES.PAUSED) {
        setPhase(state, PHASES.PLAYING);
      } else if (state.phase === PHASES.GAMEOVER) {
        resetRun();
      } else if (state.phase === PHASES.PLAYING) {
        const pt = toCanvasCoords(event);
        if (pt) {
          entities.interactAtCanvasPoint(state, pt.x, pt.y);
        } else if (state.nearbyPropId || state.nearbyComponent) {
          entities.interactWithNearby(state);
        }
      }
    }

    function togglePause() {
      if (state.phase === PHASES.PLAYING) {
        setPhase(state, PHASES.PAUSED);
        input.clear();
      } else if (state.phase === PHASES.PAUSED) {
        setPhase(state, PHASES.PLAYING);
      }
    }

    function resetRun() {
      resetRunState(state, true);
      entities.initWorldObjects(state);
      input.clear();
      setPhase(state, PHASES.PLAYING);
    }

    function startFromMove() {
      if (state.phase === PHASES.TITLE) {
        setPhase(state, PHASES.PLAYING);
      }
    }

    function handleKilnAdjust(dir) {
      if (state.phase === PHASES.PLAYING) {
        entities.adjustNearbyKiln(state, dir);
      }
    }

    function toggleHitboxes() {
      state.showHitboxes = !state.showHitboxes;
    }

    const input = createInput(canvas, {
      onMoveStart: startFromMove,
      onInteract: handleInteract,
      onKilnAdjust: handleKilnAdjust,
      onStartOrConfirm: handleStartOrConfirm,
      onTogglePause: togglePause,
      onToggleHitboxes: toggleHitboxes,
      onReset: resetRun,
      onCanvasClick: handleCanvasClick,
    });

    function onResize() {
      renderer.resize();
    }

    window.addEventListener("resize", onResize);

    function step(dt) {
      state.elapsed += dt;

      if (state.phase !== PHASES.PAUSED) {
        environment.updateAmbient(state, dt);
      }

      if (state.phase === PHASES.PLAYING) {
        entities.updateGameplay(state, input, dt);
      } else if (state.phase === PHASES.FALLING) {
        entities.updateFalling(state, dt);
      } else if (state.phase === PHASES.TITLE) {
        entities.updatePlayerIdle(state.player, dt, state.elapsed);
      }
    }

    function frame(timestamp) {
      if (lastTimestamp === 0) {
        lastTimestamp = timestamp;
      }

      const rawDt = Math.min((timestamp - lastTimestamp) / 1000, CONFIG.MAX_DT);
      lastTimestamp = timestamp;
      accumulator += rawDt;

      // Fixed-timestep simulation update
      while (accumulator >= CONFIG.FIXED_STEP) {
        step(CONFIG.FIXED_STEP);
        accumulator -= CONFIG.FIXED_STEP;
      }

      renderer.render(state);

      state.frameCount += 1;
      fpsSamples += 1;
      fpsTimer += rawDt;
      if (fpsTimer >= 0.5) {
        state.fps = Math.round(fpsSamples / fpsTimer);
        fpsSamples = 0;
        fpsTimer = 0;
      }

      rafId = window.requestAnimationFrame(frame);
    }

    function start() {
      if (rafId !== null) return;
      renderer.render(state);
      lastTimestamp = 0;
      accumulator = 0;
      rafId = window.requestAnimationFrame(frame);
    }

    function destroy() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("resize", onResize);
      input.destroy();
    }

    return {
      state,
      start,
      destroy,
      startPlay: handleStartOrConfirm,
      togglePause,
      resetRun,
      interact: handleInteract,
    };
  };
})();
