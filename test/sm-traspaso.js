// Supermanager: un jugador traspasado debe salir con su equipo de ahora (el de la última jornada que jugó),
// aunque después se miren jornadas antiguas en las que jugaba con el anterior, y aunque la lista guardada esté mal
const { JSDOM } = require('jsdom');
const { check, done } = require('./check');
const fs = require('fs');
const { acbRaw, fx } = require('./acbraw');
const html = fs.readFileSync(__dirname + '/../site/index.html', 'utf8');
const T = (id, ab, n) => ({ id, abbreviatedName: ab, shortName: n || ab, fullName: n || ab });
const rounds = [1, 2, 3, 4, 5, 6].map(n => ({ id: 200 + n, roundNumber: n }));
// En la J1 el visitante es «Joventut» (JOV, 4480); de la J2 en adelante los mismos jugadores juegan en el Manresa (4471)
const raw = n => { const r = acbRaw(0); if (n === 1) r.awayTeam = { id: 4480, fullName: 'Joventut Badalona', shortName: 'Joventut', abbreviatedName: 'JOV' }; return r; };
const resp = o => Promise.resolve({ ok: true, status: 200, json: async () => o });
const make = seed => new JSDOM(html, { url: 'https://erikbadibb.github.io/laboratorio-acb/', runScripts: 'dangerously', pretendToBeVisual: true,
  beforeParse(w) {
    w.localStorage.setItem('lab-acb:area', JSON.stringify('sm'));
    Object.entries(seed || {}).forEach(([k, v]) => w.localStorage.setItem(k, v));
    w.fetch = u => { u = String(u);
      if (u.includes('competition-data')) return resp({ currentCompetitionId: 1, currentEditionId: 1, currentRoundId: 206, competitions: [{ id: 1, editions: [{ id: 1, rounds }] }] });
      if (u.includes('matchlist')) { const n = +u.match(/roundId=(\d+)/)[1] - 200; return resp({ matches: [{ id: 300 + n, homeTeam: T(4475, fx.h), awayTeam: n === 1 ? T(4480, 'JOV', 'Joventut') : T(4471, fx.a), homeScore: 107, awayScore: 92, startDateTime: '2026-10-0' + n + 'T18:00:00', matchStatus: 'FINALIZED' }] }); }
      if (u.includes('play-by-play')) return resp(raw(+u.match(/matchId=(\d+)/)[1] - 300));
      if (u.includes('match-header')) return resp({ matchStatus: 'FINALIZED', currentQuarter: 4, timeLeft: '0:00' });
      return Promise.reject(new TypeError('Failed to fetch')); };
    Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 800; } });
  } });
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 6000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await wait(50); return f(); };
(async () => {
  let dom = make(), w = dom.window, d = w.document; const errs = [];
  const watch = () => { w.addEventListener('error', e => errs.push(e.message)); w.console.error = (...a) => errs.push(a.join(' ')); }; watch();
  const pool = () => JSON.parse(w.localStorage.getItem('lab-acb:sm-pool') || '{}');
  await until(() => Object.keys(pool()).length >= 20 && d.querySelector('#view .sm-head, #view .empty'));
  const away = Object.keys(pool()).filter(pid => pool()[pid].t === 4471), pid = away[0];
  check(away.length >= 5, 'prueba mal montada: faltan jugadores del visitante en la lista');
  // a) Mirar la J1 (jugaba en la Joventut) no le devuelve el equipo de antes
  d.querySelector('[data-smview="plantilla"]').click(); await wait(30);
  for (let i = 0; i < 5; i++) { d.querySelector('#view [data-smround="-1"]').click(); await wait(30); }
  await until(() => /jornada 1/.test(d.querySelector('#view h3').textContent) && JSON.parse(w.localStorage.getItem('lab-acb:sm-games') || '{}')[301]);
  await wait(100);
  console.log('tras ver la J1:', pool()[pid].n, '→', pool()[pid].a, '(jornada', pool()[pid].r + ')');
  check(away.every(p => pool()[p].t === 4471 && pool()[p].a === fx.a), 'SM: al mirar una jornada antigua, el traspasado debe seguir con su equipo de ahora');
  const q = d.querySelector('#in-smq'); q.value = pool()[pid].n.split(' ').pop(); q.dispatchEvent(new w.Event('input', { bubbles: true }));
  const hit = [...d.querySelectorAll('#sm-plist .sm-pl')].map(b => b.textContent).find(t => t.includes(pool()[pid].n)) || '';
  check(hit.includes(fx.a) && !hit.includes('JOV'), 'SM: en el buscador debe salir con su equipo de ahora: ' + hit);
  // b) Lista guardada con el equipo antiguo (versiones anteriores, sin jornada): se repara sola al abrir el SM
  const seed = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); seed[k] = w.localStorage.getItem(k); }
  const bad = JSON.parse(seed['lab-acb:sm-pool']); Object.values(bad).forEach(o => delete o.r); away.forEach(p => Object.assign(bad[p], { t: 4480, a: 'JOV', tn: 'Joventut' }));
  seed['lab-acb:sm-pool'] = JSON.stringify(bad); dom.window.close();
  dom = make(seed); w = dom.window; d = w.document; watch();
  await until(() => pool()[pid] && pool()[pid].t === 4471);
  console.log('lista guardada mal, al abrir:', pool()[pid].n, '→', pool()[pid].a);
  check(away.every(p => pool()[p].t === 4471 && pool()[p].a === fx.a), 'SM: la lista guardada con el equipo antiguo debe repararse con los partidos guardados');
  check(!errs.length, 'SM: errores de JavaScript ' + errs.join(' | '));
  done('Supermanager: jugadores traspasados');
  process.exit(0);
})();
