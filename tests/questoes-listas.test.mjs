import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8');
const scope = { window: { addEventListener() {} }, document: { readyState: 'complete', addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }, localStorage: { getItem: () => null, setItem() {} }, setTimeout, clearTimeout, Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Promise };
vm.runInNewContext(`${ler('subject-icons.js')}; ${ler('questoes-assuntos.js')}; ${ler('questoes-banco.js')}; this.B = window.KingQuestoesBanco; this.A = window.KingQuestoesAssuntos;`, scope);
const { A, B } = scope;
const PASTA = new URL('../dados/questoes-listas/', import.meta.url);
const listas = fs.readdirSync(PASTA).filter(f => f.endsWith('.json')).map(f => ({ arquivo: f, ...JSON.parse(fs.readFileSync(new URL(f, PASTA), 'utf8')) }));

test('as listas de estudo têm texto, alternativas, gabarito e resolução escrita', () => {
    assert.ok(listas.length >= 1);
    for (const lista of listas) {
        assert.equal(`${lista.id}.json`, lista.arquivo);
        assert.match(lista.id, /^[\w-]+$/);
        for (const q of lista.questoes) {
            const card = B.normalizarLista(lista, q);
            assert.ok(card, `${lista.id}:${q.n}`);
            assert.ok(card.contexto.length > 30 && card.explicacao.length > 30, `${lista.id}:${q.n} sem enunciado ou resolução`);
            assert.ok(A.DISCIPLINAS[q.disc]?.temas[q.sub.split('.')[0]], `${q.disc}.${q.sub}`);
            assert.equal(card.rotulo, `${q.prova} ${q.ano} · questão ${q.n}`);
        }
    }
});

test('as questões da lista Assaad de Razão e Proporção estão no banco de Matemática', () => {
    const { provas, q } = JSON.parse(ler('dados/questoes/matematica.json'));
    const linhas = q.filter(l => l[0] === 4);
    assert.deepEqual(linhas.map(l => l[1]).sort(), ['assaad-razao-proporcao:22', 'assaad-razao-proporcao:37', 'assaad-razao-proporcao:40']);
    for (const l of linhas) assert.equal(l[2], 'aritmetica.razao');
    assert.deepEqual(linhas.map(l => `${provas[l[4]]} ${l[5]}`).sort(), ['FGV RJ 2021', 'FMP 2024', 'UERJ 2019']);
    assert.equal(JSON.parse(ler('dados/questoes/resumo.json')).total.matematica, q.length);
});

test('gabaritos conferidos: UERJ 2019 = A, FGV RJ 2021 = D, FMP 2024 = B', () => {
    const lista = listas.find(l => l.id === 'assaad-razao-proporcao');
    const gab = Object.fromEntries(lista.questoes.map(q => [q.n, 'ABCDE'[q.correta]]));
    assert.deepEqual({ ...gab }, { 22: 'A', 37: 'D', 40: 'B' });
    const q40 = B.normalizarLista(lista, lista.questoes.find(q => q.n === 40));
    assert.equal(q40.alternativas.length, 4);
    assert.equal(q40.origem, 'caderno-de-erros');
});

test('as listas de estudo têm um filtro próprio na prova', () => {
    assert.equal(B.origemDe({ fonte: 'lista', prova: 'UERJ' }), 'lista');
    assert.equal(B.origemDe({ fonte: 'vest', prova: 'UERJ' }), 'vest');
    assert.match(ler('questoes.js'), /lista: 'Listas de estudo'/);
});

test('questão com gabarito fora das alternativas é recusada', () => {
    assert.equal(B.normalizarLista({}, { n: 1, prova: 'X', ano: 2020, contexto: 'abc', alternativas: ['1', '2', '3', '4'], correta: 4 }), null);
    assert.equal(B.normalizarLista({}, { n: 1, prova: 'X', ano: 2020, contexto: 'abc', alternativas: ['1', '2', '3'], correta: 0 }), null);
});

test('na revisão a resolução fica fechada até responder; o erro aceita data de revisão', () => {
    const questoes = ler('questoes.js'), erros = ler('erros.js');
    assert.match(questoes, /function embed[\s\S]{0,200}noPeek: true/);
    assert.match(questoes, /c\.noPeek \? '' : hide \? '' : peek\(c\)/);
    assert.match(erros, /name="proximaRevisao"/);
    assert.match(erros, /\.\.\.when, causaOk/);
});
