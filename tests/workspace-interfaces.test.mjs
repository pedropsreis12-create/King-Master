import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, script, usability, productivity] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../script.js', import.meta.url), 'utf8'),
  readFile(new URL('../usability.css', import.meta.url), 'utf8'),
  readFile(new URL('../productivity.js', import.meta.url), 'utf8')
]);

const baseCss = await readFile(new URL('../king-base.css', import.meta.url), 'utf8');

test('new workspaces reflow without trapping mobile content', () => {
  assert.match(usability, /\.learning-insight-grid \{ grid-template-columns: 1fr; \}/);
  assert.match(usability, /\.workspace-toolbar \{ align-items: stretch; flex-direction: column; \}/);
  assert.match(usability, /\.result-card-metrics,.result-card-metrics\.five \{ grid-template-columns: repeat\(2,minmax\(0,1fr\)\); \}/);
});

test('motion quality can be automatic, full, reduced or disabled', () => {
  for (const value of ['auto', 'full', 'reduced', 'off']) assert.match(html, new RegExp(`<option value="${value}">`));
  assert.match(productivity, /navigator\.hardwareConcurrency/);
  assert.match(productivity, /navigator\.deviceMemory/);
  assert.match(productivity, /frames \/ \(elapsed \/ 1000\)/);
  assert.match(productivity, /IntersectionObserver/);
  assert.match(usability, /data-motion-level="off"/);
  assert.match(usability, /motion-outside-view/);
  assert.doesNotMatch(html, /Backup de Segurança/);
});

test('chart animation has independent saved none, low and high modes', () => {
  assert.match(html, /id="chartMotionSelect"/);
  for (const value of ['none', 'low', 'high']) assert.match(html, new RegExp(`<option value="${value}">`));
  assert.match(script, /chartMotion: 'low'/);
  assert.match(script, /includes\(appData\.accessibility\.chartMotion\)/);
  assert.match(productivity, /dataset\.chartMotion/);
  assert.match(productivity, /savePreference\('chartMotion'/);
  assert.match(usability, /data-chart-motion="high"/);
  assert.match(usability, /data-chart-motion="low"/);
  assert.match(usability, /data-chart-motion="none"/);
  assert.match(usability, /prefers-reduced-motion: reduce/);
});

test('dyslexia reading mode is persistent and improves tracking without removing the chosen accent', () => {
  assert.match(html, /id="dyslexiaToggleBtn"[^>]+aria-pressed="false"/);
  assert.match(script, /dyslexiaMode: false/);
  assert.match(productivity, /classList\.toggle\('dyslexia-friendly', prefs\.dyslexiaMode === true\)/);
  assert.match(productivity, /savePreference\('dyslexiaMode'/);
  assert.match(usability, /html\.dyslexia-friendly body[\s\S]+Verdana/);
  assert.match(usability, /line-height:\s*1\.65/);
  assert.match(usability, /word-spacing:\s*\.09em/);
  assert.match(usability, /:focus-visible/);
});

test('timer goal keeps counting and uses a system notification when available', () => {
  assert.match(script, /O cronômetro continua contando até você encerrar/);
  assert.match(script, /function notificarMetaTimer/);
  assert.match(script, /TimestampTrigger/);
  assert.doesNotMatch(script, /setTimeout\(\(\) => \{ stopAlarm\(\); prepararRegistroSessao\(currentSeconds, 'meta'\); \}, 1600\)/);
});

test('simulation and essay records capture a useful post-practice diagnosis', () => {
  for (const id of ['simFormat', 'simBrancos', 'simPreparation', 'simMainError', 'simWeakTopics', 'simNextStep', 'simCreateReview']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  for (const id of ['redTempo', 'redScoresSection', 'redEvaluator', 'redStrengths', 'redNextFocus']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  for (const status of ['draft', 'awaiting', 'corrected']) assert.match(html, new RegExp(`name="redStatus" value="${status}"`));
  assert.match(script, /function atualizarResumoSimulado/);
  assert.match(script, /erros: total - acertos - brancos/);
  assert.match(script, /function atualizarEstadoRedacao/);
  assert.match(script, /status !== 'corrected'/);
});

test('profile keeps an independent persistent banner', () => {
  assert.match(html, /id="profileBannerImage"/);
  assert.match(html, /id="profileBannerInput"/);
  assert.match(script, /profileBanner: ''/);
  assert.match(script, /function alterarBannerPerfil/);
  assert.match(script, /appData\.profileBanner = canvas\.toDataURL/);
});

test('deleting a subject removes its linked study records instead of creating a deleted bucket', () => {
  assert.match(script, /function removerMateriaComRegistros\(id\)/);
  assert.match(script, /function reconciliarHistoricoComMateriasAtuais\(\)/);
  assert.match(script, /descontarSessoesDosTotais\(sessoesRemovidas\)/);
  assert.doesNotMatch(script, /Livre \/ Deletados/);
});

test('navigation uses a compact brand and hides its scrollbar without disabling scrolling', () => {
  assert.match(html, /class="site-brand"/);
  assert.match(html, /class="site-brand-mark[ "]/);
  assert.match(baseCss, /\.qg-side \{[^}]*overflow-y: auto; scrollbar-width: none/);
});
