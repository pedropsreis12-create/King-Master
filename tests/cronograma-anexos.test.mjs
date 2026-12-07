import test from 'node:test';
import assert from 'node:assert/strict';
import '../cronograma-core.js';
import '../cronograma-flex-core.js';

const C = globalThis.KingCronogramaCore, F = globalThis.KingFlexCore;
const HOJE = '2026-12-07', SEG = '2026-12-07';
// Química com 2 conteúdos; Física com 1. "feito" vem do checklist.
const materias = () => [
    { id: 3, subject: 'Química', topicos: [
        { id: 'q1', nome: 'Propriedades da Matéria', itens: [{ id: 'q1.1', nome: 'Substâncias', feito: true }, { id: 'q1.2', nome: 'Estados Físicos', feito: false }, { id: 'q1.3', nome: 'Misturas', feito: false }] },
        { id: 'q2', nome: 'Estequiometria', itens: [{ id: 'q2.1', nome: 'Mol', feito: false }, { id: 'q2.2', nome: 'Massa molar', feito: false }, { id: 'q2.3', nome: 'Rendimento', feito: false }] }] },
    { id: 2, subject: 'Física', topicos: [{ id: 'f1', nome: 'Cinemática I', itens: [{ id: 'f1.1', nome: 'Velocidade média', feito: false }, { id: 'f1.2', nome: 'MRU', feito: false }] }] },
];
const ctxDe = subjects => ({ subjects, itemsOf: t => t.itens });
const novo = () => { const s = { mode: 'flexivel', flex: { metas: {}, weeks: {} } }; F.ensure(s); return s; };
const bloco = (s, day, subjectId, duration = 60) => F.add(s, { weekKey: SEG, day, item: { kind: 'materia', subjectId, duration }, today: HOJE }).item;
const achar = (s, id) => [1, 2, 3, 4, 5, 6, 7].flatMap(d => F.week(s, SEG, HOJE).days[d]).find(x => x.id === id);

test('anexar: vários assuntos de conteúdos diferentes, material e nota curta', () => {
    const s = novo(), b = bloco(s, 1, 3);
    const r = F.anexar(s, { weekKey: SEG, id: b.id, today: HOJE, conteudos: [{ topicId: 'q1', assuntos: ['q1.2', 'q1.3'] }, { topicId: 'q2', assuntos: ['q2.1'] }, { topicId: 'q1', assuntos: ['q1.2'] }],
        material: { tipo: 'pdf', titulo: 'Apostila', url: 'https://exemplo.com/a.pdf', pagina: '42' }, nota: 'x'.repeat(300) });
    assert.equal(r.ok, true);
    const x = achar(s, b.id);
    assert.deepEqual(x.conteudos, [{ topicId: 'q1', assuntos: ['q1.2', 'q1.3'] }, { topicId: 'q2', assuntos: ['q2.1'] }], 'junta repetidos');
    assert.equal(x.anexo, 'manual');
    assert.deepEqual(x.material, { tipo: 'pdf', titulo: 'Apostila', url: 'https://exemplo.com/a.pdf', pagina: 42 });
    assert.equal(x.nota.length, F.NOTA_MAX);
    // Link perigoso não entra; anexo vazio some.
    F.anexar(s, { weekKey: SEG, id: b.id, today: HOJE, material: { tipo: 'link', url: 'javascript:alert(1)' }, conteudos: [], nota: '' });
    assert.equal(achar(s, b.id).material, undefined);
    assert.equal(achar(s, b.id).conteudos, undefined);
    assert.equal(achar(s, b.id).nota, undefined);
});

test('trocar a matéria do bloco tira os assuntos da matéria antiga; salvar a mesma matéria mantém', () => {
    const s = novo(), b = bloco(s, 1, 3);
    F.anexar(s, { weekKey: SEG, id: b.id, today: HOJE, conteudos: [{ topicId: 'q2', assuntos: ['q2.1'] }] });
    F.edit(s, { weekKey: SEG, id: b.id, today: HOJE, changes: { subjectId: 3, duration: 90 } });
    assert.equal(achar(s, b.id).conteudos.length, 1);
    F.edit(s, { weekKey: SEG, id: b.id, today: HOJE, changes: { subjectId: 2 } });
    assert.equal(achar(s, b.id).conteudos, undefined);
});

