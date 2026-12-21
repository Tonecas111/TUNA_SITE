// Screens up to this width (px) use the MOBILE cosmos.
// Also used by the mobile warning at the bottom of this file.
const MOBILE_BREAKPOINT = 768;

// ============================================================
//  DESKTOP CONFIG — grid version
// ============================================================
const ASTRO_CONFIG = {
  // Drift movement in px — ANIMATED continuously
  driftAmpMin: 0.7, // Minimum oscillation amplitude
  driftAmpMax: 3.5, // Maximum oscillation amplitude
  driftSpeedMin: 0.4, // Minimum oscillation speed
  driftSpeedMax: 1, // Maximum oscillation speed

  // Opacity (static, varies between icons but doesn't animate)
  opacityMin: 0.6,
  opacityMax: 0.95,

  // Scale (static, varies between icons but doesn't animate)
  scaleMin: 0.85,
  scaleMax: 1.25,

  // -------- Cursor interaction (linger effect) --------
  proximityRadius: 40, // Radius in px around the cursor that triggers the boost
  proximityScale: 0.2, // Extra scale added on top of the icon's base scale
  proximityFade: 0.3, // Seconds it takes for the boost to decay back to 0
  proximityOpacity: 1, // Target opacity while the cursor is close
};

// ============================================================
//  MOBILE CONFIG — free-floating version (independent from desktop)
// ============================================================
const MOBILE_CONFIG = {
  // -------- How many icons --------
  iconCount: 200, // Number of photo + video + text icons on screen (credits NOT included)
  includeCredits: true, // Adds exactly 1 credits icon on top of iconCount

  // -------- Mix between photo / video / text --------
  // "auto"   -> proportions are calculated from the real amount of each
  //             type in cosmosData
  // "manual" -> uses mixManual below (values are relative weights; they
  //             don't need to add up to 100, they are normalised)
  mixMode: "auto",
  mixManual: {
    fotografia: 40, // %
    video: 25, // %
    texto: 35, // %
  },

  // -------- Icon size --------
  symbolSize: 20, // Base icon size in px (before the random scale below)
  sizeFactor: {
    // Per-type visual balancing (same tweaks as desktop CSS)
    fotografia: 1,
    texto: 1,
    video: 0.95,
    creditos: 1.02,
  },

  // -------- Free roaming across the whole screen --------
  travelSpeedMin: 6, // Minimum travel speed in px/second
  travelSpeedMax: 20, // Maximum travel speed in px/second
  meanderAmount: 1.2, // How much the heading swings left/right, in radians (0 = straight lines)
  meanderSpeedMin: 0.05, // Slowest heading swing (radians/second)
  meanderSpeedMax: 0.2, // Fastest heading swing (radians/second)

  // -------- Small wobble on top of the travel (same idea as desktop drift) --------
  driftAmpMin: 0.7,
  driftAmpMax: 3.5,
  driftSpeedMin: 0.4,
  driftSpeedMax: 1,

  // -------- Opacity (static, varies between icons) --------
  opacityMin: 0.6,
  opacityMax: 0.95,

  // -------- Scale (static, varies between icons) --------
  scaleMin: 0.5,
  scaleMax: 1.25,
};

// Small helper: random float between min and max
const rand = (min, max) => min + Math.random() * (max - min);

