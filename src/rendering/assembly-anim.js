
// ---------------------------------------------------------
// assembly-anim.js — calendrier de l'animation d'assemblage du dôme (logique pure, sans DOM).
// Les arêtes (liteaux) grandissent d'abord, du bas vers le haut ; puis les panneaux ; la base et le
// portique apparaissent en fondu. Ce module ne fait que calculer les instants : le rendu 3D l'utilise.
// Testé sous Node (tests/node/assembly-anim.test.js). Formules : cahier des charges NOMAD-2026-009 (animation).
// ---------------------------------------------------------
(function (global) {
  'use strict';
  const BAR = { delay: 80, span: 760, jitter: 90, dur: 520 };        // ms
  const PANEL = { delay: 620, span: 950, jitter: 140, dur: 640 };    // ms
  const BASE_FADE = { at: 420, dur: 420 };                            // ms
  const clamp01 = v => Math.min(1, Math.max(0, v));
  // ralentissement en fin de course : 1 - (1 - t)^3
  const ease = t => { const c = clamp01(t); return 1 - Math.pow(1 - c, 3); };
  // position relative dans le dôme : hauteur / hauteur du dôme, bornée à 0..1
  const rel = (h, hDome) => (hDome > 0 ? clamp01(h / hDome) : 0);

  // instant de départ et durée d'une arête de hauteur h ; jit = hasard entre 0 et 1 (ajoute au plus 90 ms)
  function barTiming(h, hDome, jit) {
    const start = BAR.delay + BAR.span * rel(h, hDome) + BAR.jitter * clamp01(jit || 0);
    return { start, dur: BAR.dur, end: start + BAR.dur };
  }
  // instant de départ et durée d'un panneau dont le centre est à hauteur hc ; jit ajoute au plus 140 ms
  function panelTiming(hc, hDome, jit) {
    const start = PANEL.delay + PANEL.span * rel(hc, hDome) + PANEL.jitter * clamp01(jit || 0);
    return { start, dur: PANEL.dur, end: start + PANEL.dur };
  }
  // avancement 0..1 d'un élément à l'instant elapsed (ms) : 0 avant son départ, 1 à la fin
  function progress(elapsed, timing) {
    if (!(elapsed > timing.start)) return 0;
    return ease((elapsed - timing.start) / timing.dur);
  }
  // opacité 0..1 de la base et du portique
  function baseFade(elapsed) { return ease((elapsed - BASE_FADE.at) / BASE_FADE.dur); }
  // fin de l'animation : instant du dernier élément qui se termine
  function totalDuration(timings) { return timings.reduce((m, t) => Math.max(m, t.end), 0); }
  // hasard reproductible (mulberry32) : même graine, même animation
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const AssemblyAnim = { BAR, PANEL, BASE_FADE, ease, barTiming, panelTiming, progress, baseFade, totalDuration, seeded };
  if (typeof module !== 'undefined' && module.exports) module.exports = AssemblyAnim;
  else global.AssemblyAnim = AssemblyAnim;
})(typeof window !== 'undefined' ? window : globalThis);
