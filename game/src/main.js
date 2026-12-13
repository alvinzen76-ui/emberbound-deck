/* Emberbound Deck - Main canvas loop and application bootstrap */
var EB = (typeof globalThis !== 'undefined' && globalThis.EB) || {};
if (typeof globalThis !== 'undefined') globalThis.EB = EB;

(function (EB) {
  'use strict';

  function parseQueryParam(name) {
    if (typeof window === 'undefined' || !window.location || !window.location.search) return null;
    var q = window.location.search.slice(1).split('&');
    for (var i = 0; i < q.length; i++) {
      var parts = q[i].split('=');
      if (decodeURIComponent(parts[0] || '') === name) {
        return decodeURIComponent(parts[1] || '');
      }
    }
    return null;
  }

  function boot() {
    if (typeof document === 'undefined') return null;
    var canvas = document.getElementById('game');
    if (!canvas) return null;
    var ctx = canvas.getContext('2d');
    var runCount = 1;

    var app = {
      canvas: canvas,
      ctx: ctx,
      state: null,
      ui: {
        time: 0,
        mouseX: 0,
        mouseY: 0,
        hoverButton: null,
        hoverRelicIdx: -1,
        hoverNodeId: null,
        hoverEnemyIdx: -1,
        hoverRewardIdx: -1,
        hoverShopIdx: -1,
        hoverRestIdx: -1,
        dragCardIdx: -1,
        showDeck: false
      },
      startNewRun: function (seed) {
        var useSeed = seed || ('EMBER-' + (100 + runCount * 73));
        runCount++;
        app.state = EB.Engine.createRun(useSeed);
        app.ui.showDeck = false;
        app.ui.hoverNodeId = null;
        app.ui.hoverEnemyIdx = -1;
        return app.state;
      }
    };

    var initialSeed = parseQueryParam('seed') || 'EMBER-2026';
    app.state = EB.Engine.createRun(initialSeed);

    var shotName = parseQueryParam('shot');
    if (shotName && EB.Shots) {
      EB.Shots.preset(shotName, app);
    }

    EB.Input.bind(canvas, app);
    EB.App = app;

    var lastTime = 0;
    function frame(ts) {
      var now = ts * 0.001;
      var dt = lastTime ? Math.min(0.05, Math.max(0.001, now - lastTime)) : 0.016;
      lastTime = now;
      app.ui.time = now;

      EB.Render.updateEffects(app.state, dt);
      EB.Render.draw(ctx, app.state, app.ui);
      EB.HUD.draw(ctx, app.state, app.ui);

      window.requestAnimationFrame(frame);
    }

    window.requestAnimationFrame(frame);
    return app;
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }

  EB.Main = { boot: boot };
})(EB);
