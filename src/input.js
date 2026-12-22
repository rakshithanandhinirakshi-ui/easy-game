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

  const MOVE_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
  ]);

  AlpineGame.createInput = function createInput(canvas, handlers) {
    const pressed = new Set();

    function onKeyDown(event) {
      if (PREVENT_DEFAULT_KEYS.has(event.code)) {
        event.preventDefault();
      }

      if (event.repeat) {
        return;
      }

      pressed.add(event.code);

      if (MOVE_KEYS.has(event.code) && handlers.onMoveStart) {
        handlers.onMoveStart();
      } else if (event.code === "Space" || event.code === "Enter") {
        handlers.onStartOrConfirm();
      } else if (event.code === "KeyP" || event.code === "Escape") {
        handlers.onTogglePause();
      } else if (event.code === "KeyR") {
        handlers.onReset();
      }
    }

    function onKeyUp(event) {
      pressed.delete(event.code);
    }

    function onBlur() {
      pressed.clear();
    }

    function onPointerDown() {
      canvas.focus({ preventScroll: true });
      handlers.onCanvasClick();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    canvas.addEventListener("pointerdown", onPointerDown);

    return {
      getMoveVector() {
        let x = 0;
        let y = 0;
        if (pressed.has("ArrowLeft") || pressed.has("KeyA")) x -= 1;
        if (pressed.has("ArrowRight") || pressed.has("KeyD")) x += 1;
        if (pressed.has("ArrowUp") || pressed.has("KeyW")) y -= 1;
        if (pressed.has("ArrowDown") || pressed.has("KeyS")) y += 1;

        const len = Math.hypot(x, y);
        if (len > 1) {
          x /= len;
          y /= len;
        }
        return { x, y };
      },

      destroy() {
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("blur", onBlur);
        canvas.removeEventListener("pointerdown", onPointerDown);
      },
    };
  };
})();