test('sugestão do próximo: primeiro assunto não feito, pulando o que já está em outro bloco', () => {
    const s = novo(), ctx = ctxDe(materias()), a = bloco(s, 1, 3), b = bloco(s, 2, 3);
    assert.deepEqual(F.proximo(s, { weekKey: SEG, id: a.id, today: HOJE, ctx }), { topicId: 'q1', topicNome: 'Propriedades da Matéria', itemId: 'q1.2', itemNome: 'Estados Físicos' });
    F.anexar(s, { weekKey: SEG, id: a.id, today: HOJE, conteudos: [{ topicId: 'q1', assuntos: ['q1.2'] }] });
    assert.equal(F.proximo(s, { weekKey: SEG, id: b.id, today: HOJE, ctx }).itemId, 'q1.3');
    // O próprio bloco não conta como "usado".
    assert.equal(F.proximo(s, { weekKey: SEG, id: a.id, today: HOJE, ctx }).itemId, 'q1.2');
});

test('sobra para outro dia leva só os assuntos que faltam', () => {
    const subjects = materias(), ctx = ctxDe(subjects), s = novo(), b = bloco(s, 1, 3, 90);
    F.anexar(s, { weekKey: SEG, id: b.id, today: HOJE, conteudos: [{ topicId: 'q1', assuntos: ['q1.2', 'q1.3'] }, { topicId: 'q2', assuntos: ['q2.1'] }], material: { tipo: 'aula', titulo: 'Aula 3', url: 'https://v.com/3' } });
    subjects[0].topicos[0].itens[1].feito = true; // Estados Físicos foi estudado
    const r = F.carry(s, { weekKey: SEG, id: b.id, falta: 45, today: HOJE, ctx });
    assert.equal(r.ok, true);
    assert.deepEqual(r.item.conteudos, [{ topicId: 'q1', assuntos: ['q1.3'] }, { topicId: 'q2', assuntos: ['q2.1'] }]);
    assert.equal(r.item.material.titulo, 'Aula 3', 'o material vai junto');
    assert.deepEqual(achar(s, b.id).conteudos, [{ topicId: 'q1', assuntos: ['q1.2'] }], 'o bloco de origem fica com o que foi feito');
    // Bloco sem anexo continua igual a antes.
    const c = bloco(s, 2, 2, 60), r2 = F.carry(s, { weekKey: SEG, id: c.id, falta: 30, today: HOJE, ctx });
    assert.equal(r2.item.conteudos, undefined);
});

test('distribuir pela semana não apaga anexos manuais e sugere os próximos sem repetir', () => {
    const ctx = ctxDe(materias()), s = novo();
    s.flex.metas = { 3: 240, 2: 120 };
    const fixo = bloco(s, 2, 3, 60);
    F.anexar(s, { weekKey: SEG, id: fixo.id, today: HOJE, conteudos: [{ topicId: 'q2', assuntos: ['q2.3'] }] });
    const r = F.rebuild(s, { weekKey: SEG, today: HOJE, ctx });
    assert.equal(r.ok, true);
    const w = F.week(s, SEG, HOJE), todos = [1, 2, 3, 4, 5, 6, 7].flatMap(d => w.days[d]).filter(x => !F.isAtividade(x));
    const kept = todos.find(x => x.id === fixo.id);
    assert.ok(kept, 'o bloco com anexo manual continua');
    assert.deepEqual(kept.conteudos, [{ topicId: 'q2', assuntos: ['q2.3'] }]);
    assert.equal(todos.filter(x => String(x.subjectId) === '3').reduce((n, x) => n + x.duration, 0), 240, 'a meta conta o bloco mantido');
    const vistos = todos.flatMap(x => (x.conteudos || []).flatMap(c => c.assuntos.map(a => `${c.topicId}|${a}`)));
    assert.equal(new Set(vistos).size, vistos.length, 'nenhum assunto repetido na semana');
    assert.ok(!vistos.includes('q1|q1.1'), 'assunto feito não é sugerido');
    const quimica = todos.filter(x => String(x.subjectId) === '3' && x.anexo === 'auto').sort((a, b) => a.id < b.id ? -1 : 1);
    assert.ok(quimica.length && quimica.every(x => x.conteudos.length === 1), 'cada bloco automático pega um conteúdo');
    assert.equal(vistos[0] === 'q1|q1.2' || vistos.includes('q1|q1.2'), true, 'começa pelo próximo do checklist');
    // Rodar de novo refaz só os automáticos; o manual continua igual.
    F.rebuild(s, { weekKey: SEG, today: HOJE, ctx });
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7].flatMap(d => F.week(s, SEG, HOJE).days[d]).find(x => x.id === fixo.id).conteudos, [{ topicId: 'q2', assuntos: ['q2.3'] }]);
});

