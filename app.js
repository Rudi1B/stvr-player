(function () {
  "use strict";
  var video = document.getElementById("video");
  var input = document.getElementById("streamUrl");
  var status = document.getElementById("status");
  var placeholder = document.getElementById("placeholder");
  var playBtn = document.getElementById("playBtn");
  var clearBtn = document.getElementById("clearBtn");
  var hls = null;

  function say(message) { status.textContent = message; }
  function showPlayer(show) { placeholder.className = show ? "placeholder hidden" : "placeholder"; }

  function stopCurrent() {
    if (hls) { hls.destroy(); hls = null; }
    video.pause();
    video.removeAttribute("src");
    video.load();
    showPlayer(false);
  }

  function playStream() {
    var url = input.value.trim();
    if (!url) { say("Najprv vlož adresu streamu."); input.focus(); return; }
    if (!/^https?:\/\//i.test(url)) { say("Adresa musí začínať http:// alebo https://"); return; }

    stopCurrent();
    say("Načítavam stream…");

    // Prefer native HLS, which is the best first option for older LG webOS TVs.
    if (video.canPlayType("application/vnd.apple.mpegurl") ||
        video.canPlayType("application/x-mpegURL")) {
      video.src = url;
      video.load();
      video.play().then(function () {
        showPlayer(true); say("Stream sa prehráva.");
      }).catch(function () {
        showPlayer(true);
        say("Stream je načítaný. Ak sa nespustil, stlač Play v prehrávači.");
      });
      return;
    }

    // hls.js fallback for browsers with Media Source Extensions.
    if (window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: false, maxBufferLength: 30 });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, function () {
        showPlayer(true);
        video.play().then(function () { say("Stream sa prehráva."); })
          .catch(function () { say("Stream je načítaný. Stlač Play."); });
      });
      hls.on(Hls.Events.ERROR, function (_event, data) {
        if (data && data.fatal) {
          say("Prehrávanie zlyhalo: " + (data.details || data.type || "neznáma chyba") +
              ". Môže ísť o CORS alebo nepodporovaný formát.");
          showPlayer(false);
        }
      });
      return;
    }

    say("Tento prehliadač nepodporuje HLS ani Media Source Extensions. Na NANO813NA otestujeme natívne prehrávanie alebo doplníme serverový prevod.");
  }

  playBtn.addEventListener("click", playStream);
  clearBtn.addEventListener("click", function () {
    stopCurrent(); input.value = ""; say("Vymazané.");
  });
  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter") playStream();
  });

  // Optional URL handoff: ?src=https%3A%2F%2F...m3u8
  try {
    var params = new URLSearchParams(window.location.search);
    var src = params.get("src");
    if (src) { input.value = src; say("Adresa streamu bola načítaná z odkazu."); }
  } catch (_e) {}
}());
