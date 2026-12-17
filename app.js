/* Boot the game.
 * Language: ?lang=en for English (Arabic is the default).
 * API: default is the built-in demo; ?api=http uses the server API (see INTEGRATION.md),
 *      ?api=bridge uses the native WebView bridge.
 * Preview states for screenshots: ?state=win, ?state=bigwin, ?state=spin.
 */
(function () {
  var params = new URLSearchParams(location.search);
  var lang = params.get('lang') || 'ar';
  var dict = (window.LUCKY_STRINGS && window.LUCKY_STRINGS[lang]) || window.LUCKY_STRINGS.ar;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  var mode = params.get('state') || '';
  var gridWin = [["seven","bell","cherry"],["seven","seven","diamond"],["seven","bell","bar"]];
  var gridBig = [["bell","seven","cherry"],["seven","seven","seven"],["bar","seven","diamond"]];
  var api;

  if (mode) {
    var big = mode === 'bigwin';
    api = {
      session: function () { return Promise.resolve({ balance: 1000, jackpot: 5120 }); },
      spin: function () {
        return Promise.resolve(big
          ? { grid: gridBig, totalWin: 5120, balance: 6132, jackpot: 5000, jackpotWon: true }
          : { grid: gridWin, totalWin: 700, balance: 1684, jackpot: 5120, jackpotWon: false });
      }
    };
  } else if (params.get('api') === 'http') {
    api = window.Slots777Api.createHttpApi({
      baseUrl: params.get('base') || '/api/slots',
      getToken: function () { return window.SLOTS_TOKEN || ''; }
    });
  } else if (params.get('api') === 'bridge') {
    api = window.Slots777Api.createBridgeApi();
  } else {
    api = window.Slots777Api.createLocalApi(1000);
  }

  window.game = window.Slots777.createSlotsGame({
    mount: document.getElementById('game'),
    api: api,
    sound: true,
    theme: 'lucky',
    strings: dict,
    diamonds: 30000,
    level: 43,
    xp: { cur: 4300, max: 6000 },
    onEvent: function (event) {
      /* The shell (native or parent page) hears about every balance change here. */
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(event));
      else if (window.SlotsAndroid && window.SlotsAndroid.postMessage) window.SlotsAndroid.postMessage(JSON.stringify(event));
    }
  });

  if (mode) setTimeout(function () { window.game.spin(); }, 250);
})();
