// Supermanager con el retraso de la tele: los puntos, el marcador y el final de cada partido en directo
// llegan con el retraso puesto (el mismo de la Liga Endesa en «Partido»).
const { JSDOM } = require('jsdom');
const { check, done } = require('./check');
const fs = require('fs');
require('../engine.js');
const A = globalThis.ACB;
const { acbRaw, fx } = require('./acbraw');
const html = fs.readFileSync(__dirname + '/../site/index.html', 'utf8');
const pidOf = name => Object.keys(fx.names).find(k => fx.names[k].startsWith(name));
const H = pidOf('Darrun Hilliard'), M = pidOf('Margiris Normantas'), N = pidOf('Nick Ongenda');
const HOME = 4475;
// Puntos SM calculados aparte con el motor: valoración, +20 % si su equipo gana (o va ganando) y la valoración es > 0
function smExp(limit, pid) {
  const g = A.parseGame(acbRaw(limit), { id: 1 }), p = A.playerAdvanced(g).find(x => String(x.pid) === String(pid));
  if (!p || !p.min) return 0;
  const lead = g.final[0] === g.final[1] ? null : (g.final[0] > g.final[1] ? 0 : 1);
  return p.pir > 0 && lead === p.side ? Math.round(p.pir * 12) / 10 : p.pir;
}
const fmt = v => (Math.round(v * 10) / 10).toLocaleString('es-ES', { maximumFractionDigits: 1 });
const T = (id, ab) => ({ id, abbreviatedName: ab, shortName: ab, fullName: ab });
let live = { status: 'STARTED', limit: 300 };
const rounds = [{ id: 101, roundNumber: 1 }, { id: 102, roundNumber: 2 }, { id: 103, roundNumber: 3 }];
const mk = (id, status, l, when) => { const last = l.plays[l.plays.length - 1]; return { id, homeTeam: T(HOME, fx.h), awayTeam: T(4471, fx.a), homeScore: last.scoreHome, awayScore: last.scoreAway, startDateTime: when, matchStatus: status }; };
const resp = o => Promise.resolve({ ok: true, status: 200, json: async () => o });
const dom = new JSDOM(html, { url: 'https://erikbadibb.github.io/laboratorio-acb/', runScripts: 'dangerously', pretendToBeVisual: true,
  beforeParse(w) {
    w.fetch = u => { u = String(u);
      if (u.includes('competition-data')) return resp({ currentCompetitionId: 1, currentEditionId: 1, currentRoundId: 103, competitions: [{ id: 1, editions: [{ id: 1, rounds }] }] });
      if (u.includes('matchlist')) { const r = +u.match(/roundId=(\d+)/)[1];
        if (r === 103) return resp({ matches: [mk(105376, live.status, acbRaw(live.status === 'FINALIZED' ? 0 : live.limit), '2026-11-14T18:00:00')] });
        return resp({ matches: [mk(105300 + r, 'FINALIZED', acbRaw(0), '2026-10-0' + r + 'T18:00:00')] }); }
      if (u.includes('play-by-play')) { const id = +u.match(/matchId=(\d+)/)[1]; return resp(id === 105376 && live.status !== 'FINALIZED' ? acbRaw(live.limit) : acbRaw(0)); }
      if (u.includes('match-header')) return resp({ matchStatus: live.status, currentQuarter: 3, timeLeft: '4:21' });
      return Promise.reject(new TypeError('Failed to fetch')); };
    Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 800; } });
    w.localStorage.setItem('lab-acb:sm-layout', '"tarjetas"'); // aquí se prueban las tarjetas; la vista Pista, en sm-link.js
  } });
