import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import '../questoes-assuntos.js';
import '../checklist-data.js';
import { corrigir, CORRECOES_NATUREZA as CORRECOES, CORRECOES_MATEMATICA, linhasDasProvas } from '../scripts/enem-pdf/indice.mjs';

const A = globalThis.KingQuestoesAssuntos, DISCS = ['biologia', 'fisica', 'quimica'];
const ler = f => JSON.parse(fs.readFileSync(new URL(`../dados/questoes/${f}.json`, import.meta.url), 'utf8'));
const linhas = DISCS.flatMap(disc => ler(disc).q.map(l => ({ disc, chave: `${l[0]}:${l[1]}`, assunto: `${disc}.${l[2]}`, l })))
    .filter(x => !CORRECOES_MATEMATICA[x.chave]); // vieram depois, de Matemática
const onde = new Map(linhas.map(x => [x.chave, x.assunto]));

test('corrigir os assuntos não perdeu, repetiu nem trocou nenhuma questão de Natureza', () => {
    assert.equal(linhas.length, 1916);
    assert.equal(onde.size, 1916, 'nenhuma questão em duas matérias');
    // Marca das questões (fonte, referência, ano e imagem) como estavam antes da correção.
    const marca = linhas.map(({ l }) => `${l[0]}:${l[1]}:${l[5]}:${l[6]}`).sort().join('\n');
    assert.equal(crypto.createHash('sha256').update(marca).digest('hex').slice(0, 16), '42276a4a1cee885d');
});

test('toda correção existe na árvore, aponta para uma questão de verdade e está aplicada no índice', () => {
    assert.ok(Object.keys(CORRECOES).length > 1000);
    for (const [chave, certo] of Object.entries(CORRECOES)) {
        const [disc, tema, sub] = certo.split('.');
        assert.ok(DISCS.includes(disc) && A.DISCIPLINAS[disc].temas[tema]?.subs[sub], `${chave} ${certo}`);
        assert.equal(onde.get(chave), certo, chave);
    }
});

test('exemplos que estavam no assunto errado agora estão no certo', () => {
    const certas = {
        '3:2016-2aplicacao-d1:48': 'fisica.eletricidade.eletrostatica', '3:2018-ppl-d2:100': 'fisica.mecanica.cinematica',
        '3:2013-ppl-d1:69': 'fisica.termo.calorimetria', '3:2018-ppl-d2:133': 'quimica.fisicoquimica.solucoes',
    };
    for (const [chave, certo] of Object.entries(certas)) assert.equal(onde.get(chave), certo, chave);
});

test('refazer o índice a partir das provas dá o mesmo assunto que está publicado', () => {
    for (const [disc, ref, sub] of linhasDasProvas(A)) if (DISCS.includes(disc)) assert.equal(onde.get(`3:${ref}`), `${disc}.${sub}`, ref);
    assert.deepEqual(corrigir(9, 'nao-existe', 'fisica', 'ondas.ondas'), ['fisica', 'ondas.ondas'], 'sem correção, fica como veio');
});

test('Estática tem assunto próprio e todo tópico de Natureza da Checklist encontra questões', () => {
    assert.equal(A.nomeSub('fisica', 'mecanica.estatica'), 'Estática e alavancas');
    const cheios = new Set(onde.values()), texto = fs.readFileSync(new URL('../checklist-data.js', import.meta.url), 'utf8');
    assert.match(texto, /^Estática \| [^|]+\| fisica\.mecanica\.estatica \|/m);
    const usados = [...new Set(texto.match(/\b(?:biologia|fisica|quimica)\.\w+\.\w+/g))];
    assert.ok(usados.length > 30);
    for (const banco of usados) assert.ok(cheios.has(banco), `${banco} sem questões`);
});
