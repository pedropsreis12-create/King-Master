import test from 'node:test';
import assert from 'node:assert/strict';
import '../cronograma-core.js';

const C = globalThis.KingCronogramaCore;
const nomes = ['Matemática', 'Física', 'Química', 'Biologia', 'História', 'Geografia', 'Filo/Socio', 'Linguagens', 'Redação'];
const subjects = nomes.map((subject, i) => ({ id: i + 1, subject }));
const id = nome => subjects.find(s => s.subject === nome).id;
const HOJE = '2026-12-04', SEG = '2026-11-30', PROX = '2026-12-07', PASSADA = '2026-11-23';
const novo = () => { const data = { cycleItems: subjects, studySchedule: { settings: { mode: 'adaptive', startTime: '14:00', blockMinutes: 50 }, weeks: {} } }; C.migrate(data, HOJE); return data.studySchedule; };

test('a semana-modelo pedida: 15 blocos, domingo livre, sem sobreposição', () => {
    const blocks = C.defaultTemplate(subjects);
    assert.equal(blocks.length, 15);
    const dia = d => blocks.filter(b => b.day === d).map(b => `${b.start}+${b.duration} ${nomes[b.subjectId - 1] || b.label} ${b.type}`);
    assert.deepEqual(dia(1), ['07:30+150 Matemática teoria', '10:30+150 Física teoria']);
    assert.deepEqual(dia(3), ['07:30+150 Matemática teoria', '10:30+150 Linguagens teoria', '14:30+90 Filo/Socio teoria']);
    assert.deepEqual(dia(5), ['07:30+150 Química teoria', '10:30+150 Redação teoria', '14:30+90 Revisões + questões revisao']);
    assert.deepEqual(dia(6), ['07:30+90 Geografia teoria', '09:15+90 Redação redacao']);
    assert.deepEqual(dia(7), []);
    const v = C.validate(blocks, subjects);
    assert.equal(v.ok, true);
    assert.deepEqual(v.missing, []);
});

test('migração: tira o modo adaptativo, guarda o antigo e não apaga nada', () => {
    const feito = { id: 'a', day: 1, start: '14:00', duration: 50, subjectId: 1, status: 'completed', result: { questions: 5 } };
    const pendente = { id: 'b', day: 2, start: '14:00', duration: 50, subjectId: 2, status: 'pending' };
    const velho = { id: 'c', day: 3, start: '14:00', duration: 50, subjectId: 3, status: 'pending' };
    const data = { cycleItems: subjects, studySchedule: { settings: { mode: 'adaptive', startTime: '14:00', blockMinutes: 50, subjectWeights: { 1: 2 } }, viewMode: 'load',
        weeks: { [SEG]: { key: SEG, blocks: [feito, pendente], dailyClosures: { 1: { notes: 'ok' } } }, [PASSADA]: { key: PASSADA, blocks: [velho] } } } };
    assert.equal(C.migrate(data, HOJE), 1);
    const s = data.studySchedule;
    assert.equal(s.version, 2);
    assert.equal(s.settings.mode, undefined, 'modo adaptativo saiu');
    assert.deepEqual(s.settings.subjectWeights, { 1: 2 });
    assert.equal(s.antigo.settings.blockMinutes, 50, 'configuração antiga guardada');
    assert.equal(s.antigo.viewMode, 'load');
    assert.deepEqual(s.antigo.weeks[SEG].map(b => b.id), ['b'], 'bloco pendente guardado');
    assert.deepEqual(s.weeks[PASSADA].blocks.map(b => b.id), ['c'], 'semana passada intacta');
    assert.equal(s.weeks[SEG].dailyClosures[1].notes, 'ok');
    const semana = C.week(s, SEG, HOJE);
    assert.ok(semana.blocks.some(b => b.id === 'a' && b.status === 'completed' && b.result.questions === 5), 'o que foi feito continua');
    assert.equal(semana.blocks.filter(b => b.tpl).length, 15, 'modelo aplicado');
    assert.equal(C.migrate(data, HOJE), 0, 'só migra uma vez');
});

test('o modelo vale para toda semana nova; a passada não muda', () => {
    const s = novo();
    assert.equal(C.week(s, PROX, HOJE).blocks.length, 15);
    assert.equal(C.week(s, '2027-03-01', HOJE).blocks.length, 15);
    assert.equal(C.week(s, PASSADA, HOJE).blocks.length, 0);
    assert.equal(C.week(s, SEG, HOJE).blocks.find(b => b.day === 1).start, '07:30');
});

