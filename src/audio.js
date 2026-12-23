(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});

  // Cozy crystalline winter melody in F major / D minor (music-box celesta style)
  const WINTER_NOTES = [
    587.33, 659.25, 698.46, 880.0,
    783.99, 698.46, 659.25, 523.25,
    587.33, 698.46, 880.0, 1046.5,
    932.33, 880.0, 698.46, 659.25,
  ];
  const WINTER_BASS = [146.83, 146.83, 130.81, 130.81, 116.54, 116.54, 130.81, 164.81];

  AlpineGame.createAudio = function createAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext || null;
    let ctx = null;
    let masterGain = null;
    let musicGain = null;
    let sfxGain = null;
    let noiseBuffer = null;
    let musicInterval = null;
    let windSource = null;
    let windGain = null;
    let windFilter = null;
    let stepIndex = 0;
    let muted = false;
    let unlocked = false;
    let lastWarnTime = -99;
    let lastPlayed = null;
    let playedCount = 0;

    function record(name) {
      lastPlayed = name;
      playedCount += 1;
    }

    function buildNoiseBuffer(audioCtx) {
      const length = Math.floor(audioCtx.sampleRate * 0.6);
      const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    function startAmbientWind() {
      if (!ctx || !noiseBuffer || windSource) return;
      windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;

      windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.value = 340;
      windFilter.Q.value = 1.6;

      windGain = ctx.createGain();
      windGain.gain.value = 0.025;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(musicGain);
      windSource.start();
    }

    function playMusicStep() {
      if (!ctx || !musicGain || muted || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const freq = WINTER_NOTES[stepIndex % WINTER_NOTES.length];

      // Delicate celesta bell melody note
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      osc.connect(g);
      g.connect(musicGain);
      osc.start(now);
      osc.stop(now + 1.0);

      // Gentle sparkling harmonic shimmer
      const shimmer = ctx.createOscillator();
      const sg = ctx.createGain();
      shimmer.type = "triangle";
      shimmer.frequency.setValueAtTime(freq * 2, now);
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.linearRampToValueAtTime(0.014, now + 0.015);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      shimmer.connect(sg);
      sg.connect(musicGain);
      shimmer.start(now);
      shimmer.stop(now + 0.5);

      // Soft warm bass pad every 2 beats
      if (stepIndex % 2 === 0) {
        const bassFreq = WINTER_BASS[Math.floor(stepIndex / 2) % WINTER_BASS.length];
        const bass = ctx.createOscillator();
        const bg = ctx.createGain();
        bass.type = "sine";
        bass.frequency.setValueAtTime(bassFreq, now);
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.linearRampToValueAtTime(0.048, now + 0.14);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
        bass.connect(bg);
        bg.connect(musicGain);
        bass.start(now);
        bass.stop(now + 1.5);
      }

      stepIndex += 1;
    }

    function ensureContext() {
      if (!AudioCtx) return false;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.72;
        masterGain.connect(ctx.destination);

        musicGain = ctx.createGain();
        musicGain.gain.value = 0.42;
        musicGain.connect(masterGain);

        sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.85;
        sfxGain.connect(masterGain);

        noiseBuffer = buildNoiseBuffer(ctx);
        startAmbientWind();
        musicInterval = window.setInterval(playMusicStep, 580);
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => { });
      }
      unlocked = true;
      return true;
    }

    function setAtmosphere(fogDensity, paused) {
      if (!ctx || !musicGain || !windGain || !windFilter) return;
      const now = ctx.currentTime;
      const d = Math.max(0, Math.min(1, fogDensity || 0));
      musicGain.gain.setTargetAtTime(paused ? 0.16 : 0.42, now, 0.18);
      windGain.gain.setTargetAtTime(paused ? 0.008 : 0.022 + d * 0.068, now, 0.25);
      windFilter.frequency.setTargetAtTime(300 + d * 420, now, 0.25);
    }

    function playTone(freq, endFreq, duration, type, peakGain, delay = 0) {
      if (!ctx || !sfxGain || muted || ctx.state !== "running") return;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
      }
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peakGain, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    }

    function playNoiseBurst(filterFreq, Q, duration, peakGain, delay = 0) {
      if (!ctx || !sfxGain || !noiseBuffer || muted || ctx.state !== "running") return;
      const start = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(filterFreq, start);
      filter.Q.value = Q;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peakGain, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(sfxGain);
      src.start(start);
      src.stop(start + duration + 0.02);
    }

    function playFootstep(surface = "snow") {
      record(`footstep_${surface}`);
      if (!ctx || muted) return;
      const jitter = 0.88 + Math.random() * 0.24;
      if (surface === "ice") {
        // Crisp glassy skate click + light high scrape
        playNoiseBurst(2600 * jitter, 2.4, 0.065, 0.09);
        playTone(1350 * jitter, 980 * jitter, 0.045, "sine", 0.025);
      } else if (surface === "slush") {
        // Muffled damp crunch
        playNoiseBurst(520 * jitter, 1.2, 0.1, 0.11);
      } else {
        // Soft fluffy crunch on alpine snow
        playNoiseBurst(1080 * jitter, 1.35, 0.08, 0.1);
      }
    }

    function playPickup() {
      record("pickup");
      if (!ctx || muted) return;
      playTone(520, 740, 0.09, "triangle", 0.12);
    }

    function playConnectSuccess() {
      record("connect_success");
      if (!ctx || muted) return;
      playTone(523.25, 523.25, 0.14, "sine", 0.13, 0);
      playTone(659.25, 659.25, 0.16, "sine", 0.14, 0.07);
      playTone(783.99, 783.99, 0.24, "triangle", 0.15, 0.14);
    }

    function playConnectError() {
      record("connect_error");
      if (!ctx || muted) return;
      playTone(230, 145, 0.18, "sawtooth", 0.08, 0);
      playTone(190, 120, 0.22, "triangle", 0.11, 0.09);
    }

    function playTempAdjust(delta) {
      record(delta >= 0 ? "temp_up" : "temp_down");
      if (!ctx || muted) return;
      if (delta >= 0) {
        playTone(390, 560, 0.09, "triangle", 0.11);
      } else {
        playTone(560, 360, 0.09, "sine", 0.1);
        playNoiseBurst(1700, 1.8, 0.07, 0.05);
      }
    }

    function playCrystalPickup() {
      record("crystal");
      if (!ctx || muted) return;
      playTone(784, 1175, 0.12, "sine", 0.12, 0);
      playTone(1046.5, 1568, 0.2, "triangle", 0.11, 0.05);
    }

    function playInteractProp() {
      record("prop");
      if (!ctx || muted) return;
      playTone(440, 620, 0.11, "triangle", 0.12);
    }

    function playOverheatWarning(elapsedSec) {
      if (elapsedSec - lastWarnTime < 1.15) return false;
      lastWarnTime = elapsedSec;
      record("overheat_warning");
      if (!ctx || muted) return true;
      playTone(760, 720, 0.11, "square", 0.055, 0);
      playTone(940, 880, 0.13, "square", 0.06, 0.15);
      return true;
    }

    function playCalibrationSuccess(allComplete = false) {
      record(allComplete ? "victory_fanfare" : "calibration_success");
      if (!ctx || muted) return;
      const notes = allComplete
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [587.33, 739.99, 880.0, 1174.66];
      notes.forEach((n, i) => {
        playTone(n, n, 0.28 + i * 0.04, "triangle", 0.13, i * 0.085);
      });
    }

    function playFallFailure() {
      record("fall_failure");
      if (!ctx || muted) return;
      playTone(760, 160, 0.62, "sine", 0.14, 0);
      playNoiseBurst(380, 0.9, 0.26, 0.16, 0.56);
    }

    function playCoreDestroyedFailure() {
      record("core_failure");
      if (!ctx || muted) return;
      playNoiseBurst(920, 0.7, 0.32, 0.18, 0);
      playTone(220, 68, 0.55, "sawtooth", 0.11, 0);
      playTone(261.63, 196.0, 0.42, "triangle", 0.12, 0.18);
    }

    function toggleMute() {
      muted = !muted;
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.04);
      }
      return muted;
    }

    function isMuted() {
      return muted;
    }

    function destroy() {
      if (musicInterval !== null) {
        window.clearInterval(musicInterval);
        musicInterval = null;
      }
      if (windSource) {
        try { windSource.stop(); } catch (_) { }
        windSource = null;
      }
      if (ctx) {
        try { ctx.close(); } catch (_) { }
        ctx = null;
      }
    }

    return {
      unlock: ensureContext,
      setAtmosphere,
      toggleMute,
      isMuted,
      playFootstep,
      playPickup,
      playConnectSuccess,
      playConnectError,
      playTempAdjust,
      playCrystalPickup,
      playInteractProp,
      playOverheatWarning,
      playCalibrationSuccess,
      playFallFailure,
      playCoreDestroyedFailure,
      getDebugState: () => ({ unlocked, muted, lastPlayed, playedCount }),
      destroy,
    };
  };
})();
