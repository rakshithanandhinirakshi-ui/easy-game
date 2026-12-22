(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});

  const PREVENT_DEFAULT_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
  ]);

  const LEFT_KEYS = ["ArrowLeft", "KeyA"];
  const RIGHT_KEYS = ["ArrowRight", "KeyD"];
  const UP_KEYS = ["ArrowUp", "KeyW"];
  const DOWN_KEYS = ["ArrowDown", "KeyS"];

  const MOVE_KEYS = new Set([...LEFT_KEYS, ...RIGHT_KEYS, ...UP_KEYS, ...DOWN_KEYS]);

  AlpineGame.createInput = function createInput(canvas, handlers) {
    // Track key press order so pressing an opposite direction smoothly overrides the older key
    const pressedOrder = new Map();
    let seq = 0;

    function getAxis(negKeys, posKeys) {
      let negSeq = 0;
      let posSeq = 0;
      for (const code of negKeys) {
        const s = pressedOrder.get(code) || 0;
        if (s > negSeq) negSeq = s;
      }
      for (const code of posKeys) {
        const s = pressedOrder.get(code) || 0;
        if (s > posSeq) posSeq = s;
      }
      if (negSeq === 0 && posSeq === 0) return 0;
      return posSeq > negSeq ? 1 : -1;
    }

    function clearAll() {
      pressedOrder.clear();
    }

    function onKeyDown(event) {
      if (PREVENT_DEFAULT_KEYS.has(event.code)) {
        event.preventDefault();
      }

      if (handlers.onAudioUnlock) {
        handlers.onAudioUnlock();
      }

      if (event.repeat) {
        return;
      }

      if (MOVE_KEYS.has(event.code)) {
        seq += 1;
        pressedOrder.set(event.code, seq);
        if (handlers.onMoveStart) {
          handlers.onMoveStart();
        }
        return;
      }

      if (event.code === "KeyE") {
        if (handlers.onInteract) {
          handlers.onInteract();
        }
      } else if (event.code === "KeyQ" || event.code === "BracketLeft" || event.code === "Minus") {
        if (handlers.onKilnAdjust) {
          handlers.onKilnAdjust(-1);
        }
      } else if (event.code === "KeyF" || event.code === "BracketRight" || event.code === "Equal") {
        if (handlers.onKilnAdjust) {
          handlers.onKilnAdjust(1);
        }
      } else if (event.code === "Space" || event.code === "Enter") {
        handlers.onStartOrConfirm();
      } else if (event.code === "KeyI" && handlers.onToggleInstructions) {
        handlers.onToggleInstructions();
      } else if (event.code === "KeyP" || event.code === "Escape") {
        handlers.onTogglePause();
      } else if (event.code === "KeyC" && handlers.onToggleHitboxes) {
        handlers.onToggleHitboxes();
      } else if (event.code === "KeyM" && handlers.onToggleMute) {
        handlers.onToggleMute();
      } else if (event.code === "KeyR") {
        handlers.onReset();
      } else if (
        (event.code === "Digit1" ||
          event.code === "Digit2" ||
          event.code === "Digit3" ||
          event.code === "Digit4") &&
        handlers.onSelectLevel
      ) {
        handlers.onSelectLevel(Number(event.code.replace("Digit", "")));
      }
    }

    function onKeyUp(event) {
      pressedOrder.delete(event.code);
    }

    function onVisibilityChange() {
      if (document.hidden) {
        clearAll();
      }
    }

    function onPointerDown(event) {
      canvas.focus({ preventScroll: true });
      if (handlers.onAudioUnlock) {
        handlers.onAudioUnlock();
      }
      if (handlers.onCanvasClick) {
        handlers.onCanvasClick(event);
      }
    }

    function onPointerMove(event) {
      if (handlers.onCanvasMove) {
        handlers.onCanvasMove(event);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearAll);
    document.addEventListener("visibilitychange", onVisibilityChange);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);

    return {
      getMoveVector() {
        let x = getAxis(LEFT_KEYS, RIGHT_KEYS);
        let y = getAxis(UP_KEYS, DOWN_KEYS);

        const len = Math.hypot(x, y);
        if (len > 1) {
          x /= len;
          y /= len;
        }
        return { x, y };
      },

      isMovingKeyDown() {
        return pressedOrder.size > 0;
      },

      clear: clearAll,

      destroy() {
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("blur", clearAll);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        canvas.removeEventListener("pointerdown", onPointerDown);
        canvas.removeEventListener("pointermove", onPointerMove);
      },
    };
  };
})();
