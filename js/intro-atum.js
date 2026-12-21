// ============================================================
//  INTRO — plays the opening video, then reveals the cosmos.
//  Loaded at the top of <body> so it covers the page at once.
//  Open cosmos.html?intro to force it while testing.
// ============================================================
(function () {
  const INTRO_CONFIG = {
    oncePerSession: true, // false = also play when coming back from the galaxy
    playOnReload: true, // play again when the page is refreshed
    startTimeout: 5000, // ms to wait for the video before giving up
    fade: 900, // ms, same as the transition in intro-atum.css
  };
  const STORAGE_KEY = "cosmosIntroShown";

  // width / height of each exported version
  const VIDEOS = [
    { ratio: 1920 / 1080, src: "media/intro/atum-16x9.webm" },
    { ratio: 1440 / 1080, src: "media/intro/atum-4x3.webm" },
    { ratio: 838 / 1440, src: "media/intro/atum-9x16.webm" },
  ];

  const forced = new URLSearchParams(location.search).has("intro");
  let seen = false;
  try {
    seen = sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch (e) {
    /* storage unavailable: just play it */
  }
  const nav = performance.getEntriesByType("navigation")[0];
  if (INTRO_CONFIG.playOnReload && nav && nav.type === "reload") seen = false;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!forced && (reduced || (INTRO_CONFIG.oncePerSession && seen))) return;

  // Pick the version closest to the shape of the window
  const screenRatio = innerWidth / innerHeight;
  const distance = (v) => Math.abs(Math.log(v.ratio / screenRatio));
  const best = VIDEOS.reduce((a, b) => (distance(b) < distance(a) ? b : a));

  // ---- Build the layer ----
  const intro = document.createElement("div");
  intro.id = "atum-intro";

  const video = document.createElement("video");
  video.muted = true; // browsers only autoplay muted video
  video.playsInline = true; // iPhone: don't open the native player
  video.preload = "auto";
  video.setAttribute("aria-hidden", "true");
  video.src = best.src;

  intro.append(video);
  document.body.prepend(intro);

  // Keep the keyboard out of the page while it is covered
  function setPageInert(on) {
    for (const el of document.body.children) {
      if (el !== intro) el.inert = on;
    }
  }
  const lockPage = () => setPageInert(true);
  document.addEventListener("DOMContentLoaded", lockPage);

  // ---- End (video finished, Esc pressed or failed) ----
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    document.removeEventListener("DOMContentLoaded", lockPage);
    document.removeEventListener("keydown", onKey, true);
    setPageInert(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch (e) {
      /* ignore */
    }
    intro.classList.add("sair");
    setTimeout(() => intro.remove(), INTRO_CONFIG.fade);
    // cosmos.js waits for this before prefetching the galaxy assets
    document.dispatchEvent(new Event("atum-intro-end"));
  }

  function onKey(e) {
    if (e.key !== "Escape") return;
    e.stopImmediatePropagation(); // don't also close the mobile warning
    finish();
  }

  // Never leave the visitor stuck if the video stops advancing
  let lastPosition = 0;
  let timer = setTimeout(watch, INTRO_CONFIG.startTimeout);
  function watch() {
    if (!document.hidden && video.currentTime === lastPosition) return finish();
    lastPosition = video.currentTime;
    timer = setTimeout(watch, INTRO_CONFIG.startTimeout);
  }

  document.addEventListener("keydown", onKey, true);
  video.addEventListener("ended", finish);
  video.addEventListener("error", finish);
  video.play().catch((e) => {
    // Autoplay refused (e.g. battery saver): go straight to the cosmos
    if (e.name === "NotAllowedError") finish();
  });
})();
