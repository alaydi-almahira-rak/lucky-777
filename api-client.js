/* 777 Slots — API adapters.
 * The engine asks one question: "spin this bet, tell me the result".
 * Everything about money lives on your server; the client only animates what it is told.
 */
(function (global) {
  'use strict';

  /* 1) HTTP adapter — the normal case. The game runs on your server and calls your API. */
  function createHttpApi(config) {
    var cfg = config || {};
    var base = (cfg.baseUrl || '').replace(/\/$/, '');
    var getToken = cfg.getToken || function () { return global.SLOTS_TOKEN || ''; };
    var doFetch = cfg.fetch || global.fetch;

    function call(path, body) {
      var headers = { 'Content-Type': 'application/json' };
      var token = getToken();
      if (token) headers.Authorization = 'Bearer ' + token;
      if (body && body.idempotencyKey) headers['Idempotency-Key'] = body.idempotencyKey;
      return doFetch(base + path, {
        method: 'POST',
        headers: headers,
        credentials: cfg.credentials || 'omit',
        body: JSON.stringify(body || {})
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) {
            var err = new Error(data.message || ('Request failed (' + res.status + ')'));
            err.code = data.code || 'HTTP_' + res.status;
            err.status = res.status;
            throw err;
          }
          return data;
        });
      });
    }

    return {
      session: function () { return call('/session', { game: cfg.gameId || 'slots777' }); },
      spin: function (req) {
        return call('/spin', {
          game: cfg.gameId || 'slots777',
          bet: req.bet,
          lines: req.lines,
          stake: req.stake,
          idempotencyKey: req.idempotencyKey
        });
      }
    };
  }

  /* 2) Native bridge adapter — the app owns the HTTP call in Java/Kotlin/Swift/JS native code.
   *    The page posts a request; the shell answers on the same id. */
  function createBridgeApi(config) {
    var cfg = config || {};
    var pending = {};
    var seq = 0;

    global.__slotsBridgeResolve = function (id, ok, data) {
      var entry = pending[id];
      if (!entry) return;
      delete pending[id];
      if (ok) entry.resolve(data);
      else {
        var err = new Error((data && data.message) || 'Bridge error');
        err.code = (data && data.code) || 'BRIDGE_ERROR';
        entry.reject(err);
      }
    };

    function send(kind, payload) {
      return new Promise(function (resolve, reject) {
        var id = 'req-' + (++seq);
        pending[id] = { resolve: resolve, reject: reject };
        var message = { type: 'slots777:' + kind, id: id, payload: payload };
        if (cfg.send) cfg.send(message);
        else if (global.ReactNativeWebView) global.ReactNativeWebView.postMessage(JSON.stringify(message));
        else if (global.SlotsAndroid && global.SlotsAndroid.postMessage) global.SlotsAndroid.postMessage(JSON.stringify(message));
        else if (global.webkit && global.webkit.messageHandlers && global.webkit.messageHandlers.slots) {
          global.webkit.messageHandlers.slots.postMessage(message);
        } else { reject(new Error('No native bridge available')); }
      });
    }

    return {
      session: function () { return send('session', { game: cfg.gameId || 'slots777' }); },
      spin: function (req) {
        return send('spin', { bet: req.bet, lines: req.lines, stake: req.stake, idempotencyKey: req.idempotencyKey });
      }
    };
  }

  /* 3) Demo adapter — the same shape as the two above, with local random reels and fake credits. */
  function createLocalApi(startBalance) {
    return global.Slots777.createDemoApi(startBalance);
  }

  global.Slots777Api = {
    createHttpApi: createHttpApi,
    createBridgeApi: createBridgeApi,
    createLocalApi: createLocalApi
  };
})(typeof window !== 'undefined' ? window : this);