test('preencher a semana: prévia não muda nada; aplicar anexa só nos blocos vazios', () => {
    const ctx = ctxDe(materias()), s = novo();
    const a = bloco(s, 1, 3, 60), b = bloco(s, 3, 3, 30), c = bloco(s, 4, 2, 60), d = bloco(s, 5, 3, 60);
    F.anexar(s, { weekKey: SEG, id: d.id, today: HOJE, conteudos: [{ topicId: 'q2', assuntos: ['q2.1'] }] });
    const antes = JSON.stringify(s);
    const previa = F.preencher(s, { weekKey: SEG, today: HOJE, ctx });
    assert.equal(JSON.stringify(s), antes, 'prévia não muda nada');
    assert.deepEqual(previa.itens.map(x => [x.id, x.topicNome, x.assuntos]), [[a.id, 'Propriedades da Matéria', ['Estados Físicos', 'Misturas']], [b.id, 'Estequiometria', ['Massa molar']], [c.id, 'Cinemática I', ['Velocidade média', 'MRU']]]);
    F.preencher(s, { weekKey: SEG, today: HOJE, ctx, aplicar: true });
    assert.deepEqual(achar(s, b.id).conteudos, [{ topicId: 'q2', assuntos: ['q2.2'] }]);
    assert.deepEqual(achar(s, d.id).conteudos, [{ topicId: 'q2', assuntos: ['q2.1'] }], 'anexo manual fica como estava');
    assert.equal(F.preencher(s, { weekKey: '2026-11-30', today: HOJE, ctx }).ok, false, 'semana passada não muda');
});

test('migração: blocos antigos ficam sem anexo e nada se perde; lixo vira campo limpo', () => {
    const s = { mode: 'flexivel', flex: { metas: { 3: 60 }, weeks: { [SEG]: { key: SEG, days: { 1: [{ id: 'f1', kind: 'materia', subjectId: 3, duration: 60 }, { id: 'f2', kind: 'materia', subjectId: 3, duration: 30, conteudos: 'lixo', material: { url: 'ftp://x' }, nota: 5 }, { id: 'a1', kind: 'atividade', atividade: 'academia', duration: 60 }] } } } } };
    F.ensure(s);
    const dia = s.flex.weeks[SEG].days[1];
    assert.deepEqual(dia[0], { id: 'f1', kind: 'materia', subjectId: 3, duration: 60 });
    assert.deepEqual(dia[1], { id: 'f2', kind: 'materia', subjectId: 3, duration: 30, nota: '5' });
    assert.deepEqual(dia[2], { id: 'a1', kind: 'atividade', atividade: 'academia', duration: 60 });
    // Nome antigo "itemId" para o conteúdo é aceito.
    assert.deepEqual(F.limparConteudos([{ itemId: 'q1', assuntos: ['q1.2'] }]), [{ topicId: 'q1', assuntos: ['q1.2'] }]);
});

test('Hoje recebe os anexos do bloco e o foco começa no primeiro assunto que falta', () => {
    const subjects = materias(), ctx = ctxDe(subjects), s = novo(), b = bloco(s, 1, 3);
    F.anexar(s, { weekKey: SEG, id: b.id, today: HOJE, conteudos: [{ topicId: 'q1', assuntos: ['q1.1', 'q1.2'] }], nota: 'fazer exercícios' });
    const [hoje] = F.dayBlocks(s, HOJE, {}, HOJE);
    assert.deepEqual(hoje.conteudos, [{ topicId: 'q1', assuntos: ['q1.1', 'q1.2'] }]);
    assert.equal(hoje.nota, 'fazer exercícios');
    assert.deepEqual(F.foco(achar(s, b.id), ctx), { topicId: 'q1', itemId: 'q1.2' }, 'Substâncias já foi feito');
});

