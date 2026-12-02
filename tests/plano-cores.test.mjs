import test from 'node:test';
import assert from 'node:assert/strict';
import '../error-quick-core.js';
import '../checklist-core.js';
import '../checklist-data.js';
import '../questoes-assuntos.js';
import '../trainer-core.js';
import '../today-core.js';
import '../progress-core.js';
const { KingErrorQuickCore: Err, KingChecklistCore: Check, KingChecklistText: text, KingTrainerCore: Train, KingTodayCore: Today, KingProgressCore: Prog } = globalThis;
let n = 0;
const makeId = Object.assign(p => `${p}-${++n}`, { number: () => ++n });

test('erro rápido: cinco causas e pendência só enquanto falta completar', () => {
    assert.deepEqual(Err.CAUSES.map(([, label]) => label), ['Conteúdo', 'Interpretação', 'Cálculo', 'Atenção', 'Tempo']);
    assert.equal(Err.incomplete({ pendente: true, materia: Err.NO_SUBJECT, assunto: Err.NO_TOPIC }), true);
});
test('checklist pronto: ordem, chaves do banco válidas e mescla sem apagar', () => {
    const list = Check.parse(text), D = globalThis.KingQuestoesAssuntos.DISCIPLINAS;
    assert.equal(list.length, 13);
    for (const s of list) for (const c of s.contents) for (const k of c.banks) { const [d, t, x] = k.split('.'); assert.ok(D[d]?.temas[t]?.subs[x], k); }
    const mine = [{ id: 1, subject: 'Matemática', topicos: [{ id: 'm', nome: 'Meu assunto', nivelDominio: 3 }] }];
    Check.merge(mine, list, makeId);
    const total = Check.progress(mine).total;
    assert.deepEqual(Check.merge(mine, list, makeId), { subjects: 0, contents: 0, topics: 0 });
    assert.equal(Check.progress(mine).total, total);
    assert.equal(mine[0].topicos.at(-1).nome, 'Meu assunto');
});
test('checklist colado com tópicos em linhas próprias', () => {
    const [s] = Check.parse('# Física\nCinemática\n- MU\n- MUV\nDinâmica');
    assert.deepEqual(s.contents.map(c => [c.name, c.topics.length]), [['Cinemática', 2], ['Dinâmica', 0]]);
});
test('portão dos 70%: só conclui com 5 questões e 70%, e o dominado exige isso', () => {
    const t = {};
    assert.equal(Check.verify(t, 4, 4), null);
    assert.equal(Check.verify(t, 10, 6).approved, false);
    assert.equal(Check.canMaster(t), false);
    assert.equal(Check.verify(t, 10, 7).first, true);
    assert.equal(Check.status(t), 'concluido');
    Check.verify(t, 10, 2);
    assert.equal(Check.done(t), true);
    assert.deepEqual(Check.split(100, 3), [34, 33, 33]);
});
test('treino: inéditas antes, mistura 40/40/20 e intercalação', () => {
    const pool = Array.from({ length: 60 }, (_, i) => ({ id: `q${i}`, dif: i % 3 + 1, disc: i % 2 ? 'a' : 'b' }));
    const list = Train.pick(pool, { count: 10 });
    assert.deepEqual([1, 2, 3].map(d => list.filter(q => q.dif === d).length), [4, 4, 2]);
    const answered = Object.fromEntries(pool.slice(0, 55).map((q, i) => [q.id, { em: i }]));
    const next = Train.pick(pool, { count: 7, answered }).map(q => q.id);
    assert.equal(new Set(next).size, 7);
    assert.ok(pool.slice(55).every(q => next.includes(q.id)));
    const mixed = Train.pick(pool, { count: 10, interleave: true, useMix: false });
    assert.equal(mixed.length, 10);
    assert.deepEqual([Train.diagnose(4, 5), Train.diagnose(3, 5)], [true, false]);
});
test('importação de prova descarta incompletas e não inventa gabarito', () => {
    const q = { number: '1', stem: 'Enunciado completo aqui', choices: ['a) um', 'b) dois', 'c) três', 'd) quatro'], answer: '' };
    const [one, ...rest] = Train.exam({ questions: [q, q, { ...q, number: '2', choices: ['x'] }] });
    assert.equal(rest.length, 0);
    assert.equal(one.correct, -1);
    assert.equal(one.choices[0], 'um');
    assert.equal(Train.exam({ questions: [{ ...q, answer: 'E' }] })[0].correct, -1);
});
test('plano do dia: pendências primeiro, depois cronograma com o próximo conteúdo', () => {
    const subjects = [{ id: 1, subject: 'A', topicos: [{ id: 'x', nome: 'X', ok: true }, { id: 'y', nome: 'Y' }] }, { id: 2, subject: 'B', topicos: [{ id: 'z', nome: 'Z' }] }];
    const plan = Today.build({ date: '2026-12-03', subjects, isDone: t => t.ok, carried: [{ subjectId: 2, topicId: 'z', nome: 'Z', date: '2026-12-02' }], blocks: [{ id: 9, subjectId: 1, start: '08:00', duration: 60 }] });
    assert.deepEqual(plan.itens.map(i => [i.topicId, i.min, i.vemDe || '']), [['z', 50, '2026-12-02'], ['y', 60, '']]);
    assert.equal(Today.pending(plan, [{ topicId: 'y', tempoSegundos: 3000 }]).length, 1);
    assert.equal(Today.build({ date: 'd', subjects, isDone: t => t.ok }).itens.length, 2);
});
test('XP não vem do tempo e os níveis são alcançáveis', () => {
    const data = { historyItems: [{ tempoSegundos: 999999, acertos: 3 }], cadernoErrosItems: [{ historicoRevisoes: [{}] }], revisoesItems: [], queueClears: [{ id: '2026-12-01' }], cycleItems: [{ topicos: [{ ok: true }] }], simuladosItems: [{}] };
    assert.equal(Prog.total(Prog.counts(data, t => t.ok)), 30 + 5 + 15 + 30 + 200 + 300);
    assert.deepEqual([Prog.level(0).level, Prog.level(299).level, Prog.level(300).level], [1, 1, 2]);
});
test('semana compara o mesmo trecho da anterior; conquista exige 7 dias seguidos', () => {
    const e = (date, seconds) => ({ date, seconds, questions: 0, hits: 0 });
    const w = Prog.week([e('2026-12-02', 100), e('2026-11-25', 50), e('2026-11-28', 900)], '2026-12-02');
    assert.equal(w.before.seconds, 50);
    assert.equal(w.arrows.seconds, 'up');
    assert.equal(Prog.consecutive(['2026-11-30', '2026-12-01', '2026-12-03']), 2);
    assert.equal(Prog.achievements({ count: { conteudo: 1, simulado: 0 }, questions: 100, clears: [], essay: 820 }).filter(a => a.done).length, 3);
});
