import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../cronograma-core.js';
import '../cronograma-ia.js';

const C = globalThis.KingCronogramaCore, IA = globalThis.KingCronogramaIa;
const nomes = ['Matemática', 'Física', 'Química', 'Biologia', 'História', 'Geografia', 'Filo/Socio', 'Linguagens', 'Redação'];
const subjects = nomes.map((subject, i) => ({ id: i + 1, subject }));
const HOJE = '2026-12-04', SEG = '2026-11-30', PROX = '2026-12-07';
const novo = () => { const data = { cycleItems: subjects, studySchedule: { weeks: {} } }; C.migrate(data, HOJE); return data.studySchedule; };

test('editar_bloco e mover_bloco acham o bloco pelo dia e horário, com escopo', () => {
    const s = novo();
    const r = IA.apply(s, subjects, 'editar_bloco', { dia: 'segunda', inicio: '10:30', duracao: 120, escopo: 'esta semana' }, HOJE);
    assert.equal(r.ok, true, r.message);
    assert.equal(C.week(s, SEG, HOJE).blocks.find(b => b.day === 1 && b.start === '10:30').duration, 120);
    assert.equal(C.week(s, PROX, HOJE).blocks.find(b => b.day === 1 && b.start === '10:30').duration, 150, 'só esta semana');
    const m = IA.apply(s, subjects, 'mover_bloco', { dia: 'sábado', materia: 'Geografia', novo_dia: 'sexta', novo_inicio: '16:30', escopo: 'todas' }, HOJE);
    assert.equal(m.ok, true, m.message);
    assert.ok(C.week(s, '2026-12-14', HOJE).blocks.some(b => b.day === 5 && b.start === '16:30' && b.subjectId === 6), 'modelo mudou');
    assert.equal(IA.apply(s, subjects, 'editar_bloco', { dia: 'quarta', duracao: 60 }, HOJE).ok, false, 'três blocos na quarta: pede o horário');
});

test('trocar_materia, copiar_semana e aplicar_semana_modelo', () => {
    const s = novo();
    assert.equal(IA.apply(s, subjects, 'trocar_materia', { de: 'Física', para: 'Química', semana: 'próxima' }, HOJE).ok, true);
    assert.equal(C.week(s, PROX, HOJE).blocks.filter(b => b.subjectId === 2).length, 0);
    assert.equal(IA.apply(s, subjects, 'copiar_semana', { de: 'próxima', para: '2026-12-16' }, HOJE).ok, true);
    assert.equal(C.week(s, '2026-12-14', HOJE).blocks.filter(b => b.subjectId === 2).length, 0);
    assert.equal(IA.apply(s, subjects, 'aplicar_semana_modelo', { semana: '2026-12-14' }, HOJE).ok, true);
    assert.equal(C.week(s, '2026-12-14', HOJE).blocks.filter(b => b.subjectId === 2).length, 2);
});

test('prévia: não muda o original, destaca os alterados e barra sobreposição, domingo e avisa matéria sem bloco', () => {
    const s = novo(), antes = JSON.stringify(s);
    const p = IA.preview(s, subjects, [{ name: 'editar_bloco', args: { dia: 'terça', inicio: '07:30', novo_inicio: '08:00' } }], HOJE);
    assert.equal(p.ok, true);
    assert.equal(JSON.stringify(s), antes, 'a prévia não mexe no cronograma');
    assert.equal(p.changed.size, 1);
    const sobre = IA.preview(s, subjects, [{ name: 'editar_bloco', args: { dia: 'terça', inicio: '07:30', duracao: 240 } }], HOJE);
    assert.equal(sobre.ok, false);
    assert.match(sobre.error, /sobrepõem/);
    const dom = IA.preview(s, subjects, [{ name: 'mover_bloco', args: { dia: 'sábado', inicio: '07:30', novo_dia: 'domingo' } }], HOJE);
    assert.match(dom.error, /domingo é livre/);
    const falta = IA.preview(s, subjects, [{ name: 'trocar_materia', args: { de: 'História', para: 'Geografia' } }], HOJE);
    assert.equal(falta.ok, true);
    assert.deepEqual(falta.warnings, ['História fica sem bloco na semana.']);
});

test('a IA conhece as ferramentas novas e não diz mais que não monta horários', () => {
    const cloud = fs.readFileSync(new URL('../cloud-sync.js', import.meta.url), 'utf8');
    const ai = fs.readFileSync(new URL('../ai-assistant.js', import.meta.url), 'utf8');
    for (const name of IA.TOOLS) assert.ok(cloud.includes(`name: '${name}'`), name);
    assert.ok(!/n[ãa]o monta hor[áa]rios/i.test(cloud + ai));
    assert.ok(ai.includes('KingCronogramaIa'));
});
