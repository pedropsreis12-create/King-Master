import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../cronograma-core.js';
import '../cronograma-flex-core.js';

const C = globalThis.KingCronogramaCore, F = globalThis.KingFlexCore;
const nomes = ['Matemática', 'Física', 'Química', 'Biologia', 'História', 'Geografia', 'Filo/Socio', 'Linguagens', 'Redação'];
const subjects = nomes.map((subject, i) => ({ id: i + 1, subject }));
const HOJE = '2026-12-04', SEG = '2026-11-30', PROX = '2026-12-07';
const novo = () => { const data = { cycleItems: subjects, studySchedule: { weeks: {} } }; C.migrate(data, HOJE); return data.studySchedule; };
const estudo = (w, d) => w.days[d].filter(x => !F.isAtividade(x)).reduce((n, x) => n + x.duration, 0);
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8');

test('trocar de modo não perde nada: a semana-modelo com horário fica intacta', () => {
    const s = novo();
    C.edit(s, { weekKey: PROX, id: `${PROX}-m1`, changes: { start: '08:00' }, scope: 'semana', today: HOJE });
    const modelo = JSON.stringify(s.template), semana = JSON.stringify(C.week(s, PROX, HOJE));
    F.ensure(s);
    assert.equal(s.mode, 'horario', 'quem já usa continua no modo com horário');
    assert.equal(F.setMode(s, 'flexivel').ok, true);
    F.add(s, { weekKey: PROX, day: 2, item: { kind: 'materia', subjectId: 3, duration: 90 }, today: HOJE });
    const flex = JSON.stringify(s.flex);
    F.setMode(s, 'horario');
    assert.equal(JSON.stringify(s.template), modelo);
    assert.equal(JSON.stringify(C.week(s, PROX, HOJE)), semana);
    F.setMode(s, 'flexivel');
    assert.equal(JSON.stringify(s.flex), flex, 'os blocos flexíveis voltam iguais');
    assert.equal(F.setMode(s, 'outro').ok, false);
    // A migração do cronograma não mexe nos campos novos.
    const data = { cycleItems: subjects, studySchedule: s };
    assert.equal(C.migrate(data, HOJE), 0);
    assert.equal(data.studySchedule.mode, 'flexivel');
    assert.equal(JSON.stringify(data.studySchedule.flex), flex);
});

test('metas: começam pela semana-modelo atual e podem ser editadas', () => {
    const s = F.ensure(novo());
    assert.equal(s.flex.metas[1], 300, 'Matemática: 2h30 na segunda + 2h30 na quarta = 5 h');
    assert.equal(s.flex.metas[9], 150 + 90, 'Redação: teoria 2h30 + prática 1h30');
    assert.equal(s.flex.metas[''], undefined, 'o bloco sem matéria (revisões) não vira meta');
    assert.equal(F.setMeta(s, 1, 360).ok, true);
    assert.equal(s.flex.metas[1], 360);
    F.setMeta(s, 2, 0);
    assert.equal(s.flex.metas[2], undefined, 'meta zero sai da lista');
    assert.equal(F.setMeta(s, 1, 2000).ok, false, 'até 30 h por semana');
    F.ensure(s);
    assert.equal(s.flex.metas[1], 360, 'abrir de novo não sobrescreve a meta editada');
});

test('distribuir pela semana: até 5 h por dia de segunda a sexta, 3 h no sábado, domingo livre', () => {
    const r = F.distribuir({ 1: 300, 2: 300, 3: 300, 4: 240, 5: 150 });
    const dia = d => r.dias[d].reduce((n, p) => n + p.duration, 0);
    for (const d of [1, 2, 3, 4, 5]) assert.ok(dia(d) <= 300, `dia ${d}: ${dia(d)} min`);
    assert.ok(dia(6) <= 180);
    assert.equal(dia(7), 0);
    const total = Object.values(r.dias).flat().reduce((n, p) => n + p.duration, 0) + Object.values(r.sobra).reduce((a, b) => a + b, 0);
    assert.equal(total, 1290, 'nada some: o que não coube aparece em "sobra"');
    for (const d of [1, 2, 3, 4, 5, 6]) assert.equal(new Set(r.dias[d].map(p => p.subjectId)).size, r.dias[d].length, 'a mesma matéria não se repete no dia');
    assert.ok(r.dias[1].every(p => p.duration <= 150), 'pedaços de até 2h30');
    // Meta maior que a semana: sobra é avisada.
    const muito = F.distribuir({ 1: 1800, 2: 1800 });
    assert.ok(Object.values(muito.sobra).reduce((a, b) => a + b, 0) > 0);
    assert.equal(Object.values(muito.dias).flat().reduce((n, p) => n + p.duration, 0), 5 * 300 + 180);
});