// ============================================================
//  MAIN IIFE — builds the cosmos and runs the animation loops.
//  Wrapped in an IIFE to keep variables out of the global scope.
//  Two modes share the same #cosmos container:
//    - desktop: grid, each icon on its coordinate
//    - mobile : free-floating icons, tap anywhere to enter
// ============================================================
(function () {
  const ROWS = 23; // Grid height (number of rows)
  const COLS = 41; // Grid width (number of columns)
  const grid = document.getElementById("cosmos"); // Cosmos container
  const tooltip = document.getElementById("tooltip"); // Floating tooltip element (desktop only)

  // Map of item type -> PNG icon path
  const ICONS = {
    fotografia: "media/icons/fotografia.png",
    texto: "media/icons/texto.png",
    video: "media/icons/video.png",
    creditos: "media/icons/creditos.png",
  };

  // Quick lookup by "row-col" so we know which cells get an icon
  const map = new Map();
  cosmosData.forEach((d) => map.set(`${d.row}-${d.col}`, d));

  // ============================================================
  //  DESKTOP MODE
  //  Returns a cleanup function that undoes everything.
  // ============================================================
  function initDesktop() {
    grid.classList.remove("cosmos--mobile");
    document.body.classList.remove("cosmos-mobile");

    // ------------------------------------------------------------
    // Build the grid cell by cell. Cells without data stay empty
    // (just reserve the space); cells with data receive an icon
    // plus hover/click behaviour.
    // ------------------------------------------------------------
    for (let r = 1; r <= ROWS; r++) {
      for (let c = 1; c <= COLS; c++) {
        const data = map.get(`${r}-${c}`); // Data for this cell (if any)
        const cell = document.createElement("div"); // Cell wrapper
        cell.className = "cell" + (data ? "" : " empty"); // Empty cells get the ".empty" modifier

        if (data) {
          const icon = document.createElement("img"); // Icon element for this astro
          icon.className = "symbol";
          icon.src = ICONS[data.type]; // Resolve the PNG path from the type
          icon.alt = data.type;
          icon.dataset.type = data.type;

          const C = ASTRO_CONFIG; // Short alias for readability below

          // Movement parameters (animated) — stored as data-attrs so
          // we can rebuild the state array in a single pass later.
          icon.dataset.ax = rand(C.driftAmpMin, C.driftAmpMax).toFixed(2); // Amplitude X
          icon.dataset.ay = rand(C.driftAmpMin, C.driftAmpMax).toFixed(2); // Amplitude Y
          icon.dataset.sx = rand(C.driftSpeedMin, C.driftSpeedMax).toFixed(3); // Speed X
          icon.dataset.sy = rand(C.driftSpeedMin, C.driftSpeedMax).toFixed(3); // Speed Y
          icon.dataset.px = (Math.random() * Math.PI * 2).toFixed(3); // Phase X (random offset)
          icon.dataset.py = (Math.random() * Math.PI * 2).toFixed(3); // Phase Y (random offset)

          // Opacity and scale (static — applied once, never animated)
          const staticOpacity = rand(C.opacityMin, C.opacityMax);
          const staticScale = rand(C.scaleMin, C.scaleMax);
          icon.dataset.ob = staticOpacity.toFixed(3); // Base opacity, saved for the cursor boost
          icon.dataset.scb = staticScale.toFixed(3); // Base scale, saved for the cursor boost
          icon.style.opacity = staticOpacity.toFixed(2);
          // Note: scale is NOT set here because the transform is rewritten every frame in rAF

          cell.appendChild(icon);

          // ---- Hover: show tooltip + mark icon as "hovered" ----
          cell.addEventListener("mouseenter", () => {
            tooltip.textContent = data.caption || "";
            tooltip.classList.add("visible");
            tooltip.classList.toggle(
              "tooltip--creditos",
              data.type === "creditos",
            ); // Special styling for the credits tooltip
            icon.classList.add("hovered");
          });
          cell.addEventListener("mouseleave", () => {
            tooltip.classList.remove("visible");
            tooltip.classList.remove("tooltip--creditos");
            icon.classList.remove("hovered");
          });

          // ---- Click: navigate to the galaxy view (credits are not clickable) ----
          if (data.type !== "creditos") {
            cell.addEventListener("click", () => {
              const params = new URLSearchParams({
                row: data.row,
                col: data.col,
                id: data.id || "",
              });
              window.location.href = "galaxia.html?" + params.toString();
            });
          }
        }

        grid.appendChild(cell);
      }
    }

    // ------------------------------------------------------------
    // Build the animation state array once — reading from the DOM
    // every frame would be far too slow.
    // ------------------------------------------------------------
    const icons = Array.from(grid.querySelectorAll(".symbol"));

    const state = icons.map((el) => ({
      el,
      ax: parseFloat(el.dataset.ax), // Amplitude X
      ay: parseFloat(el.dataset.ay), // Amplitude Y
      sx: parseFloat(el.dataset.sx), // Speed X
      sy: parseFloat(el.dataset.sy), // Speed Y
      px: parseFloat(el.dataset.px), // Phase X
      py: parseFloat(el.dataset.py), // Phase Y
      ob: parseFloat(el.dataset.ob), // Base opacity (static)
      scb: parseFloat(el.dataset.scb), // Base scale (static)
      boost: 0, // Current cursor-proximity boost (0..1)
    }));

    // ------------------------------------------------------------
    // Cache the on-screen center of each icon. Recomputed only on
    // resize/scroll because getBoundingClientRect is expensive.
    // ------------------------------------------------------------
    function refreshPositions() {
      for (const s of state) {
        const r = s.el.getBoundingClientRect();
        s.cx = r.left + r.width / 2;
        s.cy = r.top + r.height / 2;
      }
    }
    refreshPositions();
    window.addEventListener("resize", refreshPositions);
    window.addEventListener("scroll", refreshPositions, { passive: true });

    // Cursor tracking (used by the proximity boost)
    const mouse = { x: -9999, y: -9999, active: false };

    function onMouseMove(e) {
      // Proximity boost tracking
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;

      // Tooltip follows the cursor. Flips side depending on whether
      // the cursor is on the left or right half of the window, so
      // the label never gets clipped by the viewport edge.
      tooltip.style.left = e.clientX + "px";
      tooltip.style.top = e.clientY + "px";

      const mid = window.innerWidth / 2;
      if (e.clientX > mid + 40) {
        tooltip.classList.add("flip"); // Right half: flip tooltip to the left of the cursor
      } else if (e.clientX < mid - 40) {
        tooltip.classList.remove("flip"); // Left half: default position (right of the cursor)
      }
      // 40px dead zone in the middle to prevent flicker when crossing the center
    }

    function onMouseLeave() {
      mouse.active = false; // Cursor left the window — disable the boost
    }

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseleave", onMouseLeave);

    const start = performance.now(); // Reference time for the sine waves
    let lastTime = performance.now(); // Previous frame timestamp (for delta time)
    let rafId = 0;

    // ============================================================
    // Main animation loop (runs every frame via rAF).
    // Updates drift, cursor-proximity boost, scale and opacity.
    // ============================================================
    function animate(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.1); // Delta time clamped to avoid huge jumps
      lastTime = now;
      const t = (now - start) / 1000; // Elapsed time in seconds

      const C = ASTRO_CONFIG;
      const r2 = C.proximityRadius * C.proximityRadius; // Squared radius (avoid sqrt per icon)
      const decayPerSec = 1 / C.proximityFade; // How fast the boost fades to zero

      for (let i = 0; i < state.length; i++) {
        const s = state[i];
        if (s.el.classList.contains("hovered")) continue; // Skip icons being hovered (CSS takes over)

        // ---- Update the cursor-proximity boost ----
        if (mouse.active) {
          const dx = mouse.x - s.cx;
          const dy = mouse.y - s.cy;
          if (dx * dx + dy * dy <= r2) {
            s.boost = 1; // Cursor is inside the proximity radius
          } else {
            s.boost = Math.max(0, s.boost - dt * decayPerSec); // Decay back to 0
          }
        } else {
          s.boost = Math.max(0, s.boost - dt * decayPerSec);
        }

        // ---- Drift movement (the only thing animated continuously) ----
        const x = Math.sin(t * s.sx + s.px) * s.ax;
        const y = Math.cos(t * s.sy + s.py) * s.ay;

        // ---- Scale: static base + cursor boost (with ease-out curve) ----
        const eased = s.boost * (2 - s.boost); // Quadratic ease-out on the boost
        const scale = s.scb + eased * C.proximityScale;

        s.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(2)})`;

        // ---- Opacity: only touched when the boost changes, to avoid redundant style writes ----
        if (s.boost > 0) {
          const opacity = s.ob + eased * (C.proximityOpacity - s.ob);
          s.el.style.opacity = opacity.toFixed(2);
        } else if (s.lastBoost > 0) {
          // Boost just ended: reset to base opacity, one single time
          s.el.style.opacity = s.ob.toFixed(2);
        }
        s.lastBoost = s.boost; // Remember this frame's boost for the next iteration
      }

      rafId = requestAnimationFrame(animate);
    }

    rafId = requestAnimationFrame(animate); // Kick off the loop

    // Cleanup — called when switching to mobile mode
    return function cleanupDesktop() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", refreshPositions);
      window.removeEventListener("scroll", refreshPositions);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onMouseLeave);
      tooltip.classList.remove("visible", "tooltip--creditos", "flip");
    };
  }

  // ============================================================
  //  MOBILE MODE
  //  Free-floating icons (no grid), tap anywhere to open the
  //  galaxy in the middle. Returns a cleanup function.
  // ============================================================

  // Fisher-Yates shuffle (in place)
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Builds the list of icon types to show on mobile, following
  // iconCount and the photo/video/text mix from MOBILE_CONFIG.
  function buildMobileTypeList() {
    const M = MOBILE_CONFIG;
    const kinds = ["fotografia", "video", "texto"];

    // Weights: real proportions from the data, or manual percentages
    let weights;
    if (M.mixMode === "manual") {
      weights = kinds.map((k) => Math.max(0, Number(M.mixManual[k]) || 0));
    } else {
      weights = kinds.map((k) => cosmosData.filter((d) => d.type === k).length);
    }
    let total = weights.reduce((a, b) => a + b, 0);
    if (total === 0) {
      weights = kinds.map(() => 1); // Nothing to go on: split evenly
      total = kinds.length;
    }

    // Largest-remainder rounding so the counts add up to EXACTLY iconCount
    const n = Math.max(0, Math.round(M.iconCount));
    const raw = weights.map((w) => (w / total) * n);
    const counts = raw.map(Math.floor);
    let left = n - counts.reduce((a, b) => a + b, 0);
    const order = raw
      .map((v, i) => ({ i, frac: v - Math.floor(v) }))
      .sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < left; k++) counts[order[k].i]++;

    const list = [];
    kinds.forEach((kind, i) => {
      for (let k = 0; k < counts[i]; k++) list.push(kind);
    });
    if (M.includeCredits) list.push("creditos"); // Exactly one
    return shuffle(list);
  }

  // Item closest to the middle of the grid (credits excluded, they
  // are not clickable). This is where the galaxy opens on mobile.
  function pickCenterItem() {
    const centerRow = (ROWS + 1) / 2;
    const centerCol = (COLS + 1) / 2;
    let best = null;
    let bestDist = Infinity;
    for (const d of cosmosData) {
      if (!d || d.type === "creditos") continue;
      const dr = d.row - centerRow;
      const dc = d.col - centerCol;
      const dist = dr * dr + dc * dc;
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return (
      best || { row: Math.round(centerRow), col: Math.round(centerCol), id: "" }
    );
  }

  function openGalaxyFromMiddle() {
    const target = pickCenterItem();
    const params = new URLSearchParams({
      row: target.row,
      col: target.col,
      id: target.id || "",
    });
    window.location.href = "galaxia.html?" + params.toString();
  }

  function initMobile() {
    grid.classList.add("cosmos--mobile");
    document.body.classList.add("cosmos-mobile");

    const M = MOBILE_CONFIG;
    let W = window.innerWidth; // Roaming area = visible window
    let H = window.innerHeight;

    const items = [];
    const placed = []; // Positions already taken (for even initial spread)

    // "Best candidate" sampling: try a few random spots and keep the
    // one farthest from the icons already placed. Gives an even
    // distribution without looking like a grid.
    function pickSpot() {
      let best = null;
      let bestD = -1;
      for (let k = 0; k < 10; k++) {
        const x = Math.random() * W;
        const y = Math.random() * H;
        let d = Infinity;
        for (const p of placed) {
          const dx = p.x - x;
          const dy = p.y - y;
          d = Math.min(d, dx * dx + dy * dy);
        }
        if (d > bestD) {
          bestD = d;
          best = { x, y };
        }
      }
      return best;
    }

    function draw(s, t) {
      const wx = Math.sin(t * s.sx + s.px) * s.ax; // Wobble X
      const wy = Math.cos(t * s.sy + s.py) * s.ay; // Wobble Y
      s.el.style.transform = `translate3d(${(s.x - s.half + wx).toFixed(2)}px, ${(s.y - s.half + wy).toFixed(2)}px, 0) scale(${s.scale.toFixed(2)})`;
    }

    buildMobileTypeList().forEach((type) => {
      const size = M.symbolSize * (M.sizeFactor[type] || 1);
      const spot = pickSpot();
      placed.push(spot);

      const img = document.createElement("img");
      img.className = "m-symbol";
      img.src = ICONS[type];
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      img.draggable = false;
      img.style.width = size.toFixed(1) + "px";
      img.style.height = size.toFixed(1) + "px";
      img.style.opacity = rand(M.opacityMin, M.opacityMax).toFixed(2); // Static

      const s = {
        el: img,
        size,
        half: size / 2,
        x: spot.x, // Center of the icon, in px
        y: spot.y,
        scale: rand(M.scaleMin, M.scaleMax), // Static
        // Free roaming
        speed: rand(M.travelSpeedMin, M.travelSpeedMax), // px/s
        heading: Math.random() * Math.PI * 2, // Main direction (radians)
        ms: rand(M.meanderSpeedMin, M.meanderSpeedMax), // Heading swing speed
        mp: Math.random() * Math.PI * 2, // Heading swing phase
        // Wobble
        ax: rand(M.driftAmpMin, M.driftAmpMax),
        ay: rand(M.driftAmpMin, M.driftAmpMax),
        sx: rand(M.driftSpeedMin, M.driftSpeedMax),
        sy: rand(M.driftSpeedMin, M.driftSpeedMax),
        px: Math.random() * Math.PI * 2,
        py: Math.random() * Math.PI * 2,
      };
      s.margin = size * s.scale + M.driftAmpMax; // Off-screen margin before wrapping

      draw(s, 0); // Initial position, so nothing flashes at (0,0)
      grid.appendChild(img);
      items.push(s);
    });

    // Keep icons proportionally placed when the window changes
    // (rotation, address bar showing/hiding)
    function onResize() {
      const newW = window.innerWidth;
      const newH = window.innerHeight;
      if (newW === W && newH === H) return;
      for (const s of items) {
        s.x *= newW / W;
        s.y *= newH / H;
      }
      W = newW;
      H = newH;
    }
    window.addEventListener("resize", onResize);

    // Tap anywhere on the cosmos -> galaxy in the middle.
    // (The "+" button sits above #cosmos, so taps on it never get here.)
    grid.addEventListener("click", openGalaxyFromMiddle);

    const start = performance.now();
    let lastTime = start;
    let rafId = 0;

    function animate(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.1); // Clamped: no jumps after a background tab
      lastTime = now;
      const t = (now - start) / 1000;

      for (let i = 0; i < items.length; i++) {
        const s = items[i];

        // Heading swings slowly left/right around the main direction,
        // so icons meander instead of moving in straight lines
        const angle = s.heading + M.meanderAmount * Math.sin(t * s.ms + s.mp);
        s.x += Math.cos(angle) * s.speed * dt;
        s.y += Math.sin(angle) * s.speed * dt;

        // Leave one side, come back from the opposite one
        if (s.x < -s.margin) s.x = W + s.margin;
        else if (s.x > W + s.margin) s.x = -s.margin;
        if (s.y < -s.margin) s.y = H + s.margin;
        else if (s.y > H + s.margin) s.y = -s.margin;

        draw(s, t);
      }

      rafId = requestAnimationFrame(animate);
    }
    rafId = requestAnimationFrame(animate);

    // Cleanup — called when switching to desktop mode
    return function cleanupMobile() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      grid.removeEventListener("click", openGalaxyFromMiddle);
    };
  }

  // ------------------------------------------------------------
  // Mode switch: picks desktop or mobile from the window width and
  // rebuilds if the window crosses the breakpoint (e.g. rotating
  // a tablet, resizing a desktop window).
  // ------------------------------------------------------------
  const mobileQuery = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`);
  let cleanup = null;

  function setMode() {
    if (cleanup) cleanup();
    grid.textContent = ""; // Remove whatever the previous mode built
    cleanup = mobileQuery.matches ? initMobile() : initDesktop();
  }

  if (mobileQuery.addEventListener) {
    mobileQuery.addEventListener("change", setMode);
  } else {
    mobileQuery.addListener(setMode); // Older Safari
  }
  setMode();
})();

