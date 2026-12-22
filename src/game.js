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
    const audio = AlpineGame.createAudio ? AlpineGame.createAudio() : null;
    state.audio = audio;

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

    function selectLevel(levelNumber, autoPlay = true) {
      if (!AlpineGame.levels) return false;
      if (levelNumber < 1 || levelNumber > state.unlockedLevel) return false;
      state.currentLevel = levelNumber;
      state.showInstructions = false;
      resetRunState(state, true);
      entities.initWorldObjects(state);
      input.clear();
      if (autoPlay) {
        setPhase(state, PHASES.PLAYING);
      }
      return true;
    }

    function restartFromMenu() {
      state.currentLevel = 1;
      state.showInstructions = false;
      resetRunState(state, false);
      entities.initWorldObjects(state);
      input.clear();
      if (audio) audio.playInteractProp();
      setPhase(state, PHASES.PLAYING);
    }

    function toggleInstructions() {
      if (state.phase === PHASES.TITLE) {
        state.showInstructions = !state.showInstructions;
        if (audio) audio.playInteractProp();
      }
    }

    function nextLevel() {
      if (!AlpineGame.levels) return resetRun();
      const target = state.currentLevel < AlpineGame.levels.COUNT ? state.currentLevel + 1 : 1;
      if (target <= state.unlockedLevel) {
        return selectLevel(target, true);
      }
      return resetRun();
    }

    function handleStartOrConfirm() {
      if (state.phase === PHASES.TITLE) {
        if (state.showInstructions) {
          state.showInstructions = false;
          return;
        }
        setPhase(state, PHASES.PLAYING);
      } else if (state.phase === PHASES.PAUSED) {
        setPhase(state, PHASES.PLAYING);
      } else if (state.phase === PHASES.GAMEOVER) {
        resetRun();
      } else if (state.phase === PHASES.VICTORY) {
        nextLevel();
      } else if (state.phase === PHASES.PLAYING) {
        entities.interactWithNearby(state);
      }
    }

    function handleInteract() {
      if (state.phase === PHASES.PLAYING) {
        entities.interactWithNearby(state);
      } else if (state.phase === PHASES.TITLE) {
        if (state.showInstructions) {
          state.showInstructions = false;
        } else {
          setPhase(state, PHASES.PLAYING);
        }
      } else if (state.phase === PHASES.GAMEOVER) {
        resetRun();
      } else if (state.phase === PHASES.VICTORY) {
        nextLevel();
      }
    }

    function handleCanvasMove(event) {
      if (state.phase !== PHASES.TITLE || !AlpineGame.menu) {
        state.menuHover = null;
        return;
      }
      const pt = toCanvasCoords(event);
      if (!pt) {
        state.menuHover = null;
        return;
      }
      const hit = AlpineGame.menu.hitTestMenu(state, pt.x, pt.y, CONFIG.WIDTH, CONFIG.HEIGHT);
      state.menuHover = hit && hit.id ? hit.id : null;
    }

    function handleCanvasClick(event) {
      const pt = toCanvasCoords(event);
      if (state.phase === PHASES.TITLE) {
        if (pt && AlpineGame.menu) {
          const hit = AlpineGame.menu.hitTestMenu(state, pt.x, pt.y, CONFIG.WIDTH, CONFIG.HEIGHT);
          if (hit) {
            if (hit.type === "play") {
              if (audio) audio.playInteractProp();
              setPhase(state, PHASES.PLAYING);
              return;
            }
            if (hit.type === "instructions") {
              state.showInstructions = true;
              if (audio) audio.playInteractProp();
              return;
            }
            if (hit.type === "close_instructions") {
              state.showInstructions = false;
              if (audio) audio.playInteractProp();
              return;
            }
            if (hit.type === "restart") {
              restartFromMenu();
              return;
            }
            if (hit.type === "level") {
              if (audio) audio.playInteractProp();
              selectLevel(hit.level, false);
              return;
            }
            if (hit.type === "locked_level") {
              if (audio) audio.playConnectError();
              return;
            }
            if (hit.type === "modal_body") {
              return;
            }
          }
          // Ignore stray background clicks while instructions modal is open
          if (state.showInstructions) return;
        }
        return;
      } else if (state.phase === PHASES.PAUSED) {
        setPhase(state, PHASES.PLAYING);
      } else if (state.phase === PHASES.GAMEOVER) {
        resetRun();
      } else if (state.phase === PHASES.VICTORY) {
        nextLevel();
      } else if (state.phase === PHASES.PLAYING) {
        if (pt) {
          entities.interactAtCanvasPoint(state, pt.x, pt.y);
        } else if (state.nearbyPropId || state.nearbyComponent) {
          entities.interactWithNearby(state);
        }
      }
    }

    function togglePause() {
      if (state.phase === PHASES.TITLE && state.showInstructions) {
        state.showInstructions = false;
        return;
      }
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

    function toggleMute() {
      if (audio) audio.toggleMute();
    }

    function unlockAudio() {
      if (audio) audio.unlock();
    }

    const input = createInput(canvas, {
      onAudioUnlock: unlockAudio,
      onMoveStart: startFromMove,
      onInteract: handleInteract,
      onKilnAdjust: handleKilnAdjust,
      onStartOrConfirm: handleStartOrConfirm,
      onTogglePause: togglePause,
      onToggleInstructions: toggleInstructions,
      onToggleHitboxes: toggleHitboxes,
      onToggleMute: toggleMute,
      onSelectLevel: (n) => {
        if (state.phase === PHASES.TITLE || state.phase === PHASES.VICTORY || state.phase === PHASES.GAMEOVER) {
          selectLevel(n, state.phase !== PHASES.TITLE);
        }
      },
      onReset: resetRun,
      onCanvasClick: handleCanvasClick,
      onCanvasMove: handleCanvasMove,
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

      if (audio) {
        audio.setAtmosphere(state.fog ? state.fog.density : 0, state.phase === PHASES.PAUSED);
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
      if (audio) audio.destroy();
      input.destroy();
    }

    return {
      state,
      audio,
      start,
      destroy,
      startPlay: handleStartOrConfirm,
      togglePause,
      toggleMute,
      resetRun,
      restartFromMenu,
      toggleInstructions,
      selectLevel,
      nextLevel,
      interact: handleInteract,
    };
  };
})();
