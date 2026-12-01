/* Paint and stability observer.
 *
 * Loaded as the first script in <head> on purpose: a PerformanceObserver that
 * attaches after `load` finds the largest-contentful-paint entry already
 * dispatched and buffered out, which is why the earlier audit could not report
 * an LCP at all. Buffered entries are delivered to an observer as soon as it
 * starts, so from here the first paint is always captured.
 *
 * Nothing is sent anywhere. The numbers stay on `window.__lumenPerf` for the
 * budget check to read; the mockup makes no network request it did not need
 * before.
 */
(() => {
  const perf = { lcp: null, lcpElement: null, cls: 0, fcp: null, inp: null, shifts: 0 };
  window.__lumenPerf = perf;

  const observe = (type, handler) => {
    try {
      new PerformanceObserver((list) => handler(list.getEntries())).observe({ type, buffered: true });
    } catch {
      /* Older browsers lack the entry type; the field stays null. */
    }
  };

  observe("paint", (entries) => {
    for (const entry of entries) {
      if (entry.name === "first-contentful-paint") perf.fcp = Math.round(entry.startTime);
    }
  });

  observe("largest-contentful-paint", (entries) => {
    const last = entries[entries.length - 1];
    if (!last) return;
    perf.lcp = Math.round(last.startTime);
    perf.lcpElement = last.element ? last.element.tagName.toLowerCase() : null;
  });

  observe("layout-shift", (entries) => {
    for (const entry of entries) {
      if (entry.hadRecentInput) continue;
      perf.cls += entry.value;
      perf.shifts++;
    }
    perf.cls = Math.round(perf.cls * 10000) / 10000;
  });

  // INP (Event Timing). The worst interaction seen is what the budget is about.
  observe("event", (entries) => {
    for (const entry of entries) {
      if (entry.interactionId && entry.duration > (perf.inp || 0)) {
        perf.inp = Math.round(entry.duration);
      }
    }
  });
})();
