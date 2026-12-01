/* OS behaviours: back stack, app layer, recents, haptics, keyboard.
 *
 * Kept separate from studio.js on purpose. The studio is an editor that renders
 * a phone; this file is the phone. It reads the artboard's existing DOM and
 * never mutates studio state, so the editor's behaviour is unchanged unless the
 * gesture bar is used to enter the OS.
 */
(() => {
  "use strict";

  const artboard = document.getElementById("artboard");
  if (!artboard) return;

  const $ = (selector, root = document) => root.querySelector(selector);
  const osApp = $("#osApp");
  const osAppTitle = $("#osAppTitle");
  const osAppBody = $("#osAppBody");
  const osRecents = $("#osRecents");
  const osRecentsList = $("#osRecentsList");
  const osHome = $("#osHome");
  if (!osApp || !osRecents || !osHome) return;

  const RECENTS_KEY = "lumen.os.recents.v1";
  const APPS = {
    weather: { name: "Weather" },
    clock: { name: "Clock" },
    notes: { name: "Notes" },
    search: { name: "Search" },
  };

  const state = {
    view: { view: "home" },
    recents: loadRecents(),
  };

  function loadRecents() {
    try {
      const raw = sessionStorage.getItem(RECENTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id) => APPS[id]) : [];
    } catch {
      return [];
    }
  }

  function saveRecents() {
    try {
      sessionStorage.setItem(RECENTS_KEY, JSON.stringify(state.recents));
    } catch {
      /* storage is optional; the OS still works without it */
    }
  }

  const reduced = () =>
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function haptic(ms = 8) {
    if (reduced()) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* vibration is a nicety, not a requirement */
    }
  }

  function paint(mutate) {
    if (typeof document.startViewTransition !== "function" || reduced()) {
      mutate();
      return;
    }
    try {
      document.startViewTransition(mutate);
    } catch {
      mutate();
    }
  }

  /* ---- app content, read from what the page actually knows -------------- */

  function appContent(id) {
    if (id === "weather") {
      const temp = $("#weatherTemp")?.textContent?.trim() || "—";
      const place = $("#weatherPlace")?.textContent?.trim() || "Set location";
      const note = $("#weatherNote")?.textContent?.trim() || "";
      const known = temp !== "—" && temp !== "";
      return {
        /* An em dash at display size reads as a loading bar, so an unset
         * location is stated in words instead. */
        value: known ? temp : place,
        body: known
          ? `${place}${note ? ` · ${note}` : ""}\nOpen-Meteo supplies the reading. Device weather sensors are not exposed to the browser.`
          : `${note || "No location set."}\nOpen-Meteo supplies the reading once a place is chosen in the studio. Device weather sensors are not exposed to the browser.`,
      };
    }
    if (id === "clock") {
      const now = new Date();
      const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const date = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
      return { value: time, body: `${date}\nThe clock reads the system time of this device.` };
    }
    if (id === "notes") {
      return {
        value: "No notes",
        body: "Notes you create in the installed build are stored per surface. This browser build has none yet.",
      };
    }
    return { value: "Search", body: "Opens the studio command palette." };
  }

  function renderApp() {
    const id = state.view.id;
    const meta = APPS[id];
    if (!meta) return;
    const content = appContent(id);
    osAppTitle.textContent = meta.name;
    osAppBody.innerHTML = "";
    const value = document.createElement("strong");
    value.className = "os-app-value";
    value.textContent = content.value;
    const body = document.createElement("span");
    body.textContent = content.body;
    osAppBody.append(value, body);
    osApp.setAttribute("aria-hidden", "false");
  }

  function renderRecents() {
    osRecents.querySelector(".os-recents-launch")?.remove();
    osRecentsList.innerHTML = "";
    if (!state.recents.length) {
      const empty = document.createElement("p");
      empty.className = "os-recents-empty";
      empty.textContent = "Nothing open. Apps you open appear here, and stay until you close them.";
      osRecentsList.append(empty);
      renderLaunchers();
      return;
    }
    for (const id of state.recents) {
      const card = document.createElement("div");
      /* data-os-app, not data-app: the studio delegates clicks on [data-app]
       * to its own app sheet, and a recents card must not open that instead. */
      card.className = "os-recent";
      card.dataset.osApp = id;
      card.setAttribute("role", "button");
      card.tabIndex = 0;

      const close = document.createElement("button");
      close.type = "button";
      close.className = "os-recent-close";
      close.setAttribute("aria-label", `Close ${APPS[id].name}`);
      close.innerHTML = '<svg class="glyph"><use href="#i-close" /></svg>';
      close.addEventListener("click", (event) => {
        event.stopPropagation();
        dismiss(id);
      });

      const icon = document.createElement("span");
      icon.className = "os-recent-icon";
      icon.innerHTML = `<svg class="glyph"><use href="#i-${id}" /></svg>`;

      const text = document.createElement("div");
      const name = document.createElement("span");
      name.className = "os-recent-name";
      name.textContent = APPS[id].name;
      const note = document.createElement("span");
      note.className = "os-recent-note";
      note.textContent = appContent(id).value;
      text.append(name, note);

      card.append(close, icon, text);
      attachFling(card, id);
      card.addEventListener("click", () => go({ view: "app", id }));
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          go({ view: "app", id });
        }
      });
      osRecentsList.append(card);
    }
    renderLaunchers();
  }

  /* A recents surface with nothing in it would be a dead end, so it also lists
   * the apps that can be launched. These open through the same path as a card. */
  function renderLaunchers() {
    const row = document.createElement("div");
    row.className = "os-recents-launch";
    for (const [id, meta] of Object.entries(APPS)) {
      if (id === "search") continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "os-launch";
      button.dataset.launch = id;
      button.textContent = meta.name;
      button.addEventListener("click", () => go({ view: "app", id }));
      row.append(button);
    }
    osRecents.append(row);
  }

  /* Fling to dismiss: the card follows the finger, and on release it is
   * removed when the travel is far enough or the pointer was still moving
   * fast. Velocity, not just distance, is what makes the gesture feel native. */
  function attachFling(card, id) {
    let startAt = null;
    let lastY = 0;
    let lastT = 0;
    let velocity = 0;
    /* A drag ends with a click on the card. Without this the dismissal and the
     * card's own "resume" click race, and the app opens behind the gesture. */
    let dragged = false;

    card.addEventListener("pointerdown", (event) => {
      startAt = event.clientY;
      lastY = event.clientY;
      lastT = event.timeStamp;
      velocity = 0;
      card.style.transition = "none";
      card.setPointerCapture?.(event.pointerId);
    });

    card.addEventListener("pointermove", (event) => {
      if (startAt === null) return;
      const dy = event.clientY - startAt;
      const dt = Math.max(1, event.timeStamp - lastT);
      velocity = (event.clientY - lastY) / dt; // px per ms
      if (Math.abs(dy) > 8) dragged = true;
      lastY = event.clientY;
      lastT = event.timeStamp;
      card.style.transform = `translateY(${Math.max(0, dy)}px) scale(${1 - Math.min(0.06, dy / 3000)})`;
    });

    const release = () => {
      if (startAt === null) return;
      const travel = lastY - startAt;
      startAt = null;
      card.style.transition = "";
      card.style.transform = "";
      if (travel > 72 || velocity > 0.6) dismiss(id);
    };
    card.addEventListener("pointerup", release);
    card.addEventListener("pointercancel", release);
    card.addEventListener(
      "click",
      (event) => {
        if (!dragged) return;
        dragged = false;
        event.preventDefault();
        event.stopPropagation();
      },
      true,
    );
  }

  function dismiss(id) {
    state.recents = state.recents.filter((entry) => entry !== id);
    saveRecents();
    window.LumenStore?.patch({ recents: [...state.recents] });
    const card = osRecentsList.querySelector(`.os-recent[data-os-app="${id}"]`);
    if (card) card.dataset.dismissed = "true";
    haptic(6);
    setTimeout(renderRecents, reduced() ? 0 : 220);
  }

  /* ---- navigation ------------------------------------------------------- */

  function apply(view) {
    state.view = view;
    // Publish to the shared bus: the studio and the phone must not disagree
    // about which surface is showing.
    window.LumenStore?.patch({
      view: view.view === "app" ? "app" : view.view === "recents" ? "home" : "home",
      app: view.view === "app" ? view.id : null,
    });
    const mode = view.view === "app" ? "app" : view.view === "recents" ? "recents" : "home";
    artboard.dataset.os = mode;
    osApp.setAttribute("aria-hidden", mode === "app" ? "false" : "true");
    if (mode === "app") {
      if (!state.recents.includes(view.id)) {
        state.recents.unshift(view.id);
        saveRecents();
        window.LumenStore?.patch({ recents: [...state.recents] });
      }
      renderApp();
    }
    if (mode === "recents") renderRecents();
  }

  function go(view) {
    const source = view.view === "app" ? $(`[data-app="${view.id}"] .app-icon`) : null;
    if (source) {
      source.style.viewTransitionName = "os-app";
      setTimeout(() => {
        source.style.viewTransitionName = "";
      }, 600);
    }
    history.pushState({ lumen: view }, "");
    paint(() => apply(view));
    haptic(view.view === "app" ? 10 : 6);
  }

  function back() {
    if (state.view.view === "home") return;
    history.back();
  }

  window.addEventListener("popstate", (event) => {
    const view = event.state?.lumen ?? { view: "home" };
    paint(() => apply(view));
  });

  osHome.addEventListener("click", () => {
    if (state.view.view === "recents") return back();
    if (state.view.view === "app") return back();
    go({ view: "recents" });
  });

  $("#osAppBack")?.addEventListener("click", back);
  $("#osRecentsScrim")?.addEventListener("click", back);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.view.view !== "home") {
      event.preventDefault();
      back();
    }
  });

  /* Swipe up on the gesture bar opens recents, like a real home gesture. */
  let startY = null;
  osHome.addEventListener("pointerdown", (event) => {
    startY = event.clientY;
  });
  osHome.addEventListener("pointerup", (event) => {
    if (startY === null) return;
    const dy = startY - event.clientY;
    startY = null;
    if (dy > 24 && state.view.view === "home") go({ view: "recents" });
  });

  /* The home grid belongs to the studio: a tap there still opens the editor's
   * app preview. Apps are launched from recents, which is the OS layer's own
   * surface, so neither behaviour steals from the other. */
  artboard.addEventListener(
    "click",
    (event) => {
      const tile = event.target.closest?.("[data-app]");
      if (!tile) return;
      if (tile.closest(".os-recents")) return;
      if (artboard.dataset.os === "home") return;
      const id = tile.dataset.app;
      if (!APPS[id] || id === "search") return;
      event.preventDefault();
      event.stopPropagation();
      go({ view: "app", id });
    },
    true,
  );

  /* Release rule, symmetric in both directions: past the 0.6 threshold the panel
   * commits to where the finger was, and a throw over 0.8 px/ms commits to where
   * the finger was going — a flick is a decision, not a placement. Motion is
   * positive downward, so a downward throw closes and an upward one opens. */
  const LUMEN_RELEASE = {
    threshold: 0.6,
    flickVelocity: 0.8,
    shouldClose(progress, velocity) {
      return progress < this.threshold || velocity > this.flickVelocity;
    },
    shouldOpen(progress, velocity) {
      return progress > 1 - this.threshold || velocity < -this.flickVelocity;
    },
  };

  /* ---- the shade is a drag, not a toggle -------------------------------- */
  /* The panel follows the pointer through intermediate positions and only the
   * release commits: past the threshold it closes, short of it the panel springs
   * back. The live value lives on the shared bus so nothing else has to guess. */
  {
    /* Delegated on the artboard, not bound to the shade's own nodes: the studio
     * re-renders that subtree on every screen change, and listeners on the old
     * nodes go with it. The artboard itself survives. */
    let dragStart = null;
    let opening = false; // the gesture began closed, pulling the panel in
    let progress = 1;
    let sample = null; // last pointer position + time, for release velocity
    let velocity = 0; // px per ms, positive = downward

    const shadeEl = () => artboard.querySelector(".screen-shade");
    const isShade = () => artboard.dataset.screen === "shade";
    const setScreen = (id) => window.LumenStudio?.switchScreen(id);

    const setProgress = (value) => {
      progress = Math.min(1, Math.max(0, value));
      artboard.style.setProperty("--shade-progress", progress.toFixed(3));
      window.LumenStore?.patch({ shadeProgress: Number(progress.toFixed(3)) });
    };

    /* Records where the gesture started. Called before any screen change so the
     * re-entry observer below can tell a drag from a plain navigation. */
    const begin = (event) => {
      dragStart = event.clientY;
      sample = { y: event.clientY, t: event.timeStamp };
      velocity = 0;
    };
    const markDragging = () => shadeEl()?.classList.add("is-dragging");

    artboard.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button, input, label, .shade-card")) return;
      if (isShade()) {
        opening = false;
        begin(event);
        markDragging();
        return;
      }
      /* Closed: the panel is pulled in from the lower quarter of the phone, the
       * same place a real edge gesture starts. */
      const rect = artboard.getBoundingClientRect();
      if (event.clientY < rect.bottom - rect.height * 0.25) return;
      opening = true;
      begin(event);
      setScreen("shade");
      setProgress(0);
      markDragging();
    });

    /* Moves and the release are read from the window: the studio's own canvas
     * drags capture the pointer, and a captured move never reaches the artboard. */
    window.addEventListener("pointermove", (event) => {
      if (dragStart === null) return;
      /* A fast drag arrives coalesced: one event can carry several positions.
       * Reading them is what makes both the travel and the release speed real
       * instead of one frame behind. */
      const coalesced = event.getCoalescedEvents?.() ?? [];
      const points = coalesced.length ? coalesced : [event];
      for (const point of points) {
        if (sample && point.timeStamp > sample.t) {
          const dt = point.timeStamp - sample.t;
          if (dt >= 8) {
            velocity = (point.clientY - sample.y) / dt;
            sample = { y: point.clientY, t: point.timeStamp };
          }
        }
      }
      const last = points[points.length - 1];
      const travel = last.clientY - dragStart;
      setProgress(opening ? -travel / 300 : 1 - travel / 300);
    });

    const settle = () => {
      if (dragStart === null) return;
      const wasOpening = opening;
      dragStart = null;
      opening = false;
      shadeEl()?.classList.remove("is-dragging");
      /* One rule, read in the direction the gesture came from. */
      const outcome = wasOpening
        ? LUMEN_RELEASE.shouldOpen(progress, velocity)
          ? "open"
          : "closed"
        : LUMEN_RELEASE.shouldClose(progress, velocity)
          ? "closed"
          : "open";
      window.LumenStore?.patch({
        shadeVelocity: Number(velocity.toFixed(3)),
        shadeOutcome: outcome,
        shadeFlick: wasOpening ? velocity < -LUMEN_RELEASE.flickVelocity : velocity > LUMEN_RELEASE.flickVelocity,
      });
      if (outcome === "open") {
        setProgress(1);
        if (!isShade()) setScreen("shade");
      } else {
        setProgress(0);
        if (isShade()) setScreen("home");
        haptic(8);
      }
    };
    window.addEventListener("pointerup", settle, true);
    window.addEventListener("pointercancel", settle, true);

    /* Deterministic seam for the automated flick test: it sets the state a drag
     * would start from, never the outcome. The release path is exercised through
     * the same pointer handlers below. */
    window.LumenBuilder = {
      openShade() {
        dragStart = null;
        opening = false;
        if (!isShade()) setScreen("shade");
        setProgress(1);
      },
      closeShade() {
        dragStart = null;
        opening = false;
        setProgress(0);
        if (isShade()) setScreen("home");
      },
      state: () => ({ screen: artboard.dataset.screen, progress, velocity, dragging: dragStart !== null }),
    };

    /* Arriving at the shade through the editor must present an open panel. The
     * drag leaves the last progress behind; without this the screen appears
     * mid-gesture, half faded, on the next visit. */
    new MutationObserver(() => {
      if (artboard.dataset.screen === "shade" && dragStart === null) setProgress(1);
    }).observe(artboard, { attributes: true, attributeFilter: ["data-screen"] });

    setProgress(1);
  }

  /* ---- keyboard --------------------------------------------------------- */
  const viewport = window.visualViewport;
  if (viewport) {
    const sync = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      artboard.style.setProperty("--kb-inset", `${Math.round(inset)}px`);
    };
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    sync();
  }

  history.replaceState({ lumen: { view: "home" } }, "");
  apply({ view: "home" });

  window.LumenOS = {
    go,
    back,
    dismiss,
    apply,
    /* The type tokens are resolved on the shell, so the user font scale has to
     * be set there; setting it on the artboard would change nothing. */
    shouldCloseShade: (progress, velocity) => LUMEN_RELEASE.shouldClose(progress, velocity),
    shouldOpenShade: (progress, velocity) => LUMEN_RELEASE.shouldOpen(progress, velocity),
    get shadeProgress() {
      return Number(getComputedStyle(artboard).getPropertyValue("--shade-progress")) || 0;
    },
    setFontScale(scale) {
      const clamped = Math.min(1.8, Math.max(1, Number(scale) || 1));
      document.getElementById("artboardShell")?.style.setProperty("--md-sys-font-scale", String(clamped));
      return clamped;
    },
    get fontScale() {
      const shell = document.getElementById("artboardShell");
      return shell ? Number(getComputedStyle(shell).getPropertyValue("--md-sys-font-scale")) || 1 : 1;
    },
    get state() {
      return state;
    },
  };
})();