test('editar só esta semana vira exceção; todas as semanas muda o modelo', () => {
    const s = novo();
    const seg = C.week(s, SEG, HOJE).blocks.find(b => b.day === 1 && b.subjectId === id('Física'));
    C.edit(s, { weekKey: SEG, id: seg.id, changes: { start: '11:00', duration: 120 }, scope: 'semana', today: HOJE });
    assert.equal(C.findBlock(s, SEG, seg.id, HOJE).start, '11:00');
    assert.equal(C.week(s, PROX, HOJE).blocks.find(b => b.tpl === seg.tpl).start, '10:30', 'outra semana segue o modelo');
    const prox = C.week(s, PROX, HOJE).blocks.find(b => b.tpl === seg.tpl);
    C.edit(s, { weekKey: PROX, id: prox.id, changes: { duration: 100 }, scope: 'todas', today: HOJE });
    assert.equal(s.template.blocks.find(t => t.id === seg.tpl).duration, 100);
    assert.equal(C.week(s, '2026-12-14', HOJE).blocks.find(b => b.tpl === seg.tpl).duration, 100, 'semanas futuras recebem');
    assert.equal(C.findBlock(s, SEG, seg.id, HOJE).duration, 120, 'a exceção desta semana fica');
});

test('mover, apagar, trocar matéria, copiar semana e reaplicar o modelo', () => {
    const s = novo();
    const sab = C.week(s, PROX, HOJE).blocks.find(b => b.day === 6 && b.type === 'redacao');
    C.move(s, { weekKey: PROX, id: sab.id, day: 6, start: '11:00', today: HOJE });
    assert.equal(C.findBlock(s, PROX, sab.id, HOJE).start, '11:00');
    C.remove(s, { weekKey: PROX, id: sab.id, today: HOJE });
    assert.equal(C.findBlock(s, PROX, sab.id, HOJE), undefined, 'apagado não volta na releitura');
    assert.equal(C.week(s, '2026-12-14', HOJE).blocks.length, 15);
    const r = C.swapSubject(s, { weekKey: PROX, from: id('Física'), to: id('Química'), scope: 'semana', today: HOJE });
    assert.equal(r.count, 2);
    assert.equal(C.week(s, PROX, HOJE).blocks.filter(b => b.subjectId === id('Física')).length, 0);
    const v = C.validate(C.week(s, PROX, HOJE).blocks, subjects);
    assert.deepEqual(v.missing.map(x => x.subject), ['Física'], 'avisa matéria sem bloco');
    C.copyWeek(s, { from: PROX, to: '2026-12-14', today: HOJE });
    assert.equal(C.week(s, '2026-12-14', HOJE).blocks.filter(b => b.subjectId === id('Física')).length, 0);
    C.applyTemplate(s, { weekKey: PROX, today: HOJE });
    assert.equal(C.week(s, PROX, HOJE).blocks.length, 15, 'volta ao modelo');
    assert.equal(C.week(s, PROX, HOJE).blocks.filter(b => b.subjectId === id('Física')).length, 2);
});

test('a conferência acha sobreposição e domingo', () => {
    const blocks = [{ id: 1, day: 2, start: '08:00', duration: 60, subjectId: 1 }, { id: 2, day: 2, start: '08:30', duration: 30, subjectId: 2 }, { id: 3, day: 7, start: '09:00', duration: 30, subjectId: 3 }];
    const v = C.validate(blocks, []);
    assert.equal(v.ok, false);
    assert.equal(v.overlaps.length, 1);
    assert.equal(v.sunday.length, 1);
    assert.deepEqual(C.minutesBySubject(blocks), { 1: 60, 2: 30, 3: 30 });
});

test('conta nova: o modelo entra quando as matérias chegam', () => {
    const data = { cycleItems: [], studySchedule: { weeks: {}, suggestions: [] } };
    C.migrate(data, HOJE);
    assert.equal(data.studySchedule.template.blocks.length, 0);
    data.cycleItems = subjects;
    assert.equal(C.migrate(data, HOJE), 1);
    assert.equal(data.studySchedule.template.blocks.length, 15);
    data.studySchedule.template.blocks = [];
    assert.equal(C.migrate(data, HOJE), 0, 'apagou tudo de propósito: não volta sozinho');
});

test('bloco feito não muda quando o modelo muda', () => {
    const s = novo();
    const b = C.week(s, SEG, HOJE).blocks.find(x => x.day === 2);
    C.setStatus(s, { weekKey: SEG, id: b.id, status: 'completed', today: HOJE });
    const t = s.template.blocks.find(x => x.id === b.tpl);
    t.start = '06:00';
    assert.equal(C.findBlock(s, SEG, b.id, HOJE).start, '07:30');
    assert.equal(C.week(s, PROX, HOJE).blocks.find(x => x.tpl === b.tpl).start, '06:00');
});