test('semana flexível nova: distribui as metas de hoje em diante e mantém as atividades', () => {
    const s = F.ensure(novo());
    F.setMode(s, 'flexivel');
    const w = F.week(s, SEG, HOJE); // HOJE é sexta (dia 5)
    for (const d of [1, 2, 3, 4]) assert.equal(estudo(w, d), 0, 'dias que já passaram não recebem blocos novos');
    assert.ok(estudo(w, 5) > 0 && estudo(w, 5) <= 300);
    assert.ok(estudo(w, 6) <= 180);
    assert.equal(estudo(w, 7), 0);
    F.add(s, { weekKey: SEG, day: 6, item: { kind: 'atividade', atividade: 'academia', duration: 60 }, today: HOJE });
    const r = F.rebuild(s, { weekKey: SEG, today: HOJE, studied: {} });
    assert.equal(r.ok, true);
    assert.ok(F.week(s, SEG, HOJE).days[6].some(x => x.atividade === 'academia'), 'distribuir de novo não apaga a academia');
    // A próxima semana repete as atividades da última semana montada.
    assert.ok(F.week(s, PROX, HOJE).days[6].some(x => x.atividade === 'academia'));
    assert.equal(F.rebuild(s, { weekKey: '2026-11-23', today: HOJE }).ok, false, 'semana passada não muda');
});

test('o cronômetro desconta do bloco e da meta; o que faltou passa para outro dia com um toque', () => {
    const s = F.ensure(novo());
    s.flex.metas = { 1: 300, 2: 150 };
    const w = s.flex.weeks[SEG] = { key: SEG, days: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] } };
    const a = F.add(s, { weekKey: SEG, day: 3, item: { kind: 'materia', subjectId: 1, duration: 150 }, today: HOJE }).item;
    const b = F.add(s, { weekKey: SEG, day: 3, item: { kind: 'materia', subjectId: 2, duration: 150 }, today: HOJE }).item;
    const c = F.add(s, { weekKey: SEG, day: 5, item: { kind: 'materia', subjectId: 1, duration: 150 }, today: HOJE }).item;
    const historico = [
        { subjectId: 1, dataISO: '2026-12-02', tempoSegundos: 110 * 60 },
        { materia: 'física', dataISO: '2026-12-02', tempoSegundos: 170 * 60 },
        { subjectId: 1, dataISO: '2026-12-04', tempoSegundos: 30 * 60 },
        { subjectId: 1, dataISO: '2026-11-29', tempoSegundos: 999 * 60 },
    ];
    const studied = F.studiedFromHistory(historico, subjects, SEG, h => h.dataISO);
    assert.deepEqual(studied, { 3: { 1: 110, 2: 170 }, 5: { 1: 30 } }, 'domingo da semana passada não entra');
    const p = F.progress(w, studied, { today: HOJE, metas: s.flex.metas });
    assert.deepEqual(p.itens[a.id], { feito: 110, falta: 40, estado: 'faltou' });
    assert.deepEqual(p.itens[b.id], { feito: 150, falta: 0, estado: 'feito' });
    assert.deepEqual(p.itens[c.id], { feito: 30, falta: 120, estado: 'parcial' });
    assert.deepEqual(p.extras[3], { 2: 20 }, 'estudou 20 min a mais de Física');
    assert.deepEqual(p.metas[1], { meta: 300, feito: 140 }, 'Matemática 2h20 de 5h esta semana');
    const r = F.carry(s, { weekKey: SEG, id: a.id, falta: 40, today: HOJE });
    assert.equal(r.ok, true);
    assert.equal(r.day, 5, 'vai para hoje (o primeiro dia de hoje em diante com espaço)');
    assert.equal(w.days[3].find(x => x.id === a.id).duration, 110, 'o bloco fica com o que foi feito');
    assert.equal(w.days[5].at(-1).duration, 40);
    assert.equal(w.days[5].at(-1).vemDe, '2026-12-02');
    const total = Object.values(w.days).flat().filter(x => String(x.subjectId) === '1').reduce((n, x) => n + x.duration, 0);
    assert.equal(total, 300, 'o tempo de Matemática na semana continua o mesmo');
});

