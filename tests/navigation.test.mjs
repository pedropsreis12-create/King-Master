import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const [html, script, usability, style, base, baseCss, theme] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../script.js', import.meta.url), 'utf8'),
  readFile(new URL('../usability.css', import.meta.url), 'utf8'),
  readFile(new URL('../style.css', import.meta.url), 'utf8'),
  readFile(new URL('../king-base.js', import.meta.url), 'utf8'),
  readFile(new URL('../king-base.css', import.meta.url), 'utf8'),
  readFile(new URL('../king-theme.js', import.meta.url), 'utf8')
]);

test('primary navigation is grouped by study intent and identifies the current destination', () => {
  const menu = html.match(/<div class="nav-tabs"[\s\S]*?<\/nav>/)?.[0] || '';
  assert.deepEqual([...menu.matchAll(/class="menu-btn(?: active)?" data-section="([^"]+)"/g)].map(m => m[1]), ['dashboard', 'planejamento', 'question-timer', 'revisoes', 'historico']);
  assert.match(html, /data-section="dashboard"[^>]+aria-controls="dashboard"[^>]+aria-current="page"/);
  assert.match(script, /b\.dataset\.section === sectionId/);
  assert.match(script, /setAttribute\('aria-current', 'page'\)/);
});

test('mobile keeps the same five tabs', () => {
  const dock = html.match(/<div class="mobile-dock"[\s\S]*?<\/div>/)?.[0] || '';
  assert.ok(dock);
  assert.equal((dock.match(/class="dock-btn/g) || []).length, 5);
  assert.doesNotMatch(dock, /dockMoreButton/);
  assert.match(baseCss, /\.mobile-dock \{[^}]*repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(baseCss, /body > main \{ padding: 16px 22px 160px !important; \}/);
});

test('only actionable due counts become navigation badges', () => {
  assert.match(html, /id="navAgendaBadge" hidden/);
  assert.match(html, /id="navReviewBadge" hidden/);
  assert.match(html, /id="navErrorBadge" hidden/);
  assert.match(script, /function atualizarIndicadoresNavegacao\(\)/);
  assert.match(script, /badge\.hidden = total < 1/);
});

test('discard confirmation stays above the session form that opened it', () => {
  assert.match(style, /\.modal-overlay \{[^}]+z-index:\s*1000/);
  assert.match(usability, /\.session-complete-overlay \{ z-index:\s*1500/);
  assert.match(style, /#deleteConfirmModal \{ z-index:\s*1800/);
  assert.match(style, /body:has\(#deleteConfirmModal\.active\)[^{]+\{[^}]*pointer-events:\s*none/);
});

test('menu, dock and top bar use one icon family that really exists', () => {
  const icons = JSON.parse(base.match(/const ICONS = (\{[\s\S]*?\});\n/)[1]);
  const used = [...html.matchAll(/data-ph="([^"]+)"/g)].map(m => m[1]);
  assert.ok(used.length >= 14);
  for (const name of used) assert.ok(icons[name], name);
  assert.doesNotMatch(html, /sidebar-icons/);
});

test('the base defines every colour token for light and dark, and loads last', () => {
  const block = re => [...baseCss.match(re)[1].matchAll(/(--[\w-]+):/g)].map(m => m[1]);
  const light = block(/html:root, html:root\[data-theme\][^{]*\{([\s\S]*?)\n\}/), dark = block(/html:root\[data-theme="dark"\][^{]*\{([\s\S]*?)\n\}/);
  for (const token of ['--bg-body', '--card-bg', '--hover-bg', '--border-color', '--text-main', '--text-muted', '--ok', '--bad', '--warn']) { assert.ok(light.includes(token), token); assert.ok(dark.includes(token), token); }
  const sheets = [...html.matchAll(/rel="stylesheet" href="([\w-]+\.css)/g)].map(m => m[1]);
  assert.equal(sheets.at(-1), 'king-base.css');
});

test('theme follows the saved choice or the device and survives blocked storage', () => {
  const run = (saved, darkDevice) => {
    const attrs = {}, window = { matchMedia: () => ({ matches: darkDevice, addEventListener() {} }), dispatchEvent() {} };
    const localStorage = { getItem: () => { if (saved === 'blocked') throw new Error('x'); return saved; }, setItem: (k, v) => { saved = v; } };
    runInNewContext(theme, { window, localStorage, CustomEvent: class {}, document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } } });
    return { theme: window.KingTheme, attrs };
  };
  assert.equal(run(null, true).attrs['data-theme'], 'light');
  assert.equal(run('auto', true).attrs['data-theme'], 'dark');
  assert.equal(run('blocked', false).attrs['data-theme'], 'light');
  const t = run('light', false); t.theme.toggle();
  assert.equal(t.attrs['data-theme'], 'dark');
  t.theme.set('verde');
  assert.equal(t.theme.get(), 'dark');
});

test('the ten subjects have a fixed colour and a 3D icon file', async () => {
  const window = {}, document = { querySelectorAll: () => [], getElementById: () => ({ style: {} }) };
  runInNewContext(base, { window, document });
  const { SUBJECTS, key } = window.KingBase;
  assert.equal(Object.keys(SUBJECTS).length, 10);
  assert.equal(new Set(Object.values(SUBJECTS).map(s => s[1])).size, 10);
  for (const s of Object.values(SUBJECTS)) assert.ok((await readFile(new URL(`../assets/icones/${s[2]}.png`, import.meta.url))).length > 1000);
  assert.deepEqual(['Física', 'Educação Física', 'Língua Portuguesa', 'REDAÇÃO', 'Biologia II', 'Música'].map(key), ['fisica', 'linguagens', 'linguagens', 'redacao', 'biologia', '']);
});

test('notes tab is hidden without destroying previously saved topics and annotations', async () => {
  const notesCss = await readFile(new URL('../notes-workspace.css', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /data-section="notas"[^>]+aria-controls="notas"/);
  assert.match(html, /<section id="notas" class="content-section notes-section">/);
  assert.match(html, /id="quickNoteBooksList"/);
  assert.match(html, /id="quickNotesList"/);
  assert.match(script, /appData\.quickNotes\.filter\(nota => nota\.bookId === caderno\.id\)/);
  assert.match(script, /if\(sectionId === 'notas'\) renderizarNotasRapidas\(\)/);
  assert.match(notesCss, /@media \(max-width: 700px\)/);
});

test('free color controls share a visible, accessible picker treatment', async () => {
  const notesCss = await readFile(new URL('../notes-workspace.css', import.meta.url), 'utf8');
  for (const id of ['colorPicker', 'cycleColor']) assert.match(html, new RegExp(`type="color" id="${id}"`));
  assert.match(html, /class="color-choice-control"/);
  assert.match(notesCss, /\.color-choice-control:focus-within/);
  assert.match(notesCss, /\.subject-custom-color:focus-within/);
  assert.match(script, /document\.querySelectorAll\('\.theme-circle'\)[\s\S]*?setAttribute\('aria-pressed'/);
});

test('modules are removed from the interface without erasing saved attachment metadata', () => {
  assert.doesNotMatch(html, /id="tab-modulos"|id="aba-modulos-content"|id="moduleUploadModal"|subject-modules\.js/);
  assert.doesNotMatch(script, /KingModules|alternarAbasHub\('modulos'\)/);
  assert.match(script, /subjectContentModules: \{\}/);
});

test('áreas do ENEM classificam matérias pelo nome ou pela escolha salva', async () => {
  const vm = await import('node:vm');
  const source = await readFile(new URL('../enem-areas.js', import.meta.url), 'utf8');
  const scope = { window: {}, sessionStorage: { getItem: () => '', setItem() {} }, document: { querySelectorAll: () => [], querySelector: () => null, getElementById: () => null } };
  vm.runInNewContext(source, scope);
  const { areaOf } = scope.window.KingEnemAreas;
  assert.equal(areaOf({ subject: 'Matemática Básica' }), 'matematica');
  assert.equal(areaOf({ subject: 'Química Orgânica' }), 'natureza');
  assert.equal(areaOf({ subject: 'História do Brasil' }), 'humanas');
  assert.equal(areaOf({ subject: 'Interpretação de Texto' }), 'linguagens');
  assert.equal(areaOf({ subject: 'Física', area: 'matematica' }), 'matematica');
  assert.equal(areaOf({ subject: 'Programação' }), 'outra');
});

test('agenda fica dentro do plano semanal', () => {
  assert.doesNotMatch(html, /data-section="agendamento"/);
  assert.match(html, /data-plan-tab="agendamento"/);
  assert.match(html, /data-plan-tab="cronograma"/);
});

test('metas automáticas medem horas e questões no período e marcam a meta como cumprida', async () => {
  const vm = await import('node:vm');
  const source = await readFile(new URL('../metas.js', import.meta.url), 'utf8');
  const hoje = new Date(); const iso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const scope = {
    window: {}, document: { readyState: 'complete', addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null },
    appData: { metas: [], historyItems: [{ dataISO: iso, tempoSegundos: 7200, questoes: 30, acertos: 21, erros: 9 }, { dataISO: '2020-01-01', tempoSegundos: 99999 }], simuladosItems: [], redacaoItems: [{ date: iso }], cycleItems: [] },
    Date, Math, Number, String, Map, Array, Object, JSON,
  };
  scope.window.addEventListener = () => {};
  vm.runInNewContext(`${source}; this.K = window.KingMetas;`, scope);
  const { progresso, situacao, ENEM_PREVISTO } = scope.K;
  assert.equal(progresso({ tipo: 'auto', metrica: 'horas', alvo: 4, periodo: 'semana', repetir: true }).atual, 2);
  assert.equal(progresso({ tipo: 'auto', metrica: 'questoes', alvo: 30, periodo: 'mes', repetir: true }).pct, 100);
  assert.equal(progresso({ tipo: 'auto', metrica: 'acerto', alvo: 70, periodo: 'hoje', repetir: true }).atual, 70);
  assert.equal(situacao({ tipo: 'auto', metrica: 'redacoes', alvo: 1, periodo: 'semana', repetir: true }), 'cumprida');
  assert.equal(situacao({ tipo: 'check', feito: false, periodo: 'data', prazo: '2020-01-01', inicio: '2019-12-01', subtarefas: [] }), 'expirada');
  assert.equal(progresso({ tipo: 'check', subtarefas: [{ feito: true }, { feito: false }] }).pct, 50);
  assert.equal(ENEM_PREVISTO.oficial, false);
});

test('banco de temas marca o tema como concluído quando há redação com o mesmo tema', async () => {
  const vm = await import('node:vm');
  const source = await readFile(new URL('../temas-redacao.js', import.meta.url), 'utf8');
  const scope = {
    window: { addEventListener() {} }, document: { readyState: 'complete', addEventListener() {}, querySelector: () => null, getElementById: () => null },
    appData: { temasRedacao: [{ id: 't1', titulo: 'Desafios para ampliar a leitura entre jovens no Brasil', origem: 'ia' }], redacaoItems: [{ theme: 'desafios para ampliar a leitura entre jovens no Brasil.', date: '2026-11-20' }] },
    setTimeout, Date, Number, String, Set, Array, Object,
  };
  vm.runInNewContext(`${source}; this.T = window.KingTemasRedacao;`, scope);
  const todos = scope.T.todos();
  assert.ok(todos.length >= 13);
  assert.ok(scope.T.redacaoDoTema(todos.find(t => t.id === 't1')));
  assert.equal(scope.T.redacaoDoTema(todos.find(t => t.origem === 'enem')), null);
});
