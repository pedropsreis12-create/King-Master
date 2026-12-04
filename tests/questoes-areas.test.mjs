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

test('todo assunto do índice é completo ("tema.sub") e existe na árvore', () => {
    const ruins = [];
    for (const [disc, { q }] of indices) for (const [, ref, sub] of q) {
        const [t, s] = String(sub || '').split('.');
        if (!s || !A.DISCIPLINAS[disc].temas[t]?.subs[s]) ruins.push(`${disc} ${ref} "${sub}"`);
    }
    assert.deepEqual(ruins.slice(0, 10), [], `${ruins.length} assuntos cortados, vazios ou inexistentes`);
});

test('subtemaCompleto nunca devolve tema cortado e usa as etiquetas só como pista', () => {
    assert.equal(A.subtemaCompleto('historia', 'A Confederação do Equador, proclamada em 1824', "['Idade Moderna']"), 'imperio.regencia');
    assert.equal(A.subtemaCompleto('historia', 'As especiarias vinham das Índias', "['Idade Moderna', 'Idade Contemporânea']"), 'moderna.navegacoes');
    const info = {};
    assert.match(A.subtemaCompleto('historia', 'texto sem pista nenhuma', '', info), /^\w+\.\w+$/);
    assert.equal(info.geral, true);
});

test('as questões de vestibular corrigidas na conferência da amostra', () => {
    const achar = (disc, ref) => indices.find(([d]) => d === disc)[1].q.some(([f, r]) => f === 1 && r === ref);
    for (const ref of [9174, 9127, 6808]) { assert.ok(achar('historia', ref), `${ref} em história`); assert.ok(!achar('geografia', ref)); }
    assert.ok(!achar('geografia', 8123) && !achar('historia', 8123), '8123 sai do banco');
});