test('arrastar: muda a ordem no dia e passa para outro dia', () => {
    const s = F.ensure(novo());
    s.flex.weeks[PROX] = { key: PROX, days: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] } };
    const x = F.add(s, { weekKey: PROX, day: 1, item: { kind: 'materia', subjectId: 1, duration: 150 }, today: HOJE }).item;
    const y = F.add(s, { weekKey: PROX, day: 1, item: { kind: 'materia', subjectId: 2, duration: 150 }, today: HOJE }).item;
    F.move(s, { weekKey: PROX, id: y.id, day: 1, index: 0, today: HOJE });
    assert.deepEqual(s.flex.weeks[PROX].days[1].map(i => i.id), [y.id, x.id]);
    F.move(s, { weekKey: PROX, id: x.id, day: 4, index: 0, today: HOJE });
    assert.deepEqual(s.flex.weeks[PROX].days[1].map(i => i.id), [y.id]);
    assert.deepEqual(s.flex.weeks[PROX].days[4].map(i => i.id), [x.id]);
    assert.equal(F.remove(s, { weekKey: PROX, id: y.id, today: HOJE }).ok, true);
});

test('atividades nunca contam como estudo, meta nem Foguinho', () => {
    assert.deepEqual(F.ATIVIDADES.map(a => a.nome), ['Academia', 'Tarefas de casa', 'Escola', 'Refeição', 'Descanso', 'Sono', 'Banho', 'Transporte', 'Leitura livre', 'Lazer', 'Igreja', 'Compromisso']);
    for (const a of F.ATIVIDADES) assert.ok(fs.existsSync(new URL(`../assets/icones/${a.icone}.png`, import.meta.url)), `falta o ícone ${a.icone}`);
    for (const g of F.GALERIA) assert.ok(fs.existsSync(new URL(`../assets/icones/${g.icone}.png`, import.meta.url)), `falta o ícone ${g.icone}`);
    // Com horário: atividade ocupa a grade, mas não entra em minutos por matéria nem conta domingo como estudo.
    const s = novo();
    C.add(s, { weekKey: PROX, block: { day: 1, start: '18:00', duration: 90, atividade: 'academia' }, scope: 'semana', today: HOJE });
    C.add(s, { weekKey: PROX, block: { day: 7, start: '09:00', duration: 120, atividade: 'igreja' }, scope: 'semana', today: HOJE });
    const blocks = C.week(s, PROX, HOJE).blocks;
    const academia = blocks.find(b => b.atividade === 'academia');
    assert.equal(academia.subjectId, '');
    assert.equal(C.minutesBySubject(blocks)[''], 90, 'só o bloco de revisões (sem matéria) conta; as atividades não');
    assert.equal(C.validate(blocks, subjects).sunday.length, 0, 'igreja no domingo não é "domingo ocupado"');
    // Trocar a atividade por matéria apaga a marca de atividade.
    C.edit(s, { weekKey: PROX, id: academia.id, changes: { subjectId: 1, atividade: '' }, scope: 'semana', today: HOJE });
    assert.equal(C.week(s, PROX, HOJE).blocks.find(b => b.id === academia.id).atividade, undefined);
    // Flexível: atividade fora da meta e do tempo estudado.
    const f = F.ensure(novo());
    f.flex.weeks[PROX] = { key: PROX, days: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] } };
    F.add(f, { weekKey: PROX, day: 1, item: { kind: 'atividade', atividade: 'escola', duration: 300 }, today: HOJE });
    F.add(f, { weekKey: PROX, day: 1, item: { kind: 'materia', subjectId: 1, duration: 60 }, today: HOJE });
    assert.deepEqual(F.plannedBySubject(f.flex.weeks[PROX]), { 1: 60 });
    const atv = f.flex.weeks[PROX].days[1][0];
    F.edit(f, { weekKey: PROX, id: atv.id, changes: { done: true }, today: HOJE });
    const p = F.progress(f.flex.weeks[PROX], {}, { today: HOJE, metas: { 1: 60 } });
    assert.equal(p.itens[atv.id].estado, 'feito');
    assert.deepEqual(p.semana, {}, 'concluir a atividade não soma estudo');
    const hoje = F.dayBlocks(f, '2026-12-07', {}, HOJE);
    assert.equal(hoje.filter(b => !b.atividade).length, 1);
    assert.ok(hoje.every(b => b.start === ''), 'no modo flexível a tela Hoje não mostra horário');
    // A tela Hoje tira as atividades do plano de estudo (que alimenta metas e Foguinho).
    assert.match(ler('hoje.js'), /const blocksOf = date => dayAll\(date\)\.filter\(block => !block\.atividade\)/);
});

