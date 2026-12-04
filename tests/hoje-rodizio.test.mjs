import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../hoje-core.js';
const Core = globalThis.KingHojeCore;

const subjects = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((nome, i) => ({ id: i + 1, subject: nome, topicos: [{ id: `t${i}`, nome: `Conteúdo ${nome}` }] }));
const plano = (date, avoid = []) => Core.build({ date, subjects, isDone: () => false, avoid }).itens.map(i => i.subjectId);

test('sem cronograma, as matérias mudam conforme o dia da semana', () => {
    const semana = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map(d => plano(d).join());
    assert.deepEqual(plano('2026-11-30'), [1, 2, 3], 'segunda começa na primeira');
    assert.deepEqual(plano('2026-12-01'), [4, 5, 6], 'terça continua de onde parou');
    assert.ok(new Set(semana).size >= 6, `dias repetidos: ${semana}`);
});

test('as matérias estudadas ontem ficam para depois', () => {
    assert.deepEqual(plano('2026-12-01', [4, 5]), [6, 7, 1]);
    assert.deepEqual(plano('2026-12-01', subjects.map(s => s.id)), [4, 5, 6], 'se todas foram estudadas, segue o rodízio');
});

test('com blocos no dia, o cronograma manda e não há rodízio', () => {
    const itens = Core.build({ date: '2026-12-01', subjects, isDone: () => false, blocks: [{ id: 'b', subjectId: 7, start: '08:00', duration: 50 }] }).itens;
    assert.deepEqual(itens.map(i => i.subjectId), [7]);
});

test('a tela avisa quando a semana não tem cronograma', () => {
    const js = fs.readFileSync(new URL('../hoje.js', import.meta.url), 'utf8');
    assert.match(js, /Sem cronograma nesta semana · <button[^>]*data-hj="plan">Montar agora<\/button>/);
    assert.match(js, /generic: !weekHasSchedule\(date\), avoid: studiedOn\(shift\(date, -1\)\)/);
    assert.match(js, /action === 'plan'\) \{ showSection\('cronograma'\)/);
});
