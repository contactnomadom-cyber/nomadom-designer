// Animation d'assemblage du dôme (assembly-anim.js) : instants, ordre bas → haut, fondu, reproductibilité
// Usage : node tests/node/assembly-anim.test.js <dossier des modules>
'use strict';
const path = require('path');
const SRC = path.resolve(process.argv[2] || 'src');
const A = require(path.join(SRC, 'assembly-anim.js'));
const fails = []; let n = 0;
const check = (ok, msg) => { n++; if (!ok) fails.push(msg); };
const near = (a, b, eps) => Math.abs(a - b) <= (eps || 1e-6);
const H = 5; // hauteur du dôme de test (m)

// 1. courbe de ralentissement 1 - (1 - t)^3
check(A.ease(0) === 0 && A.ease(1) === 1, 'courbe : 0 en début, 1 en fin');
check(near(A.ease(0.5), 0.875), 'courbe : ease(0,5) = 0,875 (' + A.ease(0.5) + ')');
check(A.ease(-1) === 0 && A.ease(2) === 1, 'courbe : bornée entre 0 et 1');
check(A.ease(0.25) > 0.25, 'courbe : plus rapide au début (ralentissement)');

// 2. arêtes : départ = 80 + 760 × (h / hDome) + hasard ≤ 90 ms ; durée 520 ms
check(near(A.barTiming(0, H, 0).start, 80), 'arête au pied, sans hasard : départ 80 ms');
check(near(A.barTiming(H, H, 0).start, 840), 'arête au sommet, sans hasard : départ 840 ms');
check(near(A.barTiming(H, H, 1).start, 930), 'arête au sommet, hasard max : départ 930 ms (80 + 760 + 90)');
check(near(A.barTiming(0, H, 0.5).start, 125), 'arête au pied, hasard 0,5 : départ 125 ms');
check(A.barTiming(2, H, 0).dur === 520 && near(A.barTiming(2, H, 0).end, A.barTiming(2, H, 0).start + 520), 'arête : durée 520 ms');
check(A.barTiming(1, H, 0).start < A.barTiming(3, H, 0).start, 'arêtes : plus haute = part plus tard');
check(A.barTiming(H * 2, H, 0).start === A.barTiming(H, H, 0).start, 'arête au-dessus du dôme : bornée au sommet');

// 3. panneaux : départ = 620 + 950 × (hc / hDome) + hasard ≤ 140 ms ; durée 640 ms
check(near(A.panelTiming(0, H, 0).start, 620), 'panneau au pied, sans hasard : départ 620 ms');
check(near(A.panelTiming(H, H, 0).start, 1570), 'panneau au sommet, sans hasard : départ 1570 ms');
check(near(A.panelTiming(H, H, 1).start, 1710), 'panneau au sommet, hasard max : départ 1710 ms (620 + 950 + 140)');
check(A.panelTiming(1, H, 0).dur === 640, 'panneau : durée 640 ms');

// 4. avancement : 0 avant le départ, 1 à la fin, croissant entre les deux
const t0 = A.barTiming(0, H, 0);
check(A.progress(0, t0) === 0 && A.progress(t0.start, t0) === 0, 'avancement : 0 jusqu\'au départ');
check(A.progress(t0.end, t0) === 1 && A.progress(t0.end + 500, t0) === 1, 'avancement : 1 à la fin');
check(A.progress(t0.start + 100, t0) < A.progress(t0.start + 300, t0), 'avancement : croissant pendant la course');

// 5. base et portique : fondu à partir de 420 ms
check(A.baseFade(0) === 0 && A.baseFade(420) === 0, 'base : invisible jusqu\'à 420 ms');
check(A.baseFade(840) === 1 && A.baseFade(2000) === 1, 'base : visible à la fin du fondu (840 ms)');

// 6. durée totale et ordre général (bas → haut)
const bars = [0, 1, 2, 3, 4].map(i => A.barTiming(i, 4, 0));
check(bars.every((b, i) => i === 0 || b.start > bars[i - 1].start), 'ordre des arêtes : strictement du bas vers le haut');
const all = bars.concat([0, 2, 4].map(h => A.panelTiming(h, 4, 0)));
const total = A.totalDuration(all);
check(total > 1400 && total < 2400, 'durée totale : ' + total + ' ms (voir la remarque sur « environ 1,5 s » dans le compte rendu)');
check(A.totalDuration([]) === 0, 'durée totale : 0 sans élément');

// 7. reproductible : même graine, mêmes nombres
const r1 = A.seeded(42), r2 = A.seeded(42), r3 = A.seeded(43);
const s1 = [r1(), r1(), r1()], s2 = [r2(), r2(), r2()];
check(JSON.stringify(s1) === JSON.stringify(s2), 'hasard : même graine, même suite');
check(s1.every(v => v >= 0 && v < 1) && r3() !== s1[0], 'hasard : entre 0 et 1, graine différente = suite différente');

if (fails.length) { console.log('ÉCHEC ' + fails.length + '/' + n); fails.slice(0, 25).forEach(x => console.log('  ' + x)); process.exit(1); }
console.log('OK ' + n + '/' + n);
