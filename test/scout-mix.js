// Scouting con la Liga Endesa y la BCL juntas: el equipo de la BCL se encuentra por nombre, cada jugador suma sus partidos
// de las dos (emparejado por nombre) y «Últimos N» son los N más recientes entre las dos competiciones
const { JSDOM } = require('jsdom');
const { check, done } = require('./check');
const fs = require('fs');
const { acbRaw, fx } = require('./acbraw');
const bx = require('./bcl136295.json');
const html = fs.readFileSync(__dirname + '/../site/index.html', 'utf8');
const T = (id, ab, n) => ({ id, abbreviatedName: ab, shortName: n, fullName: n });
const rounds = [1, 2, 3, 4, 5, 6].map(n => ({ id: 200 + n, roundNumber: n }));
const SBB = bx.game.B.teamId;
// Jugador de las dos competiciones que jugó en la BCL (el que más anotó) y sus puntos allí
const acbNames = new Set(Object.values(fx.names).map(n => n.split('|')[0]));
const both = bx.box.filter(b => b[3] > 0).map(b => ({ name: bx.players.find(p => p[0] === b[0])[3], pts: b[4] })).filter(x => acbNames.has(x.name)).sort((a, b) => b.pts - a.pts)[0];
const SUR = both.name.split(' ').pop();
const bcl = [3, 8].map((day, k) => ({ gameId: 136295 + k, teamA: bx.game.A, teamB: bx.game.B, teamAScore: bx.game.sa, teamBScore: bx.game.sb, liveGameStatus: 999, isLive: false, gameDateTimeUTC: '2026-10-0' + day + 'T16:00:00', round: { roundName: 'Regular Season' } }));
const resp = o => Promise.resolve({ ok: true, status: 200, json: async () => o });
const dom = new JSDOM(html, { url: 'https://erikbadibb.github.io/laboratorio-acb/', runScripts: 'dangerously', pretendToBeVisual: true,
  beforeParse(w) {
    w.fetch = u => { u = String(u);
      if (u.includes('competition-data')) return resp({ currentCompetitionId: 1, currentEditionId: 1, currentRoundId: 206, competitions: [{ id: 1, editions: [{ id: 1, rounds }] }] });
      if (u.includes('matchlist')) { const n = +u.match(/roundId=(\d+)/)[1] - 200; return resp({ matches: [{ id: 300 + n, homeTeam: T(4475, fx.h, 'Surne Bilbao Basket'), awayTeam: T(4471, fx.a, 'Kids&Us Manresa'), homeScore: 107, awayScore: 92, startDateTime: '2026-10-0' + n + 'T18:00:00', matchStatus: 'FINALIZED' }] }); }
      if (u.includes('play-by-play')) return resp(acbRaw(0));
      if (u.includes('match-header')) return resp({ matchStatus: 'FINALIZED', currentQuarter: 4, timeLeft: '0:00' });
      if (u.includes('/api/bcl?id=')) return resp(Object.assign({}, bx, { finished: true }));
      if (u.includes('getgdapgamesbycompetitionid')) return resp(bcl);
      if (u.includes('getgdap')) return resp([]);
      return Promise.reject(new TypeError('Failed to fetch')); };
    Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 800; } });
  } });
