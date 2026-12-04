import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../questoes-assuntos.js';

const A = globalThis.KingQuestoesAssuntos, pasta = new URL('../dados/questoes/', import.meta.url);
const indices = fs.readdirSync(pasta).filter(f => f.endsWith('.json') && f !== 'resumo.json').map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(new URL(f, pasta), 'utf8'))]);

test('a área do ENEM sai da posição na prova, com 2009 invertido', () => {
    assert.deepEqual([1, 45, 46, 91, 136, 180].map(n => A.areaEnem(2015, n)), ['humanas', 'humanas', 'natureza', 'linguagens', 'matematica', 'matematica']);
    assert.deepEqual([1, 46, 91, 136].map(n => A.areaEnem(2009, n)), ['natureza', 'humanas', 'linguagens', 'matematica']);
    assert.deepEqual([1, 46, 91, 136].map(n => A.areaEnem(2017, n)), ['linguagens', 'humanas', 'natureza', 'matematica']);
    assert.equal(A.areaEnem(2020, 181), '');
});

test('nenhuma questão do ENEM fica numa área que não bate com a posição dela', () => {
    const erradas = [];
    for (const [disc, { q }] of indices) for (const [fonte, ref] of q) {
        if (fonte !== 0) continue;
        const [ano, numero] = String(ref).split('-');
        if (A.DISCIPLINAS[disc].area !== A.areaEnem(ano, numero)) erradas.push(`${ref} em ${disc}`);
    }
    assert.deepEqual(erradas, [], `${erradas.length} questões do ENEM na área errada`);
});

test('o resumo conta as questões de cada índice', () => {
    const { total } = JSON.parse(fs.readFileSync(new URL('resumo.json', pasta), 'utf8'));
    for (const [disc, { q }] of indices) assert.equal(total[disc], q.length, disc);
});
