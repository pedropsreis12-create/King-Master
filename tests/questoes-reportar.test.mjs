import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8');
const indice = { v: 1, provas: ['ENEM 2015', 'UECE 2012'], q: [[0, '2015-136', 'algebra.', 1, 0, 2015, 0], [1, 77, '', 2, 1, 2012, 0], [1, 78, '', 2, 1, 2012, 1]] };
const fetch = async url => /resumo/.test(url) ? { ok: true, json: async () => ({ total: { matematica: 3 } }) } : /matematica\.json/.test(url) ? { ok: true, json: async () => indice } : { ok: false, json: async () => ({}) };
let salvou = 0;
const scope = { window: { addEventListener() {}, saveAppData: () => { salvou++; } }, appData: {}, fetch, document: { readyState: 'complete', addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }, localStorage: { getItem: () => null, setItem() {} }, setTimeout, clearTimeout, Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Promise };
scope.window.appData = scope.appData;
vm.runInNewContext(`${ler('subject-icons.js')}; ${ler('questoes-assuntos.js')}; ${ler('questoes-banco.js')}; this.B = window.KingQuestoesBanco;`, scope);
const { B } = scope;
const ids = lista => Array.from(lista, e => e.id);

test('os quatro motivos do reporte', () => {
    assert.deepEqual(Object.values(B.MOTIVOS), ['Enunciado incompleto', 'Gabarito errado', 'Matéria errada', 'Imagem faltando']);
});

test('dados antigos sem reportadas ganham o campo sem perder nada', () => {
    scope.appData.bancoQuestoes = { respondidas: { 'vest-1': { ok: true } }, salvas: { 'vest-77': 1 } };
    const b = B.banco();
    assert.deepEqual(Object.keys(b.reportadas), []);
    assert.equal(b.respondidas['vest-1'].ok, true);
    assert.equal(b.salvas['vest-77'], 1);
});

test('reportar esconde a questão do banco e das listas até ela ser corrigida', async () => {
    const todas = await B.entradas(['matematica']);
    assert.deepEqual(ids(todas), ['enem-2015-136', 'vest-77', 'vest-78']);
    const alvo = todas[1], antes = salvou;
    assert.equal(B.reportar(alvo, 'nada'), false, 'motivo inválido não grava');
    assert.equal(B.reportar(alvo, 'gabarito', '  a resposta é C  '), true);
    assert.equal(salvou, antes + 1, 'salva os dados');
    const r = B.banco().reportadas['vest-77'];
    assert.equal(r.motivo, 'gabarito');
    assert.equal(r.nota, 'a resposta é C');
    assert.equal(r.d, 'matematica');
    assert.deepEqual(ids(await B.entradas(['matematica'])), ['enem-2015-136', 'vest-78'], 'some do banco');
    assert.deepEqual(ids(await B.porIds(['vest-77', 'vest-78'])), ['vest-78'], 'some das listas');
    assert.deepEqual(ids(await B.porIds(['vest-77'], { reportadas: true })), ['vest-77'], 'aparece na lista Para revisar');
    assert.equal(B.liberar('vest-77').motivo, 'gabarito');
    assert.deepEqual(ids(await B.entradas(['matematica'])), ['enem-2015-136', 'vest-77', 'vest-78'], 'corrigida volta ao banco');
});

test('a tela tem o botão em toda questão e a lista Para revisar', () => {
    const js = ler('questoes.js');
    assert.match(js, /data-qs="report"[^`]*aria-label="Reportar problema"/);
    assert.match(js, /id: '@reportadas', nome: 'Para revisar'/);
    assert.match(js, /data-ls="fixed"/);
    assert.match(js, /QB\.porIds\(current\.ids, \{ reportadas: review \}\)/);
});