const w = dom.window, d = w.document, errs = []; w.addEventListener('error', e => errs.push(e.message)); w.console.error = (...a) => errs.push(a.join(' '));
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 6000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await wait(50); return f(); };
const card = pid => d.querySelector(`#view .sm-card[data-pid="${pid}"]`);
const cardPts = pid => { const c = card(pid); return c ? c.querySelector('.sm-pts').firstChild.textContent.trim() : null; };
const total = () => d.querySelector('#view .sm-total b').textContent.trim();
const acum = () => d.querySelectorAll('#view .sm-total b')[1].textContent.trim();
const cfg = () => JSON.parse(w.localStorage.getItem('lab-acb:sm'));
const addBySearch = async txt => { const q = d.querySelector('#in-smq'); q.value = txt; q.dispatchEvent(new w.Event('input', { bubbles: true })); d.querySelector('#sm-plist [data-smadd]').click(); await wait(40); };
(async () => {
  await wait(500);
  // 1) Abrir el área: lista de jugadores de las últimas jornadas
  d.querySelector('[data-smopen]').click();
  await until(() => Object.keys(JSON.parse(w.localStorage.getItem('lab-acb:sm-pool') || '{}')).length >= 20 && !/Cargando/.test(d.querySelector('#st-sm') ? d.querySelector('#st-sm').textContent : 'Cargando'));
  const pool = JSON.parse(w.localStorage.getItem('lab-acb:sm-pool'));
  console.log('jugadores:', Object.keys(pool).length, '| partidos guardados:', Object.keys(JSON.parse(w.localStorage.getItem('lab-acb:sm-games') || '{}')).length);
  check(pool[H] && pool[N], 'SM: la lista de jugadores no recoge los dos equipos');
  check(/Elegir jugadores/.test(d.querySelector('#view').textContent), 'SM: con el equipo vacío debe invitar a elegir jugadores');
  // 2) Plantilla: buscar y añadir
  d.querySelector('#view [data-smview="plantilla"]').click(); await wait(40);
  for (const n of ['hilliard', 'normantas', 'ongenda']) await addBySearch(n);
  console.log('plantilla J3:', d.querySelector('#view h3').textContent.trim());
  check(/3\/10/.test(d.querySelector('#view h3').textContent) && cfg().teams[0].hist.some(h => h.from === 3 && h.players.length === 3), 'SM: la plantilla no guarda los 3 jugadores en la jornada 3');
  d.querySelector('[data-smview="jornada"]').click();
  await until(() => card(H) && cardPts(H) === fmt(smExp(300, H)));
  console.log('en directo (300 jugadas):', cardPts(H));
  // Retraso de 4 s desde la franja del SM
  d.querySelector('[data-smdly]').click(); await wait(40);
  const inp = d.querySelector('#in-dly'); check(inp, 'SM retraso: no se abre el panel');
  inp.value = '4'; inp.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(40);
  check(w.localStorage.getItem('lab-acb:delay-acb') === '4' && /Retraso 4 s/.test(d.querySelector('[data-smdly]').textContent), 'SM retraso: no se guarda');
  live.limit = 520; await wait(3500);
  console.log('a los 3,5 s de llegar 520 jugadas:', cardPts(H), '(con retraso debe seguir', fmt(smExp(300, H)) + ')');
  check(cardPts(H) === fmt(smExp(300, H)), 'SM retraso: las jugadas nuevas no deben contar antes de tiempo');
  await until(() => cardPts(H) === fmt(smExp(520, H)), 9000);
  console.log('después:', cardPts(H), '| esperado', fmt(smExp(520, H)));
  check(cardPts(H) === fmt(smExp(520, H)), 'SM retraso: pasado el retraso deben contar las jugadas nuevas');
  // Final con retraso: sigue «en juego» hasta que toca
  live.status = 'FINALIZED'; await wait(3500);
  const st1 = card(H).textContent;
  console.log('final recibido hace 3,5 s:', cardPts(H), '|', st1.match(/(Final|●)[^·]*/)?.[0]);
  check(!/Final/.test(st1) && cardPts(H) === fmt(smExp(520, H)), 'SM retraso: el final no debe verse antes de tiempo');
  await until(() => /Final/.test(card(H).textContent), 9000);
  console.log('final:', cardPts(H), '| esperado', fmt(smExp(0, H)));
  check(/Final/.test(card(H).textContent) && cardPts(H) === fmt(smExp(0, H)), 'SM retraso: no llega el final');
  check(!errs.length, 'SM retraso: errores de JavaScript ' + errs.join(' '));
  done('Supermanager con retraso de la tele');
})();
