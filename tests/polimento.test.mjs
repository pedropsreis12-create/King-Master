import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../hoje-core.js';

const Hoje = globalThis.KingHojeCore, read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const subjects = ['Física', 'História', 'Biologia'].map((subject, i) => ({ id: i + 1, subject, topicos: [{ id: 't' + i, nome: 'T' + i }, { id: 'u' + i, nome: 'U' + i }] }));
const build = (blocks, generic) => Hoje.build({ date: '2026-12-03', blocks, subjects, generic, isDone: () => false }).itens;

test('hoje: usa os blocos do cronograma com os horários deles', () => {
    const list = build([[1, '07:30', 150], [2, '10:30', 150], [3, '14:30', 90]].map(([subjectId, start, duration], i) => ({ id: i, subjectId, start, duration })), false);
    assert.deepEqual(list.map(x => [x.subjectId, x.inicio, x.min]), [[1, '07:30', 150], [2, '10:30', 150], [3, '14:30', 90]]);
});
test('hoje: com cronograma, dia sem bloco fica livre; sem cronograma, sugere', () => {
    assert.equal(build([], false).length, 0);
    assert.equal(build([], true).length, 3);
});
test('hoje: bloco concluído no cronograma aparece feito', () => {
    assert.equal(build([{ id: 1, subjectId: 1, start: '07:30', duration: 60, status: 'completed' }], false)[0].estado, 'feito');
});
test('banco: cópia local antes da internet, aviso com pular, índice guardado', () => {
    const bank = read('questoes-banco.js'), screen = read('questoes.js');
    assert.ok(bank.indexOf('await lerCopia(e.id)') < bank.indexOf('await buscarConteudo(e)'));
    assert.match(bank, /indexedDB\.open\('king-questoes'/);
    assert.match(screen, /Pular para a próxima/);
    assert.match(read('sw.js'), /king-dados/);
});
test('matérias: cartões fechados e lembrados; aviso vazio não aparece', () => {
    assert.match(read('materias.js'), /qg_materias_abertos/);
    assert.match(read('base.css'), /\.toast-notification \{[^}]*visibility: hidden/);
});
test('estilos: um arquivo base e um por área', () => {
    const files = fs.readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.css')).sort(), linked = [...read('index.html').matchAll(/href="([\w-]+\.css)/g)].map(m => m[1]);
    assert.equal(files.length, 13);
    assert.deepEqual([...linked].sort(), files);
    assert.equal(linked[0], 'base.css');
});
