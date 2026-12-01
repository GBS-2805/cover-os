(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const STORAGE_KEY = "lumen.mockup.v2";
  const LEGACY_KEY = "lumen-studio-study-v1";
  const WEATHER_KEY = "lumen.mockup.weather.v2";
  const WEATHER_TTL = 3 * 60 * 60 * 1000;

  const SURFACE_MODES = [
    { id: "cover", name: "Cover", designWidth: 948, designHeight: 1048, panel: "948 × 1048", label: "FlexWindow" },
    { id: "inner", name: "This Phone", designWidth: 948, designHeight: 2106, panel: "1080 × 2400", label: "Inner display" },
  ];

  const SCREENS = [
    { id: "home", name: "Home", thumb: "home" },
    { id: "lock", name: "Lock screen", thumb: "lock" },
    { id: "shade", name: "Shade", thumb: "shade" },
  ];

  const LAYERS = {
    home: [
      { id: "masthead", name: "Masthead", icon: "type", group: "Typography" },
      { id: "weather", name: "Weather card", icon: "weather", group: "Live data" },
      { id: "apps", name: "Built-in apps", icon: "grid", group: "App grid" },
      { id: "dock", name: "Dock", icon: "layers", group: "Chrome" },
    ],
    lock: [
      { id: "lock-time", name: "Clock", icon: "type", group: "Typography" },
      { id: "lock-notifications", name: "Native notification state", icon: "bell", group: "Android surface" },
    ],
    shade: [
      { id: "preview-controls", name: "Preview controls", icon: "sliders", group: "Real controls" },
      { id: "native-note", name: "Native system state", icon: "phone", group: "Android surface" },
    ],
  };

  const COLORS = [
    { hex: "#2E5BFF", name: "Cobalt" },
    { hex: "#FF4D2E", name: "Vermilion" },
    { hex: "#16805B", name: "Juniper" },
    { hex: "#C9A227", name: "Ochre" },
    { hex: "#8D5BFF", name: "Iris" },
    { hex: "#141513", name: "Ink" },
  ];

  const APPS = [
    { id: "weather", label: "Weather", icon: "weather", tint: "tint-orange", source: "Open-Meteo" },
    { id: "clock", label: "Clock", icon: "clock", tint: "tint-ink", source: "System clock" },
    { id: "notes", label: "Notes", icon: "notes", tint: "tint-yellow", source: "Local notes" },
  ];

  const FONT_FAMILIES = {
    fraunces: '"Fraunces", Georgia, serif',
    instrument: '"Instrument Serif", Georgia, serif',
    newsreader: '"Newsreader", Georgia, serif',
    bricolage: '"Bricolage Grotesque", sans-serif',
    space: '"Space Grotesk", sans-serif',
    mono: '"IBM Plex Mono", monospace',
  };
  const UI_FONT_FAMILIES = {
    space: '"Space Grotesk", sans-serif',
    geist: '"Geist", sans-serif',
    bricolage: '"Bricolage Grotesque", sans-serif',
  };
  const DISPLAY_NAMES = {
    fraunces: "Fraunces", instrument: "Instrument Serif", newsreader: "Newsreader",
    bricolage: "Bricolage Grotesque", space: "Space Grotesk", mono: "IBM Plex Mono",
  };
  const UI_NAMES = { space: "Space Grotesk", geist: "Geist", bricolage: "Bricolage Grotesque" };

  const PATTERNS = [
    { id: "none", name: "None" },
    { id: "flow", name: "Flow lines" },
    { id: "woven", name: "Woven grid" },
    { id: "nodes", name: "Node garden" },
    { id: "pixel", name: "Pixel field" },
    { id: "rings", name: "Broken rings" },
    { id: "truchet", name: "Truchet" },
    { id: "iso", name: "Iso cross" },
    { id: "stripes", name: "Signal stripes" },
  ];

  const MOTIFS = [
    { id: "none", name: "None" },
    { id: "arc", name: "Arc" },
    { id: "orbit", name: "Orbit" },
    { id: "bloom", name: "Bloom" },
    { id: "fold", name: "Fold" },
    { id: "cut", name: "Cut" },
    { id: "column", name: "Rule" },
  ];

  const PALETTES = [
    { id: "cobalt", name: "Cobalt", accent: "#2E5BFF", colors: ["#111210", "#F4F0E6", "#2E5BFF", "#FF4D2E"] },
    { id: "ember", name: "Ember", accent: "#FF4D2E", colors: ["#1A1210", "#F5E8DC", "#FF4D2E", "#F0B45E"] },
    { id: "juniper", name: "Juniper", accent: "#16805B", colors: ["#101A16", "#EDF2E8", "#16805B", "#B6E36B"] },
    { id: "iris", name: "Iris", accent: "#8D5BFF", colors: ["#15111E", "#F1ECF7", "#8D5BFF", "#E6A3C8"] },
    { id: "ochre", name: "Ochre", accent: "#C9A227", colors: ["#1B1710", "#F6F0DE", "#C9A227", "#365B8C"] },
    { id: "mono", name: "Mono", accent: "#141513", colors: ["#141513", "#F4F0E6", "#8A8579", "#D8FF57"] },
  ];

  /* The seeds above stay the source of truth; tonal ramps and scheme roles are
   * generated from them by scripts/generate-palettes.mjs and assigned in here,
   * so the studio still works from the literal when that file is absent. */
  for (const palette of PALETTES) {
    const generated = (window.LUMEN_PALETTES || []).find((entry) => entry.id === palette.id);
    if (generated) Object.assign(palette, generated);
  }

  const TYPE_CARDS = [
    { id: "fraunces", name: "Fraunces", meta: "Variable display", sample: "Aa" },
    { id: "instrument", name: "Instrument Serif", meta: "Editorial", sample: "Aa" },
    { id: "newsreader", name: "Newsreader", meta: "Text serif", sample: "Aa" },
    { id: "bricolage", name: "Bricolage Grotesque", meta: "Display sans", sample: "Aa" },
    { id: "space", name: "Space Grotesk", meta: "Interface", sample: "Aa" },
  ];

  const PLUGINS = [
    { key: "columns", name: "Column grid", icon: "grid", detail: "Align the composition to the shared column rhythm." },
    { key: "baseline", name: "Baseline rhythm", icon: "rows", detail: "Reveal the 20 px baseline used by the artboard." },
    { key: "safe", name: "Safe margins", icon: "frame", detail: "Inset guide for the cover and inner surfaces." },
    { key: "symmetry", name: "Symmetry axis", icon: "columns", detail: "Center and mid-line guides for the composition." },
    { key: "reducedMotion", name: "Motion guard", icon: "motion", detail: "Respect the browser's reduced-motion preference." },
  ];

  const NONE_COUNT = PATTERNS.filter((item) => item.id === "none").length + MOTIFS.filter((item) => item.id === "none").length;
  const CARD_COUNT = PATTERNS.length + MOTIFS.length + TYPE_CARDS.length + PALETTES.length + PLUGINS.length;
  const MATERIAL_COUNT = CARD_COUNT - NONE_COUNT;

  const MOTION = {
    calm: { duration: 1200, curve: "cubic-bezier(0.2, 0.8, 0.2, 1)", label: "Calm" },
    quick: { duration: 420, curve: "cubic-bezier(0.2, 0.9, 0.1, 1)", label: "Quick" },
    editorial: { duration: 1200, curve: "cubic-bezier(0.16, 1, 0.3, 1)", label: "Editorial" },
  };

  const DEFAULT_STATE = {
    surface: "cover",
    screen: "home",
    selection: "masthead",
    accent: "#2E5BFF",
    mode: "dark",
    comp: "editorial",
    font: "fraunces",
    size: 72,
    tracking: -0.04,
    uppercase: false,
    columns: 12,
    gutter: 12,
    overlays: { columns: false, baseline: false, safe: true, symmetry: false },
    offsets: {},
    hidden: {},
    locked: {},
    opacity: {},
    notes: "",
    motion: "editorial",
    speed: 1,
    reducedMotion: false,
    uiFont: "space",
    pattern: "none",
    motif: "none",
  };

  const artboard = $("#artboard");
  const artboardShell = $("#artboardShell");
  const selection = $("#selection");
  const canvas = $("#canvas");
  const layerTree = $("#layerTree");
  const surfaceList = $("#surfaceList");
  const frameList = $("#frameList");
  const saveState = $("#saveState");
  const inspector = $("#inspector");
  const handoff = $("#handoff");
  const palette = $("#palette");
  const library = $("#library");
  const libraryContent = $("#libraryContent");
  const paletteInput = $("#paletteInput");
  const paletteList = $("#paletteList");
  const toastEl = $("#toast");
  const weatherDialog = $("#weatherDialog");
  const appDialog = $("#appDialog");
  const appDialogBody = $("#appDialogBody");
  const appDialogTitle = $("#appDialogTitle");

  let storageOk = true;
  let selectedByScreen = { home: "masthead", lock: "lock-time", shade: "preview-controls" };
  let state = loadState();
  let undoStack = [];
  let redoStack = [];
  let activeTab = "design";
  let autoFit = true;
  let toastTimer = 0;
  let saveTimer = 0;
  let drag = null;
  let paletteItems = [];
  let paletteIndex = 0;
  let lastRangeBefore = null;
  let libraryTab = "patterns";
  let version = null;
  let weatherSearchAbort = null;
  let weatherResultsCache = [];

  let weather = loadWeather();

  selectedByScreen[state.screen] = state.selection;

  function loadState() {
    const base = structuredClone(DEFAULT_STATE);
    try {
      localStorage.removeItem(LEGACY_KEY);
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || typeof saved !== "object") return base;
      const next = { ...base, ...saved };
      next.overlays = { ...base.overlays, ...(saved.overlays || {}) };
      next.notes = typeof saved.notes === "string" ? saved.notes : "";
      next.offsets = { ...(saved.offsets || {}) };
      next.hidden = { ...(saved.hidden || {}) };
      next.locked = { ...(saved.locked || {}) };
      next.opacity = { ...(saved.opacity || {}) };
      next.favourites = Array.isArray(saved.favourites) ? saved.favourites.filter((id) => PALETTES_IDS.has(id)) : [];
      if (!SURFACE_MODES.some((surface) => surface.id === next.surface)) next.surface = "cover";
      if (!SCREENS.some((screen) => screen.id === next.screen)) next.screen = "home";
      if (!LAYERS[next.screen].some((layer) => layer.id === next.selection)) next.selection = LAYERS[next.screen][0].id;
      if (!UI_FONT_FAMILIES[next.uiFont]) next.uiFont = "space";
      if (!FONT_FAMILIES[next.font]) next.font = "fraunces";
      if (!PATTERNS.some((pattern) => pattern.id === next.pattern)) next.pattern = "none";
      if (!MOTIFS.some((motif) => motif.id === next.motif)) next.motif = "none";
      return next;
    } catch {
      storageOk = false;
      return base;
    }
  }

  function loadWeather() {
    const base = {
      place: null,
      lat: null,
      lon: null,
      timezone: null,
      units: "c",
      data: null,
      fetchedAt: null,
      state: "idle",
      error: null,
    };
    try {
      const saved = JSON.parse(localStorage.getItem(WEATHER_KEY) || "null");
      if (!saved || typeof saved !== "object") return base;
      if (!Number.isFinite(saved.lat) || !Number.isFinite(saved.lon)) return base;
      if (saved.lat < -90 || saved.lat > 90 || saved.lon < -180 || saved.lon > 180) return base;
      if (!saved.place || typeof saved.place.name !== "string") return base;
      const next = {
        ...base,
        place: saved.place,
        lat: saved.lat,
        lon: saved.lon,
        timezone: typeof saved.timezone === "string" ? saved.timezone : null,
        units: saved.units === "f" ? "f" : "c",
        data: saved.data && typeof saved.data === "object" ? saved.data : null,
        fetchedAt: Number.isFinite(saved.fetchedAt) ? saved.fetchedAt : null,
      };
      if (next.data && next.fetchedAt && Date.now() - next.fetchedAt < 24 * 60 * 60 * 1000) {
        next.state = "cached";
      }
      return next;
    } catch {
      return base;
    }
  }

  function serialize(includeView = false) {
    const payload = {
      accent: state.accent,
      mode: state.mode,
      comp: state.comp,
      font: state.font,
      size: state.size,
      tracking: state.tracking,
      uppercase: state.uppercase,
      columns: state.columns,
      gutter: state.gutter,
      overlays: state.overlays,
      offsets: state.offsets,
      hidden: state.hidden,
      locked: state.locked,
      opacity: state.opacity,
      notes: state.notes,
      motion: state.motion,
      speed: state.speed,
      reducedMotion: state.reducedMotion,
      uiFont: state.uiFont,
      pattern: state.pattern,
      motif: state.motif,
    };
    if (includeView) {
      payload.surface = state.surface;
      payload.screen = state.screen;
      payload.selection = state.selection;
    }
    return JSON.stringify(payload);
  }

  function setSaveState(kind, text) {
    if (!saveState) return;
    saveState.dataset.state = kind;
    const label = $("span", saveState);
    if (label) label.textContent = text;
    const note = $("#canvasSaveNote");
    if (note) {
      note.textContent = kind === "error"
        ? "Local save unavailable."
        : kind === "saved"
          ? "Saved locally in this browser."
          : kind === "saving"
            ? "Saving locally…"
            : "Local save available in this browser.";
    }
  }

  function checkStorage() {
    try {
      const probe = `${STORAGE_KEY}.probe`;
      localStorage.setItem(probe, "1");
      const ok = localStorage.getItem(probe) === "1";
      localStorage.removeItem(probe);
      storageOk = ok;
    } catch {
      storageOk = false;
    }
    if (!storageOk) setSaveState("error", "Local save unavailable");
    else if (localStorage.getItem(STORAGE_KEY)) setSaveState("idle", "Loaded locally");
    else setSaveState("idle", "Local only");
  }

  function queueSave() {
    clearTimeout(saveTimer);
    setSaveState("saving", "Saving locally");
    saveTimer = window.setTimeout(saveNow, 180);
  }

  function saveNow() {
    if (!storageOk) {
      setSaveState("error", "Local save unavailable");
      return false;
    }
    const payload = serialize(false);
    try {
      localStorage.setItem(STORAGE_KEY, payload);
      if (localStorage.getItem(STORAGE_KEY) !== payload) throw new Error("read-back failed");
      setSaveState("saved", "Saved locally");
      return true;
    } catch {
      storageOk = false;
      setSaveState("error", "Local save unavailable");
      return false;
    }
  }

  function persistWeather() {
    if (!storageOk) return;
    try {
      localStorage.setItem(WEATHER_KEY, JSON.stringify({
        place: weather.place,
        lat: weather.lat,
        lon: weather.lon,
        timezone: weather.timezone,
        units: weather.units,
        data: weather.data,
        fetchedAt: weather.fetchedAt,
      }));
    } catch {
      storageOk = false;
    }
  }

  function pushHistory(before) {
    const after = serialize();
    if (!before || before === after) return;
    undoStack.push(before);
    if (undoStack.length > 40) undoStack.shift();
    redoStack = [];
  }

  function commit(mutator, options = {}) {
    const before = serialize();
    mutator();
    pushHistory(before);
    if (options.render !== false) render();
    queueSave();
    publishShared();
  }

  /* The facts the phone also cares about go on the shared bus; editor-only
   * state (selection, offsets, hidden layers) stays local. */
  function publishShared() {
    window.LumenStore?.patch({
      accent: state.accent,
      mode: state.mode,
      favourites: [...(state.favourites || [])],
      view: state.screen === "shade" ? "shade" : state.screen === "lock" ? "lock" : "home",
    });
  }

  function undo() {
    if (!undoStack.length) {
      toast("Nothing to undo");
      return;
    }
    redoStack.push(serialize());
    restore(undoStack.pop());
    queueSave();
    toast("Undone");
  }

  function redo() {
    if (!redoStack.length) {
      toast("Nothing to redo");
      return;
    }
    undoStack.push(serialize());
    restore(redoStack.pop());
    queueSave();
    toast("Redone");
  }

  function restore(snapshot) {
    const saved = JSON.parse(snapshot);
    state = { ...state, ...saved };
    state.overlays = { ...DEFAULT_STATE.overlays, ...(saved.overlays || {}) };
    state.offsets = { ...(saved.offsets || {}) };
    state.hidden = { ...(saved.hidden || {}) };
    state.locked = { ...(saved.locked || {}) };
    state.opacity = { ...(saved.opacity || {}) };
    if (!LAYERS[state.screen]) state.screen = "home";
    if (!LAYERS[state.screen].some((layer) => layer.id === state.selection)) state.selection = LAYERS[state.screen][0].id;
    selectedByScreen[state.screen] = state.selection;
    render();
    window.setTimeout(syncSelection, 60);
  }

  function hexToRgba(hex, alpha) {
    const normalized = hex.replace("#", "");
    const value = normalized.length === 3
      ? normalized.split("").map((char) => char + char).join("")
      : normalized;
    const number = Number.parseInt(value, 16);
    const red = (number >> 16) & 255;
    const green = (number >> 8) & 255;
    const blue = number & 255;
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  function getLayerMeta(id = state.selection) {
    return LAYERS[state.screen].find((layer) => layer.id === id) || null;
  }

  function getLayerEl(id = state.selection) {
    if (!id) return null;
    return artboard.querySelector(`.screen-${state.screen} [data-layer="${id}"]`);
  }

  function getOffset(id) {
    return state.offsets[id] || { x: 0, y: 0 };
  }

  function surfaceMode(id = state.surface) {
    return SURFACE_MODES.find((surface) => surface.id === id) || SURFACE_MODES[0];
  }

  function render() {
    const surface = surfaceMode();
    document.documentElement.style.setProperty("--signal", state.accent);
    document.documentElement.style.setProperty("--signal-wash", hexToRgba(state.accent, 0.1));
    artboard.style.setProperty("--signal", state.accent);
    artboard.style.setProperty("--signal-wash", hexToRgba(state.accent, 0.14));
    artboard.style.setProperty("--display-size", `${state.size}px`);
    artboard.style.setProperty("--tracking", `${state.tracking}em`);
    artboard.style.setProperty("--display-family", FONT_FAMILIES[state.font] || FONT_FAMILIES.fraunces);
    artboard.style.setProperty("--ui-family", UI_FONT_FAMILIES[state.uiFont] || UI_FONT_FAMILIES.space);
    artboard.style.setProperty("--columns", state.columns);
    artboard.style.setProperty("--gutter", `${state.gutter}px`);
    const period = (surface.designWidth - 96 + state.gutter) / Math.max(1, state.columns);
    artboard.style.setProperty("--col-period", `${period}px`);
    artboard.style.setProperty("--motion-duration", `${motionDuration()}ms`);
    artboard.style.setProperty("--motion-curve", MOTION[state.motion].curve);
    artboard.dataset.surface = state.surface;
    artboard.dataset.screen = state.screen;
    artboard.dataset.composition = state.comp;
    artboard.dataset.pattern = state.pattern || "none";
    artboard.dataset.motif = state.motif || "none";
    artboard.classList.toggle("mode-light", state.mode === "light");
    artboard.classList.toggle("uppercase-labels", Boolean(state.uppercase));
    artboardShell.style.setProperty("--surface-height", `${surface.designHeight}px`);

    ["columns", "baseline", "safe", "symmetry"].forEach((name) => {
      artboard.classList.toggle(`show-${name}`, Boolean(state.overlays[name]));
    });

    applyLayerState();
    applyContent();
    renderSurfaces();
    renderLayers();
    renderFrames();
    renderSwatches();
    renderAppsList();
    renderWeather();
    renderClock();
    syncControls();
    applyInspectorTab();
    if (!library.hidden) renderLibrary();
    if (!handoff.hidden) renderHandoff();
    requestAnimationFrame(syncSelection);
  }

  function applyLayerState() {
    LAYERS[state.screen].forEach((layer) => {
      const el = getLayerEl(layer.id);
      if (!el) return;
      const offset = getOffset(layer.id);
      el.style.setProperty("--dx", `${offset.x || 0}px`);
      el.style.setProperty("--dy", `${offset.y || 0}px`);
      el.classList.toggle("layer-hidden", Boolean(state.hidden[layer.id]));
      el.classList.toggle("layer-locked", Boolean(state.locked[layer.id]));
      const opacity = state.opacity[layer.id];
      el.style.opacity = opacity == null ? "" : String(opacity / 100);
      el.setAttribute("aria-hidden", state.hidden[layer.id] ? "true" : "false");
    });
  }

  function currentHeadline() {
    return new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(new Date());
  }

  function currentSupportingLine() {
    return new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: "numeric" }).format(new Date());
  }

  function applyContent() {
    const title = currentHeadline();
    const sub = currentSupportingLine();
    setText("#artTitle", title);
    setText("#artSub", sub);
    setText("#contentTitlePreview", title);
    setText("#contentSubPreview", sub);
    setText("#handoffArtTitle", title);
    setText("#motionTitle", title);
    setText("#docName", `${title} editorial`);
  }

  function renderSurfaces() {
    const surface = surfaceMode();
    surfaceList.innerHTML = SCREENS.map((screen) => {
      const active = screen.id === state.screen;
      return `
        <button class="surface-item${active ? " is-active" : ""}" data-screen="${screen.id}" aria-pressed="${active}">
          <span class="surface-thumb ${screen.thumb}"></span>
          <span class="surface-copy"><strong>${screen.name}</strong><small>${surface.name} · ${surface.designHeight}px</small></span>
          ${active ? '<span class="surface-check"><svg class="glyph"><use href="#i-check" /></svg></span>' : ""}
        </button>`;
    }).join("");
  }

  function renderLayers() {
    let previousGroup = "";
    layerTree.innerHTML = LAYERS[state.screen].map((layer) => {
      const active = layer.id === state.selection;
      const hidden = Boolean(state.hidden[layer.id]);
      const locked = Boolean(state.locked[layer.id]);
      let group = "";
      if (layer.group !== previousGroup) {
        previousGroup = layer.group;
        group = `<div class="layer-group-label">${layer.group}</div>`;
      }
      return `${group}
        <div class="layer-item${active ? " is-active" : ""}${hidden ? " is-hidden" : ""}" data-layer-id="${layer.id}" role="button" tabindex="0" aria-pressed="${active}" aria-label="${layer.name}">
          <span class="layer-icon"><svg class="glyph"><use href="#i-${layer.icon}" /></svg></span>
          <span class="layer-name">${layer.name}</span>
          <span class="layer-actions">
            <button data-layer-control="visibility" data-layer-id="${layer.id}" class="${hidden ? "" : "is-on"}" aria-label="${hidden ? "Show" : "Hide"} ${layer.name}" title="${hidden ? "Show" : "Hide"}">
              <svg class="glyph"><use href="#i-${hidden ? "eye-off" : "eye"}" /></svg>
            </button>
            <button data-layer-control="lock" data-layer-id="${layer.id}" class="${locked ? "is-on" : ""}" aria-label="${locked ? "Unlock" : "Lock"} ${layer.name}" title="${locked ? "Unlock" : "Lock"}">
              <svg class="glyph"><use href="#i-${locked ? "lock" : "unlock"}" /></svg>
            </button>
          </span>
        </div>`;
    }).join("");
    setText("#layerCount", LAYERS[state.screen].length);
  }

  function renderFrames() {
    const surface = surfaceMode();
    frameList.innerHTML = SCREENS.map((screen) => {
      const active = screen.id === state.screen;
      return `
        <button class="frame-card${active ? " is-active" : ""}" data-screen="${screen.id}" aria-pressed="${active}">
          <span class="frame-preview ${screen.id}"><span class="mini-orb"></span></span>
          <span class="frame-foot"><strong>${screen.name}</strong><span>${surface.designHeight}px</span></span>
        </button>`;
    }).join("");
  }

  function renderSwatches() {
    const swatches = COLORS.map((color) => `
      <button class="swatch${color.hex.toLowerCase() === state.accent.toLowerCase() ? " is-active" : ""}"
        style="background:${color.hex}" data-accent="${color.hex}" aria-label="${color.name}" title="${color.name} · ${color.hex}"></button>
    `).join("");
    const row = $("#swatchRow");
    if (row) row.innerHTML = swatches;
    const shade = $("#shadeSwatches");
    if (shade) {
      shade.innerHTML = COLORS.slice(0, 4).map((color) => `
        <button class="${color.hex.toLowerCase() === state.accent.toLowerCase() ? "is-active" : ""}"
          style="background:${color.hex}" data-accent="${color.hex}" aria-label="${color.name}"></button>
      `).join("");
    }
  }

  function renderAppsList() {
    const list = $("#appList");
    if (!list) return;
    list.innerHTML = APPS.map((app) => `
      <div class="app-row">
        <span class="mini-app-icon ${app.tint}"><svg><use href="#i-${app.icon}" /></svg></span>
        <span>${app.label}</span>
        <span class="app-row-state">${app.source}</span>
      </div>
    `).join("");
  }

  function syncControls() {
    const surface = surfaceMode();
    $$("[data-surface-mode]").forEach((button) => {
      const active = button.dataset.surfaceMode === state.surface;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    $$("[data-mode]").forEach((button) => button.classList.toggle("is-active", button.dataset.mode === state.mode));
    $$("[data-comp]").forEach((button) => button.classList.toggle("is-active", button.dataset.comp === state.comp));
    $$("[data-motion]").forEach((button) => button.classList.toggle("is-active", button.dataset.motion === state.motion));
    $$("[data-overlay]").forEach((button) => button.classList.toggle("is-active", Boolean(state.overlays[button.dataset.overlay])));
    $$("[data-overlay-toggle]").forEach((input) => {
      input.checked = Boolean(state.overlays[input.dataset.overlayToggle]);
    });

    setValue("#columnsRange", state.columns);
    setValue("#gutterRange", state.gutter);
    setValue("#sizeRange", state.size);
    setValue("#trackingRange", state.tracking);
    setValue("#speedRange", state.speed);
    setText("#columnsValue", state.columns);
    setText("#gutterValue", state.gutter);
    setText("#sizeValue", state.size);
    setText("#trackingValue", state.tracking.toFixed(2).replace("-", "−"));
    setText("#speedValue", `${state.speed.toFixed(1)}×`);
    setText("#accentValue", state.accent.toUpperCase());
    setText("#surfaceMeta", `${surface.name} · ${surface.designWidth} × ${surface.designHeight} · ${state.mode}`);
    setText("#surfaceLabel", surface.name);
    setText("#surfaceSize", `${surface.designWidth} × ${surface.designHeight}`);
    setText("#docContext", `${surface.label} surface`);
    setText("#motionMeta", `${MOTION[state.motion].label} · ${(motionDuration() / 1000).toFixed(1)}s`);
    setText("#timelineDuration", `0:00 / 0:${(motionDuration() / 1000).toFixed(1)}`);
    setText("#contentAppsMeta", `${APPS.length} visible`);
    setText("#navLibraryCount", MATERIAL_COUNT);
    setText("#navAddonCount", PLUGINS.length);
    setText("#frameCount", SCREENS.length);
    setText("#filmMeta", `${SCREENS.length} screens · ${SURFACE_MODES.length} surfaces`);
    setText("#libraryMeta", `${CARD_COUNT} cards · ${MATERIAL_COUNT} materials`);
    setText("#navVersion", version || "—");

    const fontSelect = $("#fontSelect");
    if (fontSelect && document.activeElement !== fontSelect) fontSelect.value = state.font;
    const uiFontSelect = $("#uiFontSelect");
    if (uiFontSelect && document.activeElement !== uiFontSelect) uiFontSelect.value = state.uiFont;
    const uppercase = $("#uppercaseToggle");
    if (uppercase && document.activeElement !== uppercase) uppercase.checked = Boolean(state.uppercase);
    const reduced = $("#reducedMotion");
    if (reduced && document.activeElement !== reduced) reduced.checked = Boolean(state.reducedMotion);
    const shadeReduced = $("#shadeReducedMotion");
    if (shadeReduced && document.activeElement !== shadeReduced) shadeReduced.checked = Boolean(state.reducedMotion);

    const layer = getLayerMeta();
    setText("#inspectTitle", layer ? layer.name : "Surface");
    setText("#inspectKicker", layer ? layer.group : "Canvas");
    setText("#positionMeta", layer ? layer.name : "No layer");
    const offset = getOffset(state.selection);
    const posX = $("#posX");
    const posY = $("#posY");
    if (posX && document.activeElement !== posX) posX.value = String(offset.x || 0);
    if (posY && document.activeElement !== posY) posY.value = String(offset.y || 0);
    if (posX) posX.disabled = !layer || Boolean(state.locked[state.selection]);
    if (posY) posY.disabled = !layer || Boolean(state.locked[state.selection]);

    const opacity = state.opacity[state.selection] ?? 100;
    const opacityRange = $("#opacityRange");
    if (opacityRange && document.activeElement !== opacityRange) opacityRange.value = String(opacity);
    setText("#opacityValue", `${opacity}%`);
    if (opacityRange) opacityRange.disabled = !layer;
    setText("#screenCrumb", (SCREENS.find((screen) => screen.id === state.screen) || SCREENS[0]).name);
    setText("#zoomValue", `${Math.round(readZoom() * 100)}%`);
    setText("#weatherSourceLabel", weatherSourceLabel());
    renderWeatherProvenance();
  }

  function setValue(selector, value) {
    const element = $(selector);
    if (element && document.activeElement !== element) element.value = String(value);
  }

  function setText(selector, value) {
    const element = $(selector);
    if (element) element.textContent = String(value);
  }

  function motionDuration() {
    if (state.reducedMotion) return 1;
    const base = MOTION[state.motion]?.duration || 1200;
    return Math.round(base / clamp(state.speed, 0.5, 1.8));
  }

  function applyInspectorTab() {
    $$("[data-inspector-tab]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.inspectorTab === activeTab);
      button.setAttribute("aria-selected", String(button.dataset.inspectorTab === activeTab));
    });
    $$("[data-inspector-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.inspectorPanel !== activeTab;
    });
  }

  function setInspectorTab(tab, openOnMobile = false) {
    activeTab = tab;
    applyInspectorTab();
    if (openOnMobile && isCompactLayout()) {
      document.body.classList.remove("layers-open");
      document.body.classList.add("inspector-open");
    }
    if (isCompactLayout()) window.setTimeout(compactInspector, 30);
  }

  function isCompactLayout() {
    return window.matchMedia("(max-width: 760px)").matches;
  }

  function enhanceInspectorSections() {
    $$(".inspect-panel").forEach((panel) => {
      const heads = $$(".section-head", panel);
      heads.forEach((head) => {
        const summary = document.createElement("summary");
        summary.className = "section-head";
        summary.innerHTML = `${head.innerHTML}<svg class="glyph group-chevron"><use href="#i-chevron" /></svg>`;
        const body = document.createElement("div");
        body.className = "group-body";
        let node = head.nextSibling;
        while (node && !(node.nodeType === 1 && node.classList.contains("section-head"))) {
          const next = node.nextSibling;
          body.appendChild(node);
          node = next;
        }
        const details = document.createElement("details");
        details.className = "control-group";
        details.open = true;
        details.append(summary, body);
        head.replaceWith(details);
      });
    });
  }

  function compactInspector() {
    if (!isCompactLayout()) return;
    const panel = $(".inspect-panel:not([hidden])");
    if (!panel) return;
    $$(".control-group", panel).forEach((group, index) => { group.open = index === 0; });
    const scroller = $(".inspector-scroll");
    if (scroller) scroller.scrollTop = 0;
  }

  function selectLayer(id, options = {}) {
    if (!getLayerMeta(id)) return;
    const changed = state.selection !== id;
    state.selection = id;
    selectedByScreen[state.screen] = id;
    if (changed) {
      renderLayers();
      syncControls();
      requestAnimationFrame(syncSelection);
    }
    document.body.classList.remove("layers-open");
    if (options.openInspector && isCompactLayout()) {
      document.body.classList.add("inspector-open");
      window.setTimeout(compactInspector, 30);
    }
  }

  function setSurface(id) {
    if (!SURFACE_MODES.some((surface) => surface.id === id) || id === state.surface) return;
    state.surface = id;
    render();
    fitZoom();
    requestAnimationFrame(syncSelection);
  }

  /* The OS layer needs the editor's own screen switch for the shade drag; it is
   * exposed read-mostly so the two do not duplicate the rule. */
  window.LumenStudio = {
    switchScreen: (id) => {
      switchScreen(id);
      publishShared();
    },
    getState: () => ({ screen: state.screen, accent: state.accent, mode: state.mode }),
  };

  function switchScreen(id) {
    if (!LAYERS[id] || id === state.screen) return;
    state.screen = id;
    state.selection = selectedByScreen[id] || LAYERS[id][0].id;
    selectedByScreen[id] = state.selection;
    selection.hidden = true;
    render();
    window.setTimeout(syncSelection, 60);
    document.body.classList.remove("layers-open");
  }

  function syncSelection() {
    const el = getLayerEl();
    if (!el || state.hidden[state.selection]) {
      selection.hidden = true;
      return;
    }
    const artboardRect = artboard.getBoundingClientRect();
    const layerRect = el.getBoundingClientRect();
    const scale = artboardRect.width / 948 || 1;
    const top = (layerRect.top - artboardRect.top) / scale;
    const left = (layerRect.left - artboardRect.left) / scale;
    const width = layerRect.width / scale;
    const height = layerRect.height / scale;

    selection.style.left = `${left}px`;
    selection.style.top = `${top}px`;
    selection.style.width = `${Math.max(width, 3)}px`;
    selection.style.height = `${Math.max(height, 3)}px`;
    selection.hidden = false;
    setText("#selLabel", getLayerMeta()?.name || "Layer");
  }

  function toggleLayer(id, control) {
    if (!getLayerMeta(id)) return;
    commit(() => {
      if (control === "visibility") {
        state.hidden[id] = !state.hidden[id];
        if (!state.hidden[id]) delete state.hidden[id];
      }
      if (control === "lock") {
        state.locked[id] = !state.locked[id];
        if (!state.locked[id]) delete state.locked[id];
      }
    });
    window.setTimeout(syncSelection, 20);
    const layer = getLayerMeta(id);
    toast(`${layer.name} ${control === "visibility" ? (state.hidden[id] ? "hidden" : "visible") : state.locked[id] ? "locked" : "unlocked"}`);
  }

  function beginDrag(event) {
    if (event.button !== 0) return;
    if (event.target.closest("button,a,input,textarea,select,[role='slider'],[data-no-drag]")) return;
    const el = event.target.closest("[data-layer]");
    if (!el) return;
    const id = el.dataset.layer;
    if (!getLayerMeta(id)) return;
    selectLayer(id);
    if (isCompactLayout()) {
      document.body.classList.add("inspector-open");
      window.setTimeout(compactInspector, 40);
    }
    if (state.hidden[id]) return;
    if (state.locked[id]) {
      toast(`${getLayerMeta(id).name} is locked`);
      return;
    }
    const offset = getOffset(id);
    const artboardRect = artboard.getBoundingClientRect();
    drag = {
      id,
      el,
      startX: event.clientX,
      startY: event.clientY,
      baseX: offset.x || 0,
      baseY: offset.y || 0,
      scale: artboardRect.width / 948 || 1,
      moved: false,
      before: serialize(),
    };
    try { el.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointers cannot be captured */ }
    window.addEventListener("pointermove", moveDrag);
    window.addEventListener("pointerup", endDrag, { once: true });
    window.addEventListener("pointercancel", endDrag, { once: true });
  }

  function moveDrag(event) {
    if (!drag) return;
    const dx = (event.clientX - drag.startX) / drag.scale;
    const dy = (event.clientY - drag.startY) / drag.scale;
    if (!drag.moved && Math.hypot(dx, dy) < 2.5) return;
    drag.moved = true;
    document.body.classList.add("is-dragging");
    state.offsets[drag.id] = { x: Math.round(drag.baseX + dx), y: Math.round(drag.baseY + dy) };
    drag.el.style.setProperty("--dx", `${state.offsets[drag.id].x}px`);
    drag.el.style.setProperty("--dy", `${state.offsets[drag.id].y}px`);
    syncControls();
    syncSelection();
  }

  function endDrag() {
    if (!drag) return;
    const finished = drag;
    drag = null;
    document.body.classList.remove("is-dragging");
    window.removeEventListener("pointermove", moveDrag);
    if (finished.moved) {
      pushHistory(finished.before);
      queueSave();
      render();
      toast(`${getLayerMeta(finished.id)?.name || "Layer"} moved`);
    }
  }

  function setZoom(value) {
    autoFit = false;
    const next = clamp(value, 0.14, 1);
    artboardShell.style.setProperty("--zoom", String(next));
    setText("#zoomValue", `${Math.round(next * 100)}%`);
    window.setTimeout(syncSelection, 30);
  }

  function readZoom() {
    return Number.parseFloat(artboardShell.style.getPropertyValue("--zoom")) || 0.55;
  }

  function fitZoom() {
    autoFit = true;
    const surface = surfaceMode();
    const height = canvas.clientHeight - 58;
    const width = canvas.clientWidth - 34;
    const next = clamp(Math.min(height / surface.designHeight, width / surface.designWidth), 0.14, 0.92);
    artboardShell.style.setProperty("--zoom", String(next));
    setText("#zoomValue", `${Math.round(next * 100)}%`);
    window.setTimeout(syncSelection, 30);
  }

  function playMotion() {
    const el = getLayerEl();
    const target = $("#motionTarget");
    const playhead = $("#playhead");
    const duration = state.reducedMotion ? 1 : motionDuration();
    artboard.style.setProperty("--motion-duration", `${duration}ms`);
    artboard.style.setProperty("--motion-curve", MOTION[state.motion].curve);
    [el, target].forEach((node) => {
      if (!node) return;
      node.classList.remove("is-playing");
      void node.offsetWidth;
      node.classList.add("is-playing");
    });
    if (playhead) {
      playhead.getAnimations().forEach((animation) => animation.cancel());
      playhead.animate(
        [{ left: "49px" }, { left: "calc(100% - 8px)" }],
        { duration, easing: MOTION[state.motion].curve, fill: "forwards" },
      );
    }
    window.setTimeout(() => {
      el?.classList.remove("is-playing");
      target?.classList.remove("is-playing");
    }, duration + 80);
    toast(`${MOTION[state.motion].label} motion · ${(duration / 1000).toFixed(1)}s`);
  }

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("is-visible"), 2200);
  }

  function openPresent() {
    const surface = surfaceMode();
    const overlay = document.createElement("div");
    overlay.className = "present-overlay";
    overlay.innerHTML = `<div class="present-bar"><span>Lumen Studio · ${surface.name}</span><button class="button ghost" data-present-close>Close</button></div><div class="present-stage"></div>`;
    const clone = artboard.cloneNode(true);
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    clone.querySelectorAll(".selection, .overlay").forEach((node) => node.remove());
    clone.style.setProperty("--zoom", "1");
    clone.style.width = `${surface.designWidth}px`;
    clone.style.height = `${surface.designHeight}px`;
    const stage = overlay.querySelector(".present-stage");
    stage.append(clone);
    stage.style.width = `${surface.designWidth}px`;
    stage.style.height = `${surface.designHeight}px`;
    stage.style.transform = `scale(${clamp(Math.min((window.innerWidth - 48) / surface.designWidth, (window.innerHeight - 112) / surface.designHeight), 0.18, 0.98)})`;
    document.body.append(overlay);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay || event.target.closest("[data-present-close]")) overlay.remove();
    });
  }

  function computedToken(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function cssTokens() {
    return `:root {
  --surface-ink: ${computedToken("--ink")};
  --surface-paper: ${computedToken("--paper")};
  --signal: ${state.accent};
  --signal-wash: ${hexToRgba(state.accent, 0.14)};
  --display: ${FONT_FAMILIES[state.font] || FONT_FAMILIES.fraunces};
  --ui: ${UI_FONT_FAMILIES[state.uiFont] || UI_FONT_FAMILIES.space};
  --mono: "IBM Plex Mono", monospace;
  --pattern: "${state.pattern}";
  --motif: "${state.motif}";
  --display-size: ${state.size}px;
  --tracking: ${state.tracking}em;
  --grid-columns: ${state.columns};
  --grid-gutter: ${state.gutter}px;
  --motion-calm: ${MOTION.calm.duration}ms ${MOTION.calm.curve};
  --motion-quick: ${MOTION.quick.duration}ms ${MOTION.quick.curve};
  --motion-editorial: ${MOTION.editorial.duration}ms ${MOTION.editorial.curve};
}`;
  }

  function weatherSourceLabel() {
    if (weather.state === "live") return "Open-Meteo · live";
    if (weather.state === "cached") return "Open-Meteo · cached";
    if (weather.state === "loading") return "Open-Meteo · fetching";
    if (weather.state === "error") return "Open-Meteo · unavailable";
    return "Not set";
  }

  function weatherProvenanceText() {
    if (!weather.place) return "No location selected. Weather is not shown until a real place is selected.";
    const place = [weather.place.name, weather.place.admin1, weather.place.country].filter(Boolean).join(", ");
    const lines = [
      `Source: Open-Meteo`,
      `Place: ${place}`,
      `Coordinates: ${weather.lat.toFixed(3)}, ${weather.lon.toFixed(3)}`,
      `Timezone: ${weather.timezone || "not reported"}`,
      `Units: ${weather.units === "f" ? "Fahrenheit (display)" : "Celsius"}`,
      `State: ${weather.state}`,
    ];
    if (weather.fetchedAt) lines.push(`Fetched: ${new Date(weather.fetchedAt).toLocaleString()}`);
    if (weather.fetchedAt) lines.push(`Cache age: ${cacheAge()}`);
    if (weather.error) lines.push(`Error: ${weather.error}`);
    return lines.join("\n");
  }

  function cacheAge() {
    if (!weather.fetchedAt) return "not cached";
    const minutes = Math.max(0, Math.round((Date.now() - weather.fetchedAt) / 60000));
    return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  }

  function renderWeatherProvenance() {
    const text = weatherProvenanceText();
    const card = $("#weatherProvenance");
    if (card) card.textContent = text;
    const dialogCard = $("#weatherDialogProvenance");
    if (dialogCard) dialogCard.textContent = text;
  }

  function weatherCondition(code) {
    const map = {
      0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
      45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
      56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
      66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
      77: "Snow grains", 80: "Light showers", 81: "Showers", 82: "Heavy showers",
      85: "Snow showers", 86: "Heavy snow showers", 95: "Thunderstorm", 96: "Thunderstorm with hail",
      99: "Thunderstorm with hail",
    };
    return map[code] || "Condition unavailable";
  }

  function formatTemp(celsius) {
    if (!Number.isFinite(celsius)) return "—";
    const value = weather.units === "f" ? celsius * 9 / 5 + 32 : celsius;
    return `${Math.round(value)}°`;
  }

  function formatWeatherTime(iso, timezone) {
    if (!iso) return "—";
    try {
      return new Intl.DateTimeFormat(undefined, {
        hour: "2-digit", minute: "2-digit", hour12: false,
        timeZone: timezone || undefined,
      }).format(new Date(iso));
    } catch {
      return "—";
    }
  }

  function renderWeather() {
    const card = $(".weather-card");
    if (!card) return;
    const place = weather.place
      ? [weather.place.name, weather.place.country].filter(Boolean).join(", ")
      : "Set location";
    setText("#weatherPlace", place);
    const placeButton = $("#weatherPlace");
    if (placeButton) placeButton.setAttribute("aria-label", weather.place ? `Change weather location, currently ${place}` : "Set weather location");
    const data = weather.data;
    setText("#weatherTemp", data ? formatTemp(data.temp) : "—");

    let note = "Weather needs a location";
    let meta = "Open-Meteo";
    if (weather.state === "loading") {
      note = "Fetching forecast…";
      meta = "Open-Meteo · fetching";
    } else if (weather.state === "error") {
      note = "Weather unavailable";
      meta = "Open-Meteo · unavailable";
    } else if (data) {
      const condition = weatherCondition(data.code);
      note = `${condition} · feels ${formatTemp(data.feels)}`;
      const highLow = Number.isFinite(data.high) && Number.isFinite(data.low)
        ? `H ${formatTemp(data.high)} · L ${formatTemp(data.low)} · `
        : "";
      const stamp = data.time ? formatWeatherTime(data.time, weather.timezone) : "—";
      meta = weather.state === "cached"
        ? `${highLow}Cached ${cacheAge()} · ${stamp}`
        : `${highLow}Updated ${stamp} · Open-Meteo`;
    }
    setText("#weatherNote", note);
    setText("#weatherMeta", meta);
    card.dataset.state = weather.state;
    const retry = $("#weatherRetry");
    if (retry) retry.hidden = weather.state !== "error";
    renderWeatherProvenance();
  }

  async function fetchWeather() {
    if (!weather.place || !Number.isFinite(weather.lat) || !Number.isFinite(weather.lon)) return;
    const controller = new AbortController();
    weather.abort?.abort();
    weather.abort = controller;
    weather.state = "loading";
    weather.error = null;
    renderWeather();
    syncControls();
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", String(weather.lat));
    url.searchParams.set("longitude", String(weather.lon));
    url.searchParams.set("current", "temperature_2m,apparent_temperature,weather_code,is_day");
    url.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min");
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "1");
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (!payload.current || !Number.isFinite(payload.current.temperature_2m)) throw new Error("No current temperature");
      weather.data = {
        temp: payload.current.temperature_2m,
        feels: payload.current.apparent_temperature,
        code: payload.current.weather_code,
        high: payload.daily?.temperature_2m_max?.[0],
        low: payload.daily?.temperature_2m_min?.[0],
        time: payload.current.time,
      };
      weather.timezone = payload.timezone || weather.timezone;
      weather.fetchedAt = Date.now();
      weather.state = "live";
      weather.error = null;
      persistWeather();
      renderWeather();
      syncControls();
      if (!weatherDialog.hidden) renderWeatherProvenance();
    } catch (error) {
      if (error?.name === "AbortError") return;
      weather.error = error instanceof Error ? error.message : "Forecast request failed";
      weather.state = weather.data && weather.fetchedAt ? "cached" : "error";
      renderWeather();
      syncControls();
    }
  }

  function openWeatherDialog() {
    weatherDialog.hidden = false;
    $("#weatherSearchStatus").textContent = "";
    $("#weatherResults").replaceChildren();
    const input = $("#weatherSearch");
    input.value = "";
    renderWeatherProvenance();
    syncUnitButtons();
    window.setTimeout(() => input.focus(), 30);
  }

  function closeWeatherDialog() {
    weatherDialog.hidden = true;
    weatherSearchAbort?.abort();
  }

  async function searchPlaces(query) {
    const needle = query.trim();
    if (needle.length < 2) {
      $("#weatherSearchStatus").textContent = "Enter at least two characters, then choose a result.";
      $("#weatherResults").replaceChildren();
      return;
    }
    weatherSearchAbort?.abort();
    const controller = new AbortController();
    weatherSearchAbort = controller;
    $("#weatherSearchStatus").textContent = "Searching Open-Meteo…";
    $("#weatherResults").replaceChildren();
    try {
      const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
      url.searchParams.set("name", needle);
      url.searchParams.set("count", "5");
      url.searchParams.set("language", "en");
      url.searchParams.set("format", "json");
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const results = Array.isArray(payload.results) ? payload.results : [];
      weatherResultsCache = results;
      if (!results.length) {
        $("#weatherSearchStatus").textContent = "No places found. Try a more specific name.";
        return;
      }
      $("#weatherSearchStatus").textContent = `${results.length} results. Select one to attach the forecast.`;
      const fragment = document.createDocumentFragment();
      results.forEach((result, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "search-result";
        button.dataset.placeIndex = String(index);
        const name = document.createElement("strong");
        name.textContent = result.name || "Unnamed place";
        const meta = document.createElement("span");
        meta.textContent = [result.admin1, result.country].filter(Boolean).join(" · ");
        button.append(name, meta);
        fragment.append(button);
      });
      $("#weatherResults").replaceChildren(fragment);
    } catch (error) {
      if (error?.name === "AbortError") return;
      $("#weatherSearchStatus").textContent = "Location search failed. Check the network and try again.";
    }
  }

  function selectPlace(index) {
    const result = weatherResultsCache[index];
    if (!result || !Number.isFinite(result.latitude) || !Number.isFinite(result.longitude)) return;
    weather.place = {
      name: result.name || "Selected place",
      admin1: result.admin1 || "",
      country: result.country || "",
    };
    weather.lat = result.latitude;
    weather.lon = result.longitude;
    weather.timezone = result.timezone || null;
    weather.data = null;
    weather.fetchedAt = null;
    weather.state = "loading";
    weather.error = null;
    persistWeather();
    closeWeatherDialog();
    fetchWeather();
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      $("#weatherSearchStatus").textContent = "Geolocation is not available in this browser. Search for a place instead.";
      return;
    }
    $("#weatherSearchStatus").textContent = "Requesting your location…";
    navigator.geolocation.getCurrentPosition(
      (position) => {
        weather.place = { name: "Current location", admin1: "", country: "" };
        weather.lat = position.coords.latitude;
        weather.lon = position.coords.longitude;
        weather.timezone = null;
        weather.data = null;
        weather.fetchedAt = null;
        weather.state = "loading";
        weather.error = null;
        persistWeather();
        closeWeatherDialog();
        fetchWeather();
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? "Location permission denied. Search for a place instead."
          : "Location unavailable. Search for a place instead.";
        $("#weatherSearchStatus").textContent = message;
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  function syncUnitButtons() {
    $$("[data-unit]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.unit === weather.units);
    });
    $$("[data-action=\"weather-unit\"]").forEach((button) => {
      button.textContent = weather.units === "f" ? "Use °C" : "Use °F";
    });
  }

  function setUnits(unit) {
    if (unit !== "c" && unit !== "f") return;
    weather.units = unit;
    persistWeather();
    renderWeather();
    syncControls();
    syncUnitButtons();
    $$("[data-action=\"weather-unit\"]").forEach((button) => {
      button.textContent = unit === "f" ? "Use °C" : "Use °F";
    });
  }

  function renderClock() {
    const now = new Date();
    const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
    const date = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(now);
    const longDate = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(now);
    $$("[data-clock]").forEach((node) => { node.textContent = time; });
    $$("[data-date]").forEach((node) => { node.textContent = date; });
    $$("[data-time]").forEach((node) => { node.textContent = time; });
    setText("#handoffDate", longDate);
    applyContent();
  }

  async function initBattery() {
    if (!navigator.getBattery) {
      const battery = $("#battery");
      if (battery) battery.hidden = true;
      return;
    }
    try {
      const battery = await navigator.getBattery();
      const update = () => {
        const level = Math.round(battery.level * 100);
        const shell = $("#battery");
        if (shell) shell.hidden = false;
        setText("#batteryPct", `${level}%`);
        const fill = $("#batteryFill");
        if (fill) fill.style.width = `${level}%`;
        const host = $("#battery");
        if (host) host.setAttribute("aria-label", `Battery ${level}%${battery.charging ? ", charging" : ""}`);
      };
      update();
      battery.addEventListener("levelchange", update);
      battery.addEventListener("chargingchange", update);
    } catch {
      const battery = $("#battery");
      if (battery) battery.hidden = true;
    }
  }

  function openLibrary(tab = "patterns") {
    library.hidden = false;
    document.body.classList.add("library-open");
    document.body.classList.remove("inspector-open", "layers-open");
    setLibraryTab(tab);
  }

  function closeLibrary() {
    library.hidden = true;
    document.body.classList.remove("library-open");
  }

  function setLibraryTab(tab) {
    libraryTab = tab;
    $$("[data-library-tab]").forEach((button) => button.classList.toggle("is-active", button.dataset.libraryTab === tab));
    renderLibrary();
  }

  function renderLibrary() {
    if (library.hidden || !libraryContent) return;
    const heading = (title, meta) => `<div class="library-section-head"><h3>${title}</h3><span>${meta}</span></div>`;
    let body = "";

    if (libraryTab === "patterns") {
      body = heading("Patterns", `${PATTERNS.length} cards`) + `<div class="asset-grid">${PATTERNS.map((pattern) => `
        <button class="asset-card${state.pattern === pattern.id ? " is-active" : ""}" data-pattern-apply="${pattern.id}">
          <span class="pattern-thumb" data-pattern="${pattern.id}"></span>
          <small><span>${pattern.name}</span><em>${state.pattern === pattern.id ? "On" : ""}</em></small>
        </button>`).join("")}</div>`;
    } else if (libraryTab === "shapes") {
      body = heading("Shapes", `${MOTIFS.length} cards`) + `<div class="asset-grid">${MOTIFS.map((motif) => `
        <button class="asset-card${state.motif === motif.id ? " is-active" : ""}" data-motif-apply="${motif.id}">
          <span class="motif-thumb" data-motif="${motif.id}"></span>
          <small><span>${motif.name}</span><em>${state.motif === motif.id ? "On" : ""}</em></small>
        </button>`).join("")}</div>`;
    } else if (libraryTab === "type") {
      body = heading("Typefaces", `${TYPE_CARDS.length} cards · OFL`) + `<div class="type-grid">${TYPE_CARDS.map((card) => `
        <button class="type-card${state.font === card.id ? " is-active" : ""}" data-font-apply="${card.id}">
          <strong style="font-family:${FONT_FAMILIES[card.id]}">${card.sample}</strong>
          <span>${card.name}</span><em>${card.meta}</em>
        </button>`).join("")}</div>`;
    } else if (libraryTab === "palettes") {
      body = heading("Palettes", `${PALETTES.length} cards`) + `<div class="palette-grid">${PALETTES.map((paletteSet) => {
        const favourite = (state.favourites || []).includes(paletteSet.id);
        return `<div class="palette-cell">
        <button class="palette-card${state.accent.toLowerCase() === paletteSet.accent.toLowerCase() ? " is-active" : ""}" data-palette-apply="${paletteSet.id}">
          <span class="palette-strip">${paletteSet.colors.map((color) => `<i style="--c:${color}"></i>`).join("")}</span>
          <span>${paletteSet.name}</span>
        </button>
        <button type="button" class="palette-fav ms${favourite ? " is-filled" : ""}" data-fill="${favourite ? 1 : 0}" data-favourite="${paletteSet.id}" aria-pressed="${favourite}" aria-label="${favourite ? "Remove" : "Add"} ${paletteSet.name} from favourites" title="${favourite ? "Remove from favourites" : "Add to favourites"}">star</button>
      </div>`;
      }).join("")}</div>`;
    } else {
      body = heading("Add-ons", `${PLUGINS.length} tools`) + `<div class="plugin-list">${PLUGINS.map((plugin) => {
        const checked = plugin.key === "reducedMotion" ? state.reducedMotion : state.overlays[plugin.key];
        return `<label class="plugin-row">
          <svg class="glyph"><use href="#i-${plugin.icon}" /></svg>
          <div><strong>${plugin.name}</strong><small>${plugin.detail}</small></div>
          <input type="checkbox" data-plugin-toggle="${plugin.key}"${checked ? " checked" : ""} />
          <span class="mini-switch" aria-hidden="true"></span>
        </label>`;
      }).join("")}</div>`;
    }
    libraryContent.innerHTML = body;
  }

  function openHandoff() {
    renderHandoff();
    handoff.hidden = false;
    handoff.scrollTop = 0;
    document.body.classList.remove("inspector-open", "layers-open");
  }

  function closeHandoff() {
    handoff.hidden = true;
  }

  function renderHandoff() {
    const surface = surfaceMode();
    const ink = computedToken("--ink");
    const paper = computedToken("--paper");
    const heat = computedToken("--heat");
    setText("#handoffSurface", surface.name);
    setText("#handoffInk", ink.toUpperCase());
    setText("#handoffPaper", paper.toUpperCase());
    setText("#handoffSignalHex", state.accent.toUpperCase());
    setText("#handoffHeat", heat.toUpperCase());
    for (const [id, value] of [["#handoffInkSwatch", ink], ["#handoffPaperSwatch", paper], ["#handoffSignalSwatch", state.accent], ["#handoffHeatSwatch", heat]]) {
      const node = $(id);
      if (node) node.style.setProperty("--c", value);
    }
    setText("#handoffDisplay", DISPLAY_NAMES[state.font] || "Fraunces");
    setText("#handoffInterface", UI_NAMES[state.uiFont] || "Space Grotesk");
    const materialNames = [
      PATTERNS.find((item) => item.id === state.pattern)?.name,
      MOTIFS.find((item) => item.id === state.motif)?.name,
    ].filter((name) => name && name !== "None");
    setText("#handoffMaterials", materialNames.length ? materialNames.join(" + ") : "No overlay");
    setText("#handoffGridCopy", `${state.columns} columns, ${state.gutter} px gutter, 46 px vertical / 56 px horizontal safe guide. Composition presets are structural, not decorative: they change the hierarchy of the artboard.`);
    const grid = $("#handoffGrid");
    if (grid) grid.innerHTML = Array.from({ length: 12 }, () => "<i></i>").join("");
    setText("#handoffProvenance", weatherProvenanceText());
    setText("#handoffCount", `${SCREENS.length} screens · ${SURFACE_MODES.length} surfaces`);
    setText("#handoffVersion", version || "Version unavailable");
    setText("#handoffGenerated", new Date().toLocaleString());
    setText("#handoffMeta", `Lumen / ${surface.name} / ${version || "version unavailable"}`);
    setText("#handoffFoot", `${surface.label} · Home, Lock, Shade`);
  }

  function handoffPayload() {
    return {
      name: `Lumen Studio — ${currentHeadline()}`,
      version: version || null,
      generatedAt: new Date().toISOString(),
      surface: surfaceMode(),
      color: {
        ink: computedToken("--ink"),
        paper: computedToken("--paper"),
        signal: state.accent,
        heat: computedToken("--heat"),
      },
      type: {
        display: DISPLAY_NAMES[state.font] || "Fraunces",
        interface: UI_NAMES[state.uiFont] || "Space Grotesk",
        measurement: "IBM Plex Mono",
        displaySize: state.size,
        tracking: state.tracking,
      },
      materials: { pattern: state.pattern, motif: state.motif },
      grid: { columns: state.columns, gutter: state.gutter, safeGuide: { vertical: 46, horizontal: 56 } },
      motion: MOTION,
      counts: { cards: CARD_COUNT, materials: MATERIAL_COUNT, none: NONE_COUNT, addons: PLUGINS.length },
      surfaces: SURFACE_MODES.map((item) => ({
        id: item.id,
        name: item.name,
        designSize: `${item.designWidth} × ${item.designHeight}`,
        panel: item.panel,
      })),
      screens: SCREENS.map((screen) => ({ id: screen.id, name: screen.name, layers: LAYERS[screen.id].map((layer) => layer.name) })),
      weather: {
        state: weather.state,
        place: weather.place,
        timezone: weather.timezone,
        units: weather.units,
        fetchedAt: weather.fetchedAt ? new Date(weather.fetchedAt).toISOString() : null,
        cacheAge: weather.fetchedAt ? cacheAge() : null,
        source: "Open-Meteo",
      },
      tokens: cssTokens(),
    };
  }

  async function copyTokens() {
    const text = cssTokens();
    try {
      await navigator.clipboard.writeText(text);
      toast("CSS tokens copied");
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
      toast("CSS tokens copied");
    }
  }

  function downloadHandoff() {
    const blob = new Blob([JSON.stringify(handoffPayload(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "lumen-studio-handoff.json";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast("Handoff JSON exported");
  }

  function referenceLabel() {
    return `${surfaceMode().name} · ${surfaceMode().designWidth} × ${surfaceMode().designHeight}`;
  }

  function openApp(id) {
    const app = APPS.find((entry) => entry.id === id);
    if (!app && id !== "search") return;
    appDialog.hidden = false;
    appDialogTitle.textContent = id === "search" ? "Apps" : app.label;
    appDialogBody.replaceChildren();
    if (id === "search") {
      const wrap = document.createElement("div");
      wrap.className = "app-list-modal";
      APPS.forEach((entry) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.appOpen = entry.id;
        button.textContent = entry.label;
        wrap.append(button);
      });
      appDialogBody.append(wrap);
    } else if (id === "weather") {
      const hero = document.createElement("div");
      hero.className = "app-hero";
      const temp = document.createElement("strong");
      temp.textContent = weather.data ? formatTemp(weather.data.temp) : "—";
      const meta = document.createElement("span");
      meta.textContent = weather.place
        ? [weather.place.name, weather.place.country].filter(Boolean).join(", ")
        : "No location selected";
      hero.append(temp, meta);
      const note = document.createElement("p");
      note.className = "modal-lede";
      note.textContent = weather.data
        ? `${weatherCondition(weather.data.code)} · feels ${formatTemp(weather.data.feels)} · H ${formatTemp(weather.data.high)} · L ${formatTemp(weather.data.low)}`
        : "Set a location to read a real Open-Meteo forecast.";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button ghost";
      button.dataset.action = "weather-location";
      button.textContent = "Set weather location";
      const provenance = document.createElement("div");
      provenance.className = "app-meta";
      provenance.textContent = weatherProvenanceText();
      appDialogBody.append(hero, note, button, provenance);
    } else if (id === "clock") {
      const hero = document.createElement("div");
      hero.className = "app-hero";
      const time = document.createElement("strong");
      time.textContent = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
      const date = document.createElement("span");
      date.textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date());
      hero.append(time, date);
      const note = document.createElement("p");
      note.className = "modal-lede";
      note.textContent = "Read from the browser system clock. Android supplies the same clock to the native surface.";
      appDialogBody.append(hero, note);
    } else if (id === "notes") {
      const note = document.createElement("p");
      note.className = "modal-lede";
      note.textContent = "A real local note. It is stored in this browser only and is saved by the same write-and-read-back path as the design.";
      const area = document.createElement("textarea");
      area.className = "app-notes";
      area.value = state.notes;
      area.setAttribute("aria-label", "Local note");
      area.addEventListener("input", () => {
        state.notes = area.value;
        queueSave();
      });
      appDialogBody.append(note, area);
      window.setTimeout(() => area.focus(), 30);
    }
  }

  function closeApp() {
    appDialog.hidden = true;
  }

  function commandList() {
    const layers = LAYERS[state.screen].map((layer) => ({
      id: `layer-${layer.id}`,
      label: `Select ${layer.name}`,
      icon: layer.icon,
      hint: "Layer",
      run: () => selectLayer(layer.id, { openInspector: true }),
    }));
    return [
      ...layers,
      ...SCREENS.map((screen) => ({ id: `screen-${screen.id}`, label: `Go to ${screen.name}`, icon: "phone", hint: String(SCREENS.indexOf(screen) + 1), run: () => switchScreen(screen.id) })),
      ...SURFACE_MODES.map((surface) => ({ id: `surface-${surface.id}`, label: `Show ${surface.name}`, icon: "desktop", hint: surface.panel, run: () => setSurface(surface.id) })),
      { id: "weather", label: "Set weather location", icon: "weather", hint: "Live data", run: openWeatherDialog },
      { id: "library", label: "Open library", icon: "assets", hint: `${MATERIAL_COUNT} materials`, run: () => openLibrary("patterns") },
      { id: "addons", label: "Open add-ons", icon: "plug", hint: `${PLUGINS.length} tools`, run: () => openLibrary("addons") },
      { id: "column-grid", label: "Toggle column grid", icon: "grid", hint: "Grid · G", run: () => toggleOverlay("columns") },
      { id: "baseline-grid", label: "Toggle baseline grid", icon: "rows", hint: "Grid · B", run: () => toggleOverlay("baseline") },
      { id: "safe-margins", label: "Toggle safe margins", icon: "frame", hint: "Grid", run: () => toggleOverlay("safe") },
      { id: "symmetry", label: "Toggle symmetry axis", icon: "columns", hint: "Grid", run: () => toggleOverlay("symmetry") },
      { id: "motion", label: "Open motion", icon: "motion", hint: "M", run: () => setInspectorTab("motion", true) },
      { id: "present", label: "Present surface", icon: "phone", hint: "P", run: openPresent },
      { id: "handoff", label: "Open handoff", icon: "handoff", hint: "H", run: openHandoff },
      { id: "export", label: "Export handoff JSON", icon: "download", hint: "Export", run: downloadHandoff },
      { id: "tokens", label: "Copy CSS tokens", icon: "copy", hint: "CSS", run: copyTokens },
      { id: "undo", label: "Undo", icon: "undo", hint: "⌘Z", run: undo },
      { id: "redo", label: "Redo", icon: "redo", hint: "⇧⌘Z", run: redo },
      { id: "reset", label: "Reset design", icon: "close", hint: "Reset", run: resetDesign },
    ];
  }

  function applyPaletteRoles(paletteSet, modeOverride) {
    const mode = (modeOverride || state.mode) === "light" ? "light" : "dark";
    const roles = paletteSet.roles && paletteSet.roles[mode];
    if (!roles) return 0;
    const map = {
      "--md-sys-color-primary": roles.primary,
      "--md-sys-color-on-primary": roles.onPrimary,
      "--md-sys-color-surface": roles.surface,
      "--md-sys-color-on-surface": roles.onSurface,
      "--md-sys-color-outline": roles.outline,
      "--md-sys-color-surface-container": roles.surfaceVariant,
    };
    let applied = 0;
    for (const [name, value] of Object.entries(map)) {
      if (!value) continue;
      artboard.style.setProperty(name, value);
      applied++;
    }
    return applied;
  }

  window.LumenStudioPublish = publishShared;

  function renderPalette(query = "") {
    const needle = query.trim().toLowerCase();
    const all = commandList();
    paletteItems = needle
      ? all.filter((command) => `${command.label} ${command.hint}`.toLowerCase().includes(needle))
      : all;
    paletteIndex = clamp(paletteIndex, 0, Math.max(0, paletteItems.length - 1));
    if (!paletteItems.length) {
      paletteList.innerHTML = '<div class="palette-empty">No command matches that. Try “grid”, “motion”, or a layer name.</div>';
      return;
    }
    paletteList.innerHTML = paletteItems.map((command, index) => `
      <button class="palette-item${index === paletteIndex ? " is-active" : ""}" data-command-id="${command.id}">
        <svg class="glyph"><use href="#i-${command.icon}" /></svg>
        <span>${command.label}</span>
        <small>${command.hint}</small>
      </button>
    `).join("");
  }

  function openPalette() {
    palette.hidden = false;
    paletteInput.value = "";
    paletteIndex = 0;
    renderPalette("");
    window.setTimeout(() => paletteInput.focus(), 20);
  }

  function closePalette() {
    palette.hidden = true;
  }

  function runCommand(id) {
    const command = commandList().find((item) => item.id === id);
    if (!command) return;
    closePalette();
    command.run();
  }

  function toggleOverlay(name) {
    commit(() => {
      state.overlays[name] = !state.overlays[name];
    });
    toast(`${name[0].toUpperCase() + name.slice(1)} guide ${state.overlays[name] ? "on" : "off"}`);
  }

  function handleAction(action) {
    switch (action) {
      case "undo": undo(); break;
      case "redo": redo(); break;
      case "command": openPalette(); break;
      case "handoff": openHandoff(); break;
      case "close-handoff": closeHandoff(); break;
      case "copy-tokens": copyTokens(); break;
      case "download-handoff": downloadHandoff(); break;
      case "present": openPresent(); break;
      case "zoom-in": setZoom(readZoom() + 0.08); break;
      case "zoom-out": setZoom(readZoom() - 0.08); break;
      case "zoom-fit": fitZoom(); break;
      case "overlay-columns": toggleOverlay("columns"); break;
      case "overlay-safe": toggleOverlay("safe"); break;
      case "grid": toggleOverlay("columns"); setInspectorTab("design"); break;
      case "motion": setInspectorTab("motion", true); break;
      case "layers":
        if (window.matchMedia("(max-width: 1240px)").matches) {
          document.body.classList.remove("inspector-open");
          document.body.classList.toggle("layers-open");
        } else {
          layerTree.querySelector(".layer-item")?.focus();
        }
        break;
      case "inspector": document.body.classList.remove("inspector-open"); break;
      case "play-motion": playMotion(); break;
      case "library": openLibrary("patterns"); break;
      case "addons": openLibrary("addons"); break;
      case "close-library": closeLibrary(); break;
      case "weather-location": openWeatherDialog(); break;
      case "weather-retry": fetchWeather(); break;
      case "weather-unit": setUnits(weather.units === "c" ? "f" : "c"); break;
      case "close-weather": closeWeatherDialog(); break;
      case "use-location": useCurrentLocation(); break;
      case "close-app": closeApp(); break;
      default: break;
    }
  }

  function resetDesign() {
    undoStack = [];
    redoStack = [];
    state = structuredClone(DEFAULT_STATE);
    state.surface = "cover";
    state.screen = "home";
    state.selection = "masthead";
    selectedByScreen = { home: "masthead", lock: "lock-time", shade: "preview-controls" };
    activeTab = "design";
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      storageOk = false;
    }
    render();
    fitZoom();
    queueSave();
    toast("Design reset");
  }

  document.addEventListener("click", (event) => {
    const surfaceModeButton = event.target.closest("[data-surface-mode]");
    if (surfaceModeButton) {
      setSurface(surfaceModeButton.dataset.surfaceMode);
      return;
    }
    const action = event.target.closest("[data-action]");
    if (action) {
      handleAction(action.dataset.action);
      return;
    }
    const libraryTabButton = event.target.closest("[data-library-tab]");
    if (libraryTabButton) {
      setLibraryTab(libraryTabButton.dataset.libraryTab);
      return;
    }
    const patternChoice = event.target.closest("[data-pattern-apply]");
    if (patternChoice) {
      const pattern = PATTERNS.find((item) => item.id === patternChoice.dataset.patternApply);
      commit(() => { state.pattern = patternChoice.dataset.patternApply; });
      toast(`Pattern: ${pattern?.name || "None"}`);
      return;
    }
    const motifChoice = event.target.closest("[data-motif-apply]");
    if (motifChoice) {
      const motif = MOTIFS.find((item) => item.id === motifChoice.dataset.motifApply);
      commit(() => { state.motif = motifChoice.dataset.motifApply; });
      toast(`Shape: ${motif?.name || "None"}`);
      return;
    }
    const fontChoice = event.target.closest("[data-font-apply]");
    if (fontChoice) {
      commit(() => { state.font = fontChoice.dataset.fontApply; });
      toast(`Display face: ${DISPLAY_NAMES[fontChoice.dataset.fontApply] || "Fraunces"}`);
      return;
    }
    const favourite = event.target.closest("[data-favourite]");
    if (favourite) {
      const id = favourite.dataset.favourite;
      commit(() => {
        const set = new Set(state.favourites || []);
        if (set.has(id)) set.delete(id);
        else set.add(id);
        state.favourites = [...set];
      });
      toast((state.favourites || []).includes(id) ? "Added to favourites" : "Removed from favourites");
      return;
    }
    const paletteChoice = event.target.closest("[data-palette-apply]");
    if (paletteChoice) {
      const paletteSet = PALETTES.find((item) => item.id === paletteChoice.dataset.paletteApply);
      if (paletteSet) {
        commit(() => { state.accent = paletteSet.accent; });
        applyPaletteRoles(paletteSet);
        toast(`Palette: ${paletteSet.name}`);
      }
      return;
    }
    /*
     * A palette is a scheme, not a swatch. The generated roles (see
     * scripts/generate-palettes.mjs) replace the accent-derived defaults on the
     * artboard itself, so surface, on-surface and outline move with the accent.
     * Inline custom properties beat tokens.css, which is what we want here.
     */
    const accent = event.target.closest("[data-accent]");
    if (accent) {
      commit(() => { state.accent = accent.dataset.accent; });
      return;
    }
    const mode = event.target.closest("[data-mode]");
    if (mode) {
      commit(() => { state.mode = mode.dataset.mode; });
      // The same palette resolves to a different scheme per mode.
      const active = PALETTES.find((item) => item.accent.toLowerCase() === state.accent.toLowerCase());
      if (active) applyPaletteRoles(active, mode.dataset.mode);
      return;
    }
    const comp = event.target.closest("[data-comp]");
    if (comp) {
      commit(() => { state.comp = comp.dataset.comp; });
      toast(`${comp.dataset.comp[0].toUpperCase() + comp.dataset.comp.slice(1)} composition`);
      return;
    }
    const motion = event.target.closest("[data-motion]");
    if (motion) {
      commit(() => { state.motion = motion.dataset.motion; });
      playMotion();
      return;
    }
    const tab = event.target.closest("[data-inspector-tab]");
    if (tab) {
      setInspectorTab(tab.dataset.inspectorTab);
      return;
    }
    const screenButton = event.target.closest("[data-screen]");
    if (screenButton?.matches("button, [role='button']")) {
      switchScreen(screenButton.dataset.screen);
      return;
    }
    const command = event.target.closest("[data-command-id]");
    if (command) {
      runCommand(command.dataset.commandId);
      return;
    }
    const result = event.target.closest("[data-place-index]");
    if (result) {
      selectPlace(Number(result.dataset.placeIndex));
      return;
    }
    const app = event.target.closest("[data-app]");
    if (app) {
      openApp(app.dataset.app);
      return;
    }
    const appOpen = event.target.closest("[data-app-open]");
    if (appOpen) {
      openApp(appOpen.dataset.appOpen);
      return;
    }
    if (event.target.closest("[data-present-close]")) {
      event.target.closest(".present-overlay")?.remove();
    }
  });

  layerTree.addEventListener("click", (event) => {
    const control = event.target.closest("[data-layer-control]");
    if (control) {
      event.stopPropagation();
      toggleLayer(control.dataset.layerId, control.dataset.layerControl);
      return;
    }
    const row = event.target.closest(".layer-item");
    if (row) selectLayer(row.dataset.layerId, { openInspector: true });
  });

  layerTree.addEventListener("keydown", (event) => {
    const row = event.target.closest(".layer-item");
    if (!row || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    selectLayer(row.dataset.layerId, { openInspector: true });
  });

  paletteList.addEventListener("click", (event) => {
    const item = event.target.closest("[data-command-id]");
    if (item) {
      event.stopPropagation();
      runCommand(item.dataset.commandId);
    }
  });

  artboard.addEventListener("pointerdown", beginDrag);
  artboard.addEventListener("click", (event) => {
    if (event.target.closest("[data-app]")) return;
    const layer = event.target.closest("[data-layer]");
    if (layer) selectLayer(layer.dataset.layer);
  });

  $("#columnsRange").addEventListener("input", (event) => {
    if (!lastRangeBefore) lastRangeBefore = serialize();
    state.columns = Number(event.target.value);
    render();
  });
  $("#gutterRange").addEventListener("input", (event) => {
    if (!lastRangeBefore) lastRangeBefore = serialize();
    state.gutter = Number(event.target.value);
    render();
  });
  $("#sizeRange").addEventListener("input", (event) => {
    if (!lastRangeBefore) lastRangeBefore = serialize();
    state.size = Number(event.target.value);
    render();
  });
  $("#trackingRange").addEventListener("input", (event) => {
    if (!lastRangeBefore) lastRangeBefore = serialize();
    state.tracking = Number(event.target.value);
    render();
  });
  $("#speedRange").addEventListener("input", (event) => {
    if (!lastRangeBefore) lastRangeBefore = serialize();
    state.speed = Number(event.target.value);
    render();
  });
  ["#columnsRange", "#gutterRange", "#sizeRange", "#trackingRange", "#speedRange"].forEach((selector) => {
    $(selector).addEventListener("pointerdown", () => { lastRangeBefore = serialize(); });
    $(selector).addEventListener("change", () => {
      if (lastRangeBefore) {
        pushHistory(lastRangeBefore);
        lastRangeBefore = null;
        queueSave();
      }
    });
  });

  $("#fontSelect").addEventListener("change", (event) => {
    commit(() => { state.font = event.target.value; });
  });
  $("#uiFontSelect").addEventListener("change", (event) => {
    commit(() => { state.uiFont = event.target.value; });
  });
  libraryContent.addEventListener("change", (event) => {
    const input = event.target.closest("[data-plugin-toggle]");
    if (!input) return;
    const key = input.dataset.pluginToggle;
    commit(() => {
      if (key === "reducedMotion") state.reducedMotion = input.checked;
      else state.overlays[key] = input.checked;
    });
    const plugin = PLUGINS.find((item) => item.key === key);
    toast(`${plugin?.name || "Add-on"} ${input.checked ? "on" : "off"}`);
  });
  $("#uppercaseToggle").addEventListener("change", (event) => {
    commit(() => { state.uppercase = event.target.checked; });
  });
  $("#reducedMotion").addEventListener("change", (event) => {
    commit(() => { state.reducedMotion = event.target.checked; });
  });
  $("#shadeReducedMotion").addEventListener("change", (event) => {
    commit(() => { state.reducedMotion = event.target.checked; });
  });
  $$("[data-overlay-toggle]").forEach((input) => {
    input.addEventListener("change", () => {
      commit(() => { state.overlays[input.dataset.overlayToggle] = input.checked; });
    });
  });
  $("#posX").addEventListener("change", (event) => {
    const value = Number(event.target.value) || 0;
    commit(() => {
      state.offsets[state.selection] = { ...getOffset(state.selection), x: value };
    });
  });
  $("#posY").addEventListener("change", (event) => {
    const value = Number(event.target.value) || 0;
    commit(() => {
      state.offsets[state.selection] = { ...getOffset(state.selection), y: value };
    });
  });
  $("#opacityRange").addEventListener("input", (event) => {
    if (!lastRangeBefore) lastRangeBefore = serialize();
    state.opacity[state.selection] = Number(event.target.value);
    render();
  });
  $("#opacityRange").addEventListener("change", () => {
    if (lastRangeBefore) {
      pushHistory(lastRangeBefore);
      lastRangeBefore = null;
      queueSave();
    }
  });

    $("#weatherSearchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    searchPlaces($("#weatherSearch").value);
  });
  $$("[data-unit]").forEach((button) => {
    button.addEventListener("click", () => setUnits(button.dataset.unit));
  });

  paletteInput.addEventListener("input", () => {
    paletteIndex = 0;
    renderPalette(paletteInput.value);
  });
  paletteInput.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      paletteIndex = Math.min(paletteIndex + 1, paletteItems.length - 1);
      renderPalette(paletteInput.value);
      $(".palette-item.is-active")?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      paletteIndex = Math.max(paletteIndex - 1, 0);
      renderPalette(paletteInput.value);
      $(".palette-item.is-active")?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (paletteItems[paletteIndex]) runCommand(paletteItems[paletteIndex].id);
    }
  });

  document.addEventListener("keydown", (event) => {
    const meta = event.metaKey || event.ctrlKey;
    if (meta && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (palette.hidden) openPalette();
      else closePalette();
      return;
    }
    if (event.key === "Escape") {
      if (!palette.hidden) { closePalette(); return; }
      if (!library.hidden) { closeLibrary(); return; }
      if (!handoff.hidden) { closeHandoff(); return; }
      if (!weatherDialog.hidden) { closeWeatherDialog(); return; }
      if (!appDialog.hidden) { closeApp(); return; }
      const present = $(".present-overlay");
      if (present) { present.remove(); return; }
      document.body.classList.remove("layers-open", "inspector-open");
      return;
    }
    if (!palette.hidden) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.matches("input, textarea, select") || target.isContentEditable)) return;
    if (meta && !handoff.hidden) return;

    if (meta && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (meta) return;

    const key = event.key.toLowerCase();
    if (key === "g") { toggleOverlay("columns"); setInspectorTab("design"); }
    else if (key === "m") setInspectorTab("motion", true);
    else if (key === "l" && window.matchMedia("(max-width: 1240px)").matches) document.body.classList.toggle("layers-open");
    else if (key === "p") openPresent();
    else if (key === "1") switchScreen("home");
    else if (key === "2") switchScreen("lock");
    else if (key === "3") switchScreen("shade");
    else if (key === "+" || key === "=") setZoom(readZoom() + 0.08);
    else if (key === "-" || key === "_") setZoom(readZoom() - 0.08);
    else if (key === "0") fitZoom();
  });

  document.addEventListener("pointerdown", (event) => {
    if (!palette.hidden && event.target === palette) closePalette();
  });

  window.addEventListener("resize", () => {
    if (autoFit) fitZoom();
    if (isCompactLayout() && document.body.classList.contains("inspector-open")) compactInspector();
    window.setTimeout(syncSelection, 80);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") renderClock();
  });

  async function loadVersion() {
    try {
      const response = await fetch("./version.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      version = payload.versionName || null;
    } catch {
      version = null;
    }
    setText("#navVersion", version || "—");
    setText("#handoffVersion", version || "Version unavailable");
    setText("#handoffMeta", `Lumen / ${surfaceMode().name} / ${version || "version unavailable"}`);
  }

  enhanceInspectorSections();
  checkStorage();
  renderClock();
  render();
  loadVersion();
  initBattery();
  if (weather.place && weather.lat != null) {
    if (weather.data) renderWeather();
    fetchWeather();
  }
  window.setInterval(renderClock, 15000);
  requestAnimationFrame(() => {
    fitZoom();
    window.setTimeout(syncSelection, 160);
  });
})();
