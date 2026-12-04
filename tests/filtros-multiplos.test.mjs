import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../questoes-core.js');
await import('../questoes-banco.js').catch(() => {});
const Q = globalThis.KingQuestoesCore;
const mk = (id, extra = {}) => ({ id, fonte: 'enem', dif: 1, ano: 2020, prova: 'ENEM', disc: 'matematica', ...extra });
const list = [mk('a'), mk('b', { dif: 2, ano: 2016 }), mk('c', { prova: 'UNICAMP', fonte: 'vest', dif: 3, ano: 2023 }), mk('d', { prova: 'FUVEST', fonte: 'bluex', dif: 1, ano: 2010 })];
const bank = { respondidas: { a: { ok: false }, b: { ok: true } }, salvas: {} };
const origin = e => e.fonte === 'enem' ? 'enem' : 'vest';
const ids = f => Q.list(list, f, bank, origin).map(e => e.id).sort();

test('dentro de um filtro as escolhas somam; entre filtros valem juntas', () => {
    assert.deepEqual(ids({ prova: ['@enem', 'UNICAMP'] }), ['a', 'b', 'c'], 'ENEM ou UNICAMP');
    assert.deepEqual(ids({ dif: ['1', '2'] }), ['a', 'b', 'd'], 'Fácil ou Média');
    assert.deepEqual(ids({ prova: ['@enem'], dif: ['1'] }), ['a'], 'ENEM e Fácil');
    assert.deepEqual(ids({ situacao: ['errei', 'nao'] }), ['a', 'c', 'd'], 'Erradas ou Não feitas');
    assert.deepEqual(ids({ ano: ['2016', '2020'] }), ['a', 'b']);
    assert.deepEqual(ids({ ano: '2016', dif: '2' }), ['b'], 'o formato antigo (um valor) continua valendo');
    assert.deepEqual(ids({ prova: [], dif: [] }), ['a', 'b', 'c', 'd'], 'lista vazia não filtra');
});

test('contagem de cada opção usa os outros filtros e ignora o próprio', () => {
    const c = Q.facets(list, { prova: ['@enem'], dif: ['1'] }, bank, origin);
    assert.equal(c.dif['2'], 1, 'Média ainda traria 1 do ENEM');
    assert.equal(c.prova['@vest'], 1, 'vestibulares Fácil: só a FUVEST');
    assert.equal(c.situacao.errei, 1);
});

test('o filtro salvo no formato antigo vira listas sem perder a escolha', () => {
    const f = Q.normalize({ subject: 7, topic: 't1', item: '', prova: '@enem', ano: '2020', dif: '1', situacao: '', ordem: 'recentes' });
    assert.deepEqual(f.alvos, [['7', 't1', '']]);
    assert.deepEqual([f.prova, f.ano, f.dif, f.situacao], [['@enem'], ['2020'], ['1'], []]);
    assert.equal(f.ordem, 'recentes');
    assert.equal(f.subject, undefined);
    assert.deepEqual(Q.normalize({}).alvos, []);
});

test('árvore: marcar o pai marca os filhos; dá para desmarcar alguns; mistura matérias', () => {
    const tree = { topics: s => s === 'm' ? ['t1', 't2'] : ['f1'], items: (s, t) => t === 't1' ? ['i1', 'i2', 'i3'] : [] };
    let a = Q.toggleTree([], ['m', '', ''], true, tree);
    assert.deepEqual(a, [['m', '', '']]);
    assert.equal(Q.treeState(a, ['m', 't1', 'i2']), 'on', 'filho de pai marcado está marcado');
    a = Q.toggleTree(a, ['m', 't1', 'i2'], false, tree);
    assert.deepEqual(a.map(x => x.join('|')).sort(), ['m|t1|i1', 'm|t1|i3', 'm|t2|'], 'o pai se abre nos irmãos');
    assert.equal(Q.treeState(a, ['m', '', '']), 'mixed');
    assert.equal(Q.treeState(a, ['m', 't1', '']), 'mixed');
    a = Q.toggleTree(a, ['m', 't1', 'i2'], true, tree);
    assert.deepEqual(a, [['m', '', '']], 'marcar de novo junta tudo no pai');
    a = Q.toggleTree(a, ['f', '', ''], true, tree);
    assert.deepEqual(a.map(x => x[0]).sort(), ['f', 'm'], 'duas matérias juntas');
    a = Q.toggleTree(a, ['m', 't2', ''], false, tree);
    assert.deepEqual(a.map(x => x.join('|')).sort(), ['f||', 'm|t1|']);
});

test('anos marcados viram faixas curtas', () => {
    assert.deepEqual(Q.ranges(['2015', '2016', '2017', '2020', '2022', '2023']).map(r => r.label), ['2015–2017', '2020', '2022–2023']);
});

test('questoes-banco.filtrar aceita listas em prova, ano, dificuldade e situação', () => {
    const src = fs.readFileSync(new URL('../questoes-banco.js', import.meta.url), 'utf8');
    assert.ok(src.includes('const provas = comoLista(f.prova), anos = comoLista(f.ano), difs = comoLista(f.dif), situacoes = comoLista(f.situacao);'));
});

test('tela: árvore, botões, faixa de anos, etiquetas, Limpar tudo e combinações salvas', () => {
    const ui = fs.readFileSync(new URL('../questoes.js', import.meta.url), 'utf8');
    for (const needle of ['data-tree=', 'data-tog=', 'data-ano="de"', 'data-ano="ate"', 'Limpar tudo', 'Salvar seleção', 'appData.filtrosQuestoes', 'box.indeterminate = true', "store('qg_questoes'"]) assert.ok(ui.includes(needle), needle);
    assert.ok(!/<select class="qg-input" data-f="(subject|topic|item|prova|ano|dif|situacao)"/.test(ui), 'sem listas suspensas nesses filtros');
});
