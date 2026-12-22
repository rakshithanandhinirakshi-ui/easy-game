(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});

  function boot() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
      throw new Error("Could not find #game-canvas element.");
    }

    const game = AlpineGame.createGame(canvas);
    game.start();

    // Exposed for quick debugging and future extensions
    window.alpineGameInstance = game;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
