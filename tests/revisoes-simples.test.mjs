import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../revisoes-core.js';

const Core = globalThis.KingRevisoesCore, ler = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const js = ler('revisoes.js'), nav = ler('king-nav.js'), estudo = ler('estudo.js'), script = ler('script.js'), hoje = ler('hoje.js');
const rev = (id, due, extra = {}) => ({ kind: 'review', id, key: `review-${id}`, due, minutes: 13, ...extra });

test('atrasada há mais de 3 dias vai sozinha para o próximo dia com vaga; até 3 dias e datas suas ficam', () => {
    const today = '2026-12-17', moves = Core.catchUp([rev(1, '2026-12-10'), rev(2, '2026-12-14'), rev(3, '2026-12-13'), rev(4, '2026-12-01', { manual: true }), rev(5, '2026-12-17')], { today, capOf: () => 20 });
    assert.deepEqual(moves.map(m => m.id).sort(), [1, 3], 'só as com mais de 3 dias de atraso, nunca a data sua');
    // Hoje já tem 2 (26 min) > 20: vão para amanhã e depois, uma por dia (13 + 13 > 20).
    assert.deepEqual(moves.map(m => m.to), ['2026-12-18', '2026-12-19']);
    assert.ok(moves.every(m => m.to >= today));
});

test('o reagendamento respeita o limite e pula os dias sem revisão', () => {
    const moves = Core.catchUp([rev(1, '2026-12-01')], { today: '2026-12-17', capOf: date => date === '2026-12-17' || date === '2026-12-18' ? 0 : 20 });
    assert.equal(moves[0].to, '2026-12-19');
    assert.deepEqual(Core.catchUp([rev(1, '2026-12-15')], { today: '2026-12-17' }), [], '2 dias de atraso: fica');
});

test('Revisei por fora: as questões viram respostas novas e contam para o selo Pronto', () => {
    assert.deepEqual(Core.outside(0, 0), []);
    assert.equal(Core.outside(10, 99).filter(a => a.ok).length, 10, 'acertos nunca passam do total');
    const topic = {};
    assert.equal(Core.registerQuiz(topic, Core.outside(10, 8, 1)), '');
    assert.equal(Core.registerQuiz(topic, Core.outside(10, 9, 2)), 'ganhou', '2 revisões seguidas com 75% ou mais');
    assert.equal(Core.registerQuiz(topic, Core.outside(10, 5, 3)), 'perdeu');
});

test('a fila de hoje tem dois botões por conteúdo e um botão Ajustes', () => {
    assert.match(js, /data-rv-home="here"[^`]*Revisar aqui/);
    assert.match(js, /data-rv-home="fora"[^`]*Revisei por fora/);
    assert.match(js, /<h1 class="qg-sp">Revisões de hoje<\/h1><button type="button" class="qg-btn light" data-rv-home="settings">/);
    assert.match(js, /UI\.modal\('rvSettings', 'Ajustes das revisões'/);
    assert.match(js, /planHtml\(\) \|\| '<p class="qg-muted">Nenhuma revisão marcada ainda\.<\/p>'/, 'datas manuais nos Ajustes');
    assert.match(js, /<p class="rv-ask">Como foi\?<\/p>\$\{picksHtml\('', 'data-fora-g'\)\}\$\{questionsForm\(\)\}/);
    assert.match(js, /rate\(item\.id, st\.pick, \{ quiz: Core\.outside\(q, a\), via: 'fora' \}\)/);
});

test('sem cobrança: nada de atrasados, de sessão de limpeza nem de aviso repetido', () => {
    for (const [name, text] of [['revisoes.js', js], ['script.js', script], ['hoje.js', hoje]]) assert.doesNotMatch(text, /atrasad[oa]s?'|de atraso`|dias atrasada|d atrasada|revisões vencidas/, name);
    assert.doesNotMatch(js, /Sessão de limpeza|reviewBacklogDays|qg-pill bad/);
    assert.match(js, /if \(!again\) showToast\(/, 'aviso do reagendamento uma vez por dia');
    assert.match(hoje, /localStorage\.getItem\('king-overdue'\) !== today \? window\.KingRevisoes\?\.view\(\)\.today\.length/);
});

test('abas: Revisões de hoje, Erros e Flashcards com número discreto; Mapa da memória no Desempenho', () => {
    assert.match(nav, /revisoes: \[\['revisoes', 'Revisões de hoje'\], \['caderno-erros', 'Caderno de Erros'\], \['flashcards', 'Flashcards'\], \['caderno-revisao', 'Caderno de Revisão'\]\]/);
    assert.match(nav, /historico: \[\['historico', 'Desempenho'\], \['mapa-memoria', 'Mapa da memória'\]\]/);
    assert.match(nav, /flashcards: 'navCardBadge'/);
    assert.match(script, /\['navCardBadge', cartoes\]/);
    assert.match(ler('index.html'), /<span id="navCardBadge" hidden><\/span>/);
});

test('cronômetro: bloco de Revisão salvo pergunta e marca cada conteúdo como revisado por fora', () => {
    assert.match(estudo, /row\.tipo === 'revisao' && row\.topicId/);
    assert.match(estudo, /window\.KingRevisoes\.askDone\(revisados, fechar\)/);
    assert.match(js, /'Marcar estas revisões como feitas\?'/);
    assert.match(js, /rateTopic\(subject\.id, topic\.id, st\.pick, \{ quiz: Core\.outside\(q, h\), via: 'cronometro' \}\)/);
    assert.match(js, /function rateTopic\(subjectId, topicId, answer, options = \{\}\)/);
});

test('revisão feita por fora não gasta os minutos do limite de hoje', () => {
    assert.match(js, /graded\.filter\(entry => !entry\.via\)\.reduce/);
    assert.match(js, /\.\.\.\(via \? \{ via \} : \{\}\)/);
});
