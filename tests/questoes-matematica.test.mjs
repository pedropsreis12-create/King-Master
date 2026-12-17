import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import '../questoes-assuntos.js';
import '../checklist-data.js';
import { CORRECOES_NATUREZA, CORRECOES_MATEMATICA, linhasDasProvas } from '../scripts/enem-pdf/indice.mjs';

const A = globalThis.KingQuestoesAssuntos, DISCS = ['matematica', 'geometria', 'estatistica'];
const ler = f => JSON.parse(fs.readFileSync(new URL(`../dados/questoes/${f}.json`, import.meta.url), 'utf8'));
const resumo = ler('resumo');
const todas = Object.keys(resumo.total).flatMap(disc => ler(disc).q.map(l => ({ disc, chave: `${l[0]}:${l[1]}`, assunto: `${disc}.${l[2]}`, l })));
const onde = new Map(todas.map(x => [x.chave, x.assunto]));
// As de Matemática e as poucas que estavam em Matemática mas são de outra matéria.
// As listas de estudo (fonte 4) não passam pela correção de assuntos.
const linhas = todas.filter(x => x.l[0] !== 4 && (DISCS.includes(x.disc) || CORRECOES_MATEMATICA[x.chave]));

test('corrigir os assuntos não perdeu, repetiu nem trocou nenhuma questão de Matemática', () => {
    assert.equal(linhas.length, 1677);
    assert.equal(onde.size, todas.length, 'nenhuma questão em duas matérias');
    const marca = linhas.map(({ l }) => `${l[0]}:${l[1]}:${l[5]}:${l[6]}`).sort().join('\n');
    assert.equal(crypto.createHash('sha256').update(marca).digest('hex').slice(0, 16), 'aaa28891329b0a9c');
    for (const disc of Object.keys(resumo.total)) assert.equal(resumo.total[disc], todas.filter(x => x.disc === disc).length, disc);
});

test('toda correção de Matemática existe na árvore e está aplicada no índice', () => {
    assert.ok(Object.keys(CORRECOES_MATEMATICA).length > 1000);
    for (const [chave, certo] of Object.entries(CORRECOES_MATEMATICA)) {
        const [disc, tema, sub] = certo.split('.');
        assert.ok(A.DISCIPLINAS[disc]?.temas[tema]?.subs[sub], `${chave} ${certo}`);
        assert.equal(onde.get(chave), certo, chave);
        assert.ok(!CORRECOES_NATUREZA[chave], `${chave} corrigida em dois lugares`);
        // Questão do ENEM nunca sai de Matemática: a área vem da própria prova.
        if (!chave.startsWith('2:')) assert.ok(DISCS.includes(disc), chave);
    }
});

test('exemplos de Matemática que estavam no assunto errado agora estão no certo', () => {
    const certas = {
        '3:2018-ppl-d2:158': 'matematica.algebra.quadratica',
        '3:2015-ppl-d2:152': 'estatistica.probabilidade.probabilidade',
        '2:1185': 'geometria.trigonometria.trigonometria',
        '3:2017-ppl-d2:145': 'matematica.aritmetica.medidas',
        '0:2011-146': 'matematica.aritmetica.razao',
        '3:2016-ppl-d2:165': 'estatistica.estatistica.dispersao',
        '2:988': 'geografia.fisica.hidrografia',
    };
    for (const [chave, certo] of Object.entries(certas)) assert.equal(onde.get(chave), certo, chave);
});

test('refazer o índice a partir das provas dá o mesmo assunto publicado em Matemática', () => {
    for (const [disc, ref, sub] of linhasDasProvas(A)) if (DISCS.includes(disc)) assert.equal(onde.get(`3:${ref}`), `${disc}.${sub}`, ref);
});

test('2º grau, exponencial e juros têm assunto próprio e todo tópico de Matemática encontra questões', () => {
    assert.equal(A.nomeSub('matematica', 'algebra.quadratica'), 'Função do 2º grau');
    assert.equal(A.nomeSub('matematica', 'algebra.exponencial'), 'Função exponencial');
    assert.equal(A.nomeSub('matematica', 'aritmetica.financeira'), 'Juros e matemática financeira');
    const texto = fs.readFileSync(new URL('../checklist-data.js', import.meta.url), 'utf8');
    assert.match(texto, /^Função do Segundo Grau \| [^|]+\| matematica\.algebra\.quadratica \|/m);
    assert.match(texto, /^Função do Primeiro Grau \| [^|]+\| matematica\.algebra\.funcoes \|/m);
    const cheios = new Set(onde.values()), usados = [...new Set(texto.match(/\b(?:matematica|geometria|estatistica)\.\w+\.\w+/g))];
    for (const disc of DISCS) for (const [tema, t] of Object.entries(A.DISCIPLINAS[disc].temas)) for (const sub of Object.keys(t.subs)) {
        assert.ok(cheios.has(`${disc}.${tema}.${sub}`), `${disc}.${tema}.${sub} sem questões`);
        assert.ok(usados.includes(`${disc}.${tema}.${sub}`), `${disc}.${tema}.${sub} fora da checklist`);
    }
});