// ============================================================
//  PREFETCH — galaxy assets
//  Runs in the background while the user explores the cosmos.
//  When they enter the galaxy view, the browser serves the
//  files straight from cache instead of hitting the network.
// ============================================================
window.addEventListener("load", () => {
  // Small delay so we don't compete with the cosmos initial load
  const start = () => setTimeout(prefetchGalaxiaAssets, 1200);

  // Wait for the intro to end: creating all these <video> elements
  // while it plays freezes the intro video in Firefox
  if (document.querySelector("#atum-intro:not(.sair)")) {
    document.addEventListener("atum-intro-end", start, { once: true });
  } else {
    start();
  }
});

function prefetchGalaxiaAssets() {
  if (typeof cosmosData === "undefined") {
    console.warn("prefetch: cosmosData não está definido");
    return;
  }

  cosmosData.forEach((item) => {
    if (!item || !item.media) return; // Skip items with no media attached

    if (item.type === "fotografia") {
      // Full prefetch for images via <link rel="prefetch">
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.href = item.media;
      link.as = "image";
      link.setAttribute("fetchpriority", "low"); // Low priority — don't steal bandwidth
      document.head.appendChild(link);
    } else if (item.type === "video") {
      // For videos: create a hidden <video preload="metadata">.
      // This makes the browser fetch only the first bytes (enough
      // for the first frame), which is exactly what the galaxy
      // needs to render the thumbnail.
      const v = document.createElement("video");
      v.src = item.media;
      v.preload = "metadata";
      v.muted = true;
      v.style.display = "none";
      document.body.appendChild(v);
    }
  });

  console.log(`prefetch: ${cosmosData.length} assets em fila para a galáxia`);
}
