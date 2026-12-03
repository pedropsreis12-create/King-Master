import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../questoes-core.js'); await import('../erros-core.js'); await import('../trainer-core.js');
const Q = globalThis.KingQuestoesCore, E = globalThis.KingErrosCore, T = globalThis.KingTrainerCore;
const mk = (id, extra = {}) => ({ id, fonte: 'enem', dif: 1, ano: 2020, prova: 'ENEM', disc: 'historia', ...extra });

test('banco: inéditas vêm antes, filtros por prova, ano, dificuldade e situação', () => {
    const list = [mk('a'), mk('b', { dif: 3, ano: 2022 }), mk('c', { prova: 'FUVEST', fonte: 'bluex' })];
    const bank = { respondidas: { a: { ok: false }, b: { ok: true } }, salvas: { c: 1 } };
    assert.equal(Q.list(list, { semente: 'x' }, bank)[0].id, 'c');
    assert.deepEqual(Q.list(list, { situacao: 'errei' }, bank).map(e => e.id), ['a']);
    assert.deepEqual(Q.list(list, { situacao: 'acertei' }, bank).map(e => e.id), ['b']);
    assert.deepEqual(Q.list(list, { situacao: 'salvas' }, bank).map(e => e.id), ['c']);
    assert.deepEqual(Q.list(list, { prova: '@bluex' }, bank).map(e => e.id), ['c']);
    assert.deepEqual(Q.list(list, { ano: '2022', dif: '3' }, bank).map(e => e.id), ['b']);
    assert.deepEqual(Q.list(list, { ordem: 'dificeis' }, { respondidas: {} })[0].id, 'b');
});
test('banco: páginas numeradas nunca passam do fim', () => {
    assert.deepEqual(Q.pages(95, 10, 5), { page: 5, last: 10, numbers: [1, 0, 4, 5, 6, 0, 10], from: 40, to: 50 });
    assert.equal(Q.pages(95, 10, 99).to, 95);
    assert.deepEqual(Q.pages(0, 20, 3).numbers, [1]);
});
test('tempo: azul até 3 min, âmbar até 4, vermelho depois; lenta e errada fica destacada', () => {
    assert.deepEqual([180, 181, 240, 241].map(Q.level), ['ok', 'warn', 'warn', 'late']);
    const chart = Q.bars([{ ok: true, seconds: 60 }, { ok: false, seconds: 300 }, { skipped: true }]);
    assert.deepEqual(chart.rows.map(r => r.hot), [false, true, false]);
    assert.equal(chart.line, 60);
    assert.equal(Q.clock(19800), '5:30:00');
    assert.deepEqual(Q.averages({ a: { t: 60 }, b: { t: 120 }, c: {} }, () => 'Física'), [{ name: 'Física', total: 2, average: 90 }]);
});
test('treino misturado reparte as questões entre as matérias', () => {
    const list = [...Array(90)].map((_, i) => mk(`h${i}`)).concat([...Array(5)].map((_, i) => mk(`f${i}`, { disc: 'fisica' })), [mk('q', { disc: 'quimica' })]);
    const out = Q.spread(list, e => e.disc, 10, (group, n) => T.pick(group, { count: n, useMix: false }));
    const count = d => out.filter(e => e.disc === d).length;
    assert.equal(out.length, 10); assert.equal(new Set(out.map(e => e.id)).size, 10);
    assert.deepEqual([count('quimica'), count('fisica'), count('historia')], [1, 4, 5]);
});
test('ENEM completo: dia certo, uma língua só e o tempo da prova', () => {
    const list = [mk('1', { ref: '2022-1-ingles' }), mk('2', { ref: '2022-1-espanhol' }), mk('3', { ref: '2022-90' }), mk('4', { ref: '2022-91' }), mk('5', { ref: '2021-2' })];
    assert.deepEqual(Q.enem(list, 2022, 1).map(e => e.id), ['1', '3']);
    assert.deepEqual(Q.enem(list, 2022, 2).map(e => e.id), ['4']);
    assert.equal(Q.enemSeconds(2022, 1), 19800);
});
test('tela de questões carrega os arquivos novos e não os antigos', () => {
    const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    for (const id of ['bancoRoot', 'treinarRoot', 'listasRoot', 'simuladosNovo']) assert.match(html, new RegExp(`id="${id}"`));
    for (const file of ['trainer.js', 'question-pace.js', 'questoes-banco.css']) assert.doesNotMatch(html, new RegExp(`"${file}`));
    assert.ok(html.indexOf('erros-core.js') < html.indexOf('"questoes.js'));
});
test('ciclo do erro: 2, 7 e 30 dias; errar volta para refazer; superado com duas certas seguidas', () => {
    let item = { etapaRevisao: 0, status: 'aprendendo' };
    item = { ...item, ...E.answer(item, true, '2026-01-01') }; assert.equal(item.proximaRevisao, '2026-01-08');
    item = { ...item, ...E.answer(item, true, '2026-01-08') }; assert.equal(item.proximaRevisao, '2026-02-07');
    const back = E.answer(item, false, '2026-02-07'); assert.deepEqual([back.etapaRevisao, back.proximaRevisao, back.recaidas], [0, '2026-02-09', 1]);
    item = { ...item, ...E.answer(item, true, '2026-02-07') }; assert.equal(item.status, 'dominado');
});