test('IA: "quinta, Física: Cinemática I" e "anexa o próximo conteúdo em todos os blocos"', async () => {
    await import('../cronograma-ia.js');
    const IA = globalThis.KingCronogramaIa, subjects = materias(), s = novo();
    assert.ok(IA.TOOLS.includes('anexar_conteudo') && IA.TOOLS.includes('preencher_semana'));
    const fis = bloco(s, 4, 2, 60), qui = bloco(s, 1, 3, 60), qui2 = bloco(s, 2, 3, 30);
    // Prévia não muda o original.
    const antes = JSON.stringify(s), p = IA.preview(s, subjects, [{ name: 'anexar_conteudo', args: { dia: 'quinta', materia: 'Física', conteudo: 'Cinemática I' } }], HOJE);
    assert.equal(p.ok, true); assert.equal(p.flex, true);
    assert.match(p.messages[0], /Quinta, Física: Cinemática I \(2 assuntos\)/);
    assert.equal(JSON.stringify(s), antes);
    assert.equal(IA.apply(s, subjects, 'anexar_conteudo', { dia: 'quinta', materia: 'Física', conteudo: 'Cinemática I', assuntos: ['MRU'] }, HOJE).ok, true);
    assert.deepEqual(achar(s, fis.id).conteudos, [{ topicId: 'f1', assuntos: ['f1.2'] }]);
    assert.equal(achar(s, fis.id).anexo, 'manual');
    // Erros claros.
    assert.match(IA.apply(s, subjects, 'anexar_conteudo', { dia: 'sexta', materia: 'Física', conteudo: 'Cinemática I' }, HOJE).message, /Não há bloco de Física/);
    assert.match(IA.apply(s, subjects, 'anexar_conteudo', { dia: 'quinta', materia: 'Física', conteudo: 'Óptica' }, HOJE).message, /Não achei o conteúdo/);
    // Preencher todos os vazios.
    const r = IA.apply(s, subjects, 'preencher_semana', {}, HOJE);
    assert.equal(r.ok, true);
    assert.deepEqual(achar(s, qui.id).conteudos, [{ topicId: 'q1', assuntos: ['q1.2', 'q1.3'] }]);
    assert.deepEqual(achar(s, qui2.id).conteudos, [{ topicId: 'q2', assuntos: ['q2.1'] }]);
    assert.deepEqual(achar(s, fis.id).conteudos, [{ topicId: 'f1', assuntos: ['f1.2'] }], 'o manual não muda');
    assert.equal(IA.apply(s, subjects, 'preencher_semana', {}, HOJE).ok, false, 'nada mais para preencher');
    // Modo com horário: recusa com explicação.
    assert.match(IA.apply({ mode: 'horario' }, subjects, 'preencher_semana', {}, HOJE).message, /modo Flexível/);
    // Contexto mostra o conteúdo dos blocos.
    const c = IA.context(s, subjects, HOJE);
    assert.equal(c.modo, 'flexível');
    assert.ok(c.blocos.some(b => b.conteudo === 'Cinemática I (1)'));
});

test('telas: tocar no bloco abre Anexar conteúdo; Hoje e cronômetro usam os assuntos anexados', async () => {
    const fs = await import('node:fs');
    const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8');
    const cr = ler('cronograma.js'), es = ler('estudo.js'), hj = ler('hoje.js'), ai = ler('ai-assistant.js'), cs = ler('cloud-sync.js');
    assert.match(cr, /'Anexar conteúdo'/);
    assert.match(cr, /Próximo do checklist/);
    assert.match(cr, /Preencher a semana com o checklist/);
    assert.match(cr, /openBlock\(d\.id\)/, 'tocar no bloco abre a tela de anexar');
    assert.match(cr, /F\.rebuild\(S\(\), \{[^}]*ctx: ctx\(\)/, 'Distribuir sugere pelo checklist');
    assert.match(cr, /F\.carry\(S\(\), \{[^}]*ctx: ctx\(\)/, 'a sobra leva os assuntos');
    assert.match(cr, /Abrir material/); assert.match(cr, /Abrir caderno/);
    assert.match(es, /Deste bloco/);
    assert.match(hj, /withAnexos/); assert.match(hj, /Abrir material/);
    assert.match(ai, /'anexar_conteudo', 'preencher_semana'/);
    assert.match(cs, /name: 'anexar_conteudo'/); assert.match(cs, /name: 'preencher_semana'/);
});
