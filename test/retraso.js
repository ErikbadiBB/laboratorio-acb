// Retraso de la tele: con un retraso de D s, las jugadas nuevas aparecen D s después de recibirlas (marcador,
// estadística y final). «Ahora la veo en la tele» mide el retraso con la última canasta recibida.
const { JSDOM } = require('jsdom');
const { check, done } = require('./check');
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/../site/index.html', 'utf8');
const fx = require('./bcl136295.json');
let n = 250;
const resp = o => Promise.resolve({ ok: true, status: 200, json: async () => o });
const dom = new JSDOM(html, { url: 'https://erikbadibb.github.io/laboratorio-acb/#bcl-136295', runScripts: 'dangerously', pretendToBeVisual: true,
  beforeParse(w) {
    w.fetch = u => { u = String(u);
      if (u.includes('/api/bcl')) { const rows = fx.rows.slice(0, n), l = rows[rows.length - 1]; return resp({ game: Object.assign({}, fx.game, { isLive: n < fx.rows.length, sa: l[3], sb: l[4], period: l[1], chrono: l[2] }), colors: fx.colors, players: fx.players, rows, finished: n >= fx.rows.length }); }
      if (u.includes('getgdapgamestatisticsbygameid')) return resp([]);
      return Promise.reject(new TypeError('Failed to fetch')); };
    Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 800; } });
  } });
const w = dom.window, d = w.document, errs = []; w.addEventListener('error', e => errs.push(e.message)); w.console.error = (...a) => errs.push(a.join(' '));
const wait = ms => new Promise(r => setTimeout(r, ms));
const score = () => d.querySelector('.score .big').textContent.replace(/\s+/g, '');
const sc = k => { const l = fx.rows[k - 1]; return l[3] + '–' + l[4]; };
(async () => {
  await wait(700);
  const s250 = score(); console.log('al abrir:', s250, '(esperado', sc(250) + ')');
  check(s250 === sc(250), 'retraso: al abrir debe verse todo lo recibido');
  d.querySelector('[data-dly]').click(); await wait(30);
  check(d.querySelector('.dly-panel'), 'retraso: no se abre el panel');
  const inp = d.querySelector('#in-dly'); inp.value = '3'; inp.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(30);
  console.log('guardado:', w.localStorage.getItem('lab-acb:delay-bcl'), '| botón', d.querySelector('[data-dly]').textContent);
  check(w.localStorage.getItem('lab-acb:delay-bcl') === '3', 'retraso: no se guarda');
  // Llegan jugadas nuevas: durante 3 s se sigue viendo lo anterior
  let k = 250; while (k < 330 && sc(k + 40) === sc(250)) k++; n = k + 40; // asegura que el marcador cambia
  await wait(1500); const mid = score();
  console.log('recibidas', n, '· a los 1,5 s:', mid, '| estado:', d.querySelector('#st-match').textContent);
  check(mid === sc(250), 'retraso: las jugadas nuevas no deben verse antes de tiempo');
  check(/retraso/.test(d.querySelector('#st-match').textContent), 'retraso: el estado no avisa del retraso');
  await wait(3200); const after = score();
  console.log('a los 4,7 s:', after, '(esperado', sc(n) + ')');
  check(after === sc(n), 'retraso: pasado el retraso deben verse las jugadas nuevas');
  // Medir con una canasta: el retraso pasa a ser el tiempo desde que llegó
  const b = d.querySelector('[data-dlysync]');
  console.log('canasta de referencia:', d.querySelector('.dly-panel').textContent.match(/Última canasta recibida:[^.]*/)?.[0]);
  check(b, 'retraso: no ofrece medirlo con una canasta');
  await wait(1000); b.click(); await wait(30);
  const D = +w.localStorage.getItem('lab-acb:delay-bcl'); console.log('medido:', D, 's');
  check(D >= 5 && D <= 8, 'retraso: la medida con la canasta no cuadra (' + D + ')');
  // Jugadas: «📺 La veo» en cada jugada; las que el retraso aún no enseña se pueden desplegar para sincronizar
  d.querySelector('[data-tab="jugadas"]').click(); await wait(30);
  const tp = () => d.querySelector('#tabpanel');
  check(tp().querySelectorAll('[data-dlysync]').length > 0, 'retraso: la pestaña Jugadas no ofrece «La veo»');
  n += 30; await wait(1500);
  const pb = tp().querySelector('[data-pbppend]'); console.log('jugadas en espera:', pb && pb.textContent);
  check(pb, 'retraso: no ofrece ver las jugadas que el retraso aún no enseña');
  pb.click(); await wait(30);
  const pr = [...tp().querySelectorAll('tbody tr')].filter(tr => /Aún no se ve/.test(tr.textContent));
  console.log('filas en espera:', pr.length, '|', pr[0] && pr[0].textContent.replace(/\s+/g, ' ').slice(0, 90));
  check(pr.length > 0 && pr[0].querySelector('[data-dlysync]'), 'retraso: las jugadas en espera no se pueden marcar');
  await wait(500); pr[0].querySelector('[data-dlysync]').click(); await wait(50);
  const D2 = +w.localStorage.getItem('lab-acb:delay-bcl'); console.log('retraso tras «La veo» en Jugadas:', D2, 's');
  check(D2 >= 1 && D2 <= 3, 'retraso: «La veo» en Jugadas no ajusta el retraso (' + D2 + ')');
  check(!tp().querySelector('[data-pbppend]') || !/Ocultar/.test(tp().querySelector('[data-pbppend]').textContent), 'retraso: tras sincronizar deben ocultarse las jugadas en espera');
  const inp2 = d.querySelector('#in-dly'); inp2.value = '5'; inp2.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(30);
  // Quitar el retraso: se ve todo al momento; final del partido
  n = fx.rows.length; await wait(1500);
  console.log('final recibido con retraso:', score(), '|', d.querySelector('.score .st').textContent);
  check(!/Final/.test(d.querySelector('.score .st').textContent) && score() !== sc(n), 'retraso: el final no debe verse antes de tiempo');
  d.querySelector('[data-dlyset="0"]').click(); await wait(100);
  console.log('sin retraso, final:', score(), '| estado', d.querySelector('.score .st').textContent, '| cuadre', !!d.querySelector('.boardfoot .pill.ok'));
  check(score() === sc(n) && /Final/.test(d.querySelector('.score .st').textContent), 'retraso: al quitarlo no se ve el final');
  check(!errs.length, 'retraso: errores de JavaScript ' + errs.join(' '));
  done('retraso de la tele');
})();