const w = dom.window, d = w.document, errs = []; w.addEventListener('error', e => errs.push(e.message)); w.console.error = (...a) => errs.push(a.join(' '));
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await wait(50); return f(); };
const change = (el, v) => { el.value = String(v); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
const st = () => d.querySelector('#st-scout').textContent;
const load = async () => { d.querySelector('#b-scout').click(); await wait(30); await until(() => /analizado/.test(st()) && !d.querySelector('#b-scout').disabled); await wait(30); };
// Fila de un jugador en Jugadores › Básica › Totales: {PJ, Min, Pts}
const prow = name => { const tb = [...d.querySelectorAll('#view table')].pop(), hd = [...tb.querySelectorAll('thead th')].map(x => x.textContent.replace(/[↑↓]/g, '').trim());
  const rs = [...tb.querySelectorAll('tbody tr')].filter(tr => tr.children[0].textContent.includes(name));
  return { n: rs.length, v: k => rs[0] && rs[0].children[hd.indexOf(k)].textContent.trim() }; };
(async () => {
  await wait(700);
  d.querySelector('#m-scout').click(); await wait(50);
  await until(() => !d.querySelector('#f-mix').hidden && d.querySelectorAll('#sel-mix option').length > 1);
  const mix = d.querySelector('#sel-mix');
  console.log('campo:', d.querySelector('#l-mix').textContent, '|', [...mix.options].map(o => o.text).join(' / '), '| elegido:', mix.selectedOptions[0].text);
  check(d.querySelector('#l-mix').textContent === 'Sumar la Basketball Champions League' && mix.value === '', 'Scouting: debe ofrecer sumar la BCL, sin sumarla por defecto');
  change(d.querySelector('#sel-team'), 4475);
  // 1) Solo la Liga Endesa
  await load();
  d.querySelector('[data-stab="jugadores"]').click(); await wait(20); d.querySelector('[data-pergame="0"]').click(); await wait(20);
  const h0 = prow(SUR), ptsA = +h0.v('Pts');
  console.log('solo ACB:', st(), '|', both.name, 'PJ', h0.v('PJ'), 'Pts', ptsA);
  // 2) Sumando la BCL (el equipo se elige solo por el nombre: Surne Bilbao)
  change(mix, SBB); change(d.querySelector('#sel-team'), 4475);
  console.log('al elegir de nuevo el equipo, sumar:', mix.selectedOptions[0].text);
  check(mix.value === String(SBB), 'Scouting: al activar la suma, el equipo de la BCL debe quedar elegido');
  await load();
  const pB = both.pts;
  const h = prow(SUR), hu = prow('Hustak'), an = prow('Ansorreg');
  console.log('ACB + BCL:', st(), '|', both.name, 'filas', h.n, 'PJ', h.v('PJ'), 'Pts', h.v('Pts'), '(esperado', ptsA + 2 * pB + ')', '| Hustak (solo BCL) PJ', hu.v('PJ'), '| Ansorregi/Ansorregui filas', an.n);
  check(/6 partidos de la ACB y 2 de la BCL/.test(st()), 'Scouting: el aviso debe contar los partidos de cada competición');
  check(h.n === 1 && h.v('PJ') === '8' && +h.v('Pts') === ptsA + 2 * pB, 'Scouting: un jugador de las dos competiciones debe salir una vez, con sus partidos y puntos de las dos');
  check(an.n === 1 && !/Ansorreg/.test(st()), 'Scouting: «Ansorregi» (ACB) y «Ansorregui» (BCL) son el mismo jugador');
  check(hu.n === 1 && hu.v('PJ') === '2', 'Scouting: el que solo juega la BCL debe salir con sus partidos de la BCL');
  check(/Liga Endesa y 2 de la BCL/.test(d.querySelector('#view .sec-h .note').textContent), 'Scouting: la cabecera debe decir cuántos partidos son de cada competición');
  d.querySelector('[data-stab="partidos"]').click(); await wait(20);
  const ops = [...d.querySelectorAll('#view [data-open]')].map(b => b.dataset.ocomp + '-' + b.dataset.open);
  console.log('Partidos:', ops.join(' '));
  check(ops.length === 8 && ops.filter(x => x.startsWith('bcl-')).length === 2 && ops[2].startsWith('bcl-'), 'Scouting: la lista de partidos debe ir por fecha, con los de las dos competiciones');
  d.querySelector('[data-stab="informe"]').click(); await wait(20);
  check(/Liga Endesa \+ Basketball Champions League/.test(d.querySelector('#view').textContent), 'Scouting: el informe debe decir que suma las dos competiciones');
  d.querySelector('[data-stab="evolucion"]').click(); await wait(80);
  check(/BCL1/.test(d.querySelector('#view').innerHTML), 'Scouting: en la evolución los partidos de la BCL deben distinguirse');
  d.querySelector('[data-stab="comparar"]').click(); await wait(80);
  check(!!d.querySelector('#sel-cmpp0'), 'Scouting: Comparar debe funcionar con las dos competiciones');
  // 3) Últimos 3: los más recientes entre las dos (J5 y J6 de la ACB y el del 8 de octubre de la BCL)
  change(d.querySelector('#sel-last'), 3); await load();
  console.log('últimos 3:', st());
  check(/2 partidos de la ACB y 1 de la BCL/.test(st()), 'Scouting: «Últimos 3» deben ser los 3 más recientes entre las dos competiciones');
  // 4) Al revés: desde la BCL, sumando la Liga Endesa (sus jugadores toman los números de la BCL)
  d.querySelector('[data-compet="bcl"]').click(); await wait(50);
  await until(() => d.querySelector('#l-mix').textContent === 'Sumar la Liga Endesa' && d.querySelectorAll('#sel-mix option').length > 1 && [...d.querySelectorAll('#sel-team option')].some(o => o.value === String(SBB)));
  change(d.querySelector('#sel-team'), SBB); change(d.querySelector('#sel-last'), 'all');
  console.log('desde la BCL, sumar:', d.querySelector('#sel-mix').selectedOptions[0].text);
  check(d.querySelector('#sel-mix').value === '4475', 'Scouting: desde la BCL debe proponer su equipo de la Liga Endesa');
  await load();
  d.querySelector('[data-stab="jugadores"]').click(); await wait(20);
  const h2 = prow(SUR);
  console.log('BCL + ACB:', st(), '|', both.name, 'PJ', h2.v('PJ'), 'Pts', h2.v('Pts'));
  check(/2 partidos de la BCL y 6 de la ACB/.test(st()) && h2.n === 1 && h2.v('PJ') === '8' && +h2.v('Pts') === ptsA + 2 * pB, 'Scouting: desde la BCL debe sumar igual');
  check(!errs.length, 'Scouting: errores de JavaScript ' + errs.join(' | '));
  done('Scouting con la Liga Endesa y la BCL');
  process.exit(0);
})();