test('atividade própria: nome, cor e ícone da galeria com busca por nome', () => {
    const s = F.ensure(novo());
    assert.equal(F.criarAtividade(s, { nome: '  ' }).ok, false);
    const r = F.criarAtividade(s, { nome: 'Inglês no curso', icone: 'headphone', cor: '#4fb3c8' });
    assert.equal(r.ok, true);
    assert.equal(F.atividade(s, r.atividade.id).nome, 'Inglês no curso');
    assert.equal(F.criarAtividade(s, { nome: 'X', icone: '../../segredo', cor: 'red' }).atividade.icone, 'star', 'ícone fora da galeria não entra');
    assert.deepEqual(F.buscarIcones('musica').map(g => g.icone), ['musical-notes', 'headphone', 'guitar', 'drum']);
    assert.ok(F.buscarIcones('CACHORRO').some(g => g.icone === 'dog-face'), 'busca sem acento e sem maiúscula');
    assert.equal(F.buscarIcones('').length, F.GALERIA.length);
});

test('tela: botão de modo no topo, micro-animação só com transform/opacity e respeitando reduzir movimento', () => {
    const js = ler('cronograma.js'), css = ler('cronograma.css');
    assert.match(js, /data-cr="mode"/);
    assert.match(js, /Distribuir pela semana/);
    // Cada meta em um card: nome em cima, tempo e barra embaixo, reposição em selo à parte.
    assert.match(js, /class="cr-mtop">[^\n]*<b class="qg-sp">[^\n]*class="cr-mbot"><small>\$\{hm\(f\)\} de [^<]*<\/small><span class="qg-bar">/);
    assert.match(js, /<em>\+\$\{hm\(repo\[s\.id\]\)\} reposição<\/em>/);
    assert.doesNotMatch(js, /inclui \$\{hm\(repo/);
    const folha = fs.readFileSync(new URL('../cronograma.css', import.meta.url), 'utf8');
    assert.doesNotMatch(folha, /\.cr-mrow small \{[^}]*nowrap/);
    assert.match(folha, /\.cr-meta \{[^}]*overflow: hidden/);
    assert.match(folha, /\.cr-meta \.qg-bar \{ display: block; \}/);
    assert.match(js, /Passar para outro dia/);
    const anim = css.match(/@keyframes atv-pop \{[^\n]+/)[0];
    assert.doesNotMatch(anim.replace(/transform|opacity|scale|rotate|\d|%|[{}():;.,\s-]|deg|keyframes|atv|pop|@/g, ''), /./, 'só transform');
    assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.pop[^}]+animation: atv-fade/);
    assert.match(ler('index.html'), /cronograma-flex-core\.js/);
    assert.match(ler('sw.js'), /cronograma-flex-core\.js/);
    assert.doesNotMatch(ler('cronograma-flex-core.js'), /AIza|sk-ant-/, 'nenhuma chave no código');
});
