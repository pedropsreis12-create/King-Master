// Agenda de revisão: eu escolho os dias e os minutos; o que não cabe vai para o próximo dia marcado.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../revisoes-core.js';

const Rev = globalThis.KingRevisoesCore;
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const js = ler('revisoes.js'), nuvem = ler('cloud-sync.js'), css = ler('revisoes.css');
const HOJE = '2026-12-09'; // quarta
const r = (id, due, minutes = 6, extra = {}) => ({ kind: 'review', id, key: `review-${id}`, due, minutes, ...extra });
// Só segunda (20 min) e sábado (60 min).
const SEMANA = Rev.agenda({ dias: { 0: 0, 1: 20, 2: 0, 3: 0, 4: 0, 5: 0, 6: 60 } }, 20);

test('sem agenda salva: todo dia com o limite de sempre (nada muda para quem não escolheu)', () => {
    assert.deepEqual(Rev.agenda(undefined, 20), [20, 20, 20, 20, 20, 20, 20]);
    assert.deepEqual(Rev.agenda({ dias: { 1: 0, 2: 45 } }, 15), [15, 0, 45, 15, 15, 15, 15]);
    assert.equal(Rev.weekday(HOJE), 3);
});
test('dia sem revisão empurra para o próximo dia marcado', () => {
    assert.equal(Rev.dayLimit(HOJE, SEMANA), 0);
    assert.equal(Rev.nextDay(HOJE, SEMANA), '2026-12-12');
    assert.equal(Rev.nextDay('2026-12-12', SEMANA, {}, false), '2026-12-14');
    assert.equal(Rev.nextDay(HOJE, [0, 0, 0, 0, 0, 0, 0]), null, 'sem nenhum dia marcado não trava');
    const { dates } = Rev.place([r(1, HOJE), r(2, '2026-12-08'), r(3, '2026-12-13')], { today: HOJE, week: SEMANA });
    assert.equal(dates.get('review-1'), '2026-12-12');
    assert.equal(dates.get('review-2'), '2026-12-12', 'a atrasada também vai para o próximo dia marcado');
    assert.equal(dates.get('review-3'), '2026-12-14');
});
test('passou dos minutos do dia: o excesso vai para o próximo dia marcado', () => {
    const lista = [1, 2, 3, 4].map(id => r(id, '2026-12-14', 6)); // segunda: 20 min → cabem 3
    const { dates, load } = Rev.place(lista, { today: HOJE, week: SEMANA });
    assert.equal([...dates.values()].filter(d => d === '2026-12-14').length, 3);
    assert.equal(dates.get('review-4'), '2026-12-19');
    assert.ok(load['2026-12-14'] <= 20);
    // Uma revisão maior que o dia inteiro ainda entra (não fica pulando para sempre).
    assert.equal(Rev.place([r(9, '2026-12-14', 45)], { today: HOJE, week: SEMANA }).dates.get('review-9'), '2026-12-14');
});
test('data escolhida à mão vale sempre: não é remarcada e ocupa o dia primeiro', () => {
    const lista = [r(1, '2026-12-14', 15, { manual: true }), r(2, '2026-12-14', 6), r(3, '2026-12-10', 6, { manual: true })];
    const { dates } = Rev.place(lista, { today: HOJE, week: SEMANA });
    assert.equal(dates.get('review-1'), '2026-12-14');
    assert.equal(dates.get('review-3'), '2026-12-10', 'mesmo num dia sem revisão, a data sua fica');
    assert.equal(dates.get('review-2'), '2026-12-19', 'a automática cede o lugar');
    const mudancas = Rev.redistribute(lista, { today: HOJE, week: SEMANA });
    assert.ok(mudancas.every(m => m.id !== 1 && m.id !== 3));
    assert.deepEqual(mudancas.find(m => m.id === 2), { id: 2, from: '2026-12-14', to: '2026-12-19' });
    const todoDia = Rev.agenda(undefined, 30);
    assert.deepEqual(Rev.redistribute([r(7, '2026-12-08')], { today: HOJE, week: todoDia }), [], 'atrasada que cabe hoje não vira remarcada (continua atrasada)');
});
test('próximos 7 dias: minutos, limite de cada dia, folga e excesso', () => {
    const dias = Rev.week7([1, 2, 3, 4].map(id => r(id, '2026-12-14', 6)), { today: HOJE, week: SEMANA, fit: false });
    const vao = Rev.week7([1, 2, 3, 4].map(id => r(id, '2026-12-14', 6)), { today: HOJE, week: SEMANA });
    assert.equal(vao.find(d => d.date === '2026-12-14').minutes, 18, 'na tela, o excesso já aparece empurrado');
    assert.equal(dias.length, 7);
    assert.deepEqual(dias.map(d => d.off), [true, true, true, false, true, false, true]);
    const seg = dias.find(d => d.date === '2026-12-14');
    assert.deepEqual([seg.minutes, seg.limit, seg.over, seg.count], [24, 20, true, 4]);
});
test('proposta da IA: só remarca, nunca apaga; ignora datas suas, ids inventados, dias fora das 2 semanas e dias de folga', () => {
    const itens = [{ id: 1, due: HOJE }, { id: 2, due: '2026-12-10' }, { id: 3, due: '2026-12-11', manual: true }];
    const raw = { dias: [
        { data: '2026-12-12', minutos: 25, ids: ['1', '3', '99'] },
        { data: '2026-12-13', minutos: 0, ids: ['2'] },
        { data: '2026-12-30', minutos: 30, ids: ['2'] },
        { data: '2026-12-08', ids: ['2'] },
        { data: 'amanhã', ids: ['2'] }
    ] };
    const { changes, extra } = Rev.proposal(raw, itens, { today: HOJE });
    assert.deepEqual(changes, [{ id: 1, from: HOJE, to: '2026-12-12' }]);
    assert.deepEqual(extra, { '2026-12-12': 25, '2026-12-13': 0 });
    assert.deepEqual(Rev.proposal(null, itens, { today: HOJE }), { changes: [], extra: {} });
});
test('tela: Redistribuir e Organizar ficam em Ajustes; os próximos 7 dias embaixo da fila; dia sem revisão avisa', () => {
    assert.match(js, /data-rv-home="spread"[^`]*Redistribuir/);
    assert.match(js, /data-rv-home="organize"[^`]*Organizar com IA/);
    assert.match(js, /<section class="rv-today">\$\{queue\}[\s\S]*?\$\{forecastHtml\(data\)\}/);
    assert.match(js, /Hoje não é dia de revisão/);
    assert.match(js, /return agendaOn\(\) \? Core\.dayLimit\(today\(\), week\(\), extra\(\)\) : Core\.limit\(log\(\)\.reviewMinutes\)/);
    assert.match(js, /if \(!agendaOn\(\)\) return \{ budget: options\.budget, done, doneToday: done\.count, \.\.\.Core\.build\(all, options\), forecast: Core\.forecast\(all, options\) \};/, 'sem agenda, tudo como antes');
});
test('ajustes: dias da semana com minutos; voltar ao normal; nota nova cai num dia marcado', () => {
    assert.match(js, /UI\.modal\('rvAgenda', 'Dias de revisão'/);
    assert.match(js, /data-ag-on="\$\{d\}"/);
    assert.match(js, /data-ag-min="\$\{d\}"/);
    assert.match(js, /Marque pelo menos um dia\./);
    assert.match(js, /Voltar ao normal/);
    assert.match(js, /if \(date && agendaOn\(\)\) date = Core\.nextDay\(date, week\(\), extra\(\)\) \|\| date;/);
    assert.match(js, /delete item\.dataManual;/, 'depois da nota, a próxima data é automática');
});
test('calendário de datas por conteúdo: cor diferente para o site e para você', () => {
    assert.match(js, /data-rv-home="dates"/);
    assert.match(js, /Datas de revisão: \$\{base\.assunto\}/);
    assert.match(js, /o site marcou/);
    assert.match(js, /você escolheu/);
    assert.match(css, /\.rv-cal-day\.auto \{[^}]*background: #2f6fde/);
    assert.match(css, /\.rv-cal-day\.manual \{[^}]*background: #e8590c/);
    assert.match(js, /dataManual: true/);
});
test('remarcar nunca apaga: conta antes e depois, e dá para desfazer', () => {
    const corpo = js.slice(js.indexOf('function applyMoves'), js.indexOf('function spread'));
    assert.match(corpo, /structuredClone/);
    assert.match(corpo, /Nenhuma revisão pode sumir/);
    assert.match(corpo, /mostrarDesfazer/);
    assert.match(corpo, /if \(!item \|\| item\.dataManual/, 'data sua não é remarcada');
    assert.doesNotMatch(corpo, /\.filter\(entry => !|splice/);
});
test('Organizar: Aplicar, Ajustar, Cancelar; sem IA, proposta do próprio site', () => {
    assert.match(js, /data-prop-do="apply">Aplicar/);
    assert.match(js, /Ajustar<\/button>/);
    assert.match(js, /data-close>Cancelar/);
    assert.match(js, /esta proposta foi feita pelo próprio site/);
    assert.match(nuvem, /async organizarRevisoes\(payload = \{\}\)/);
    assert.match(nuvem, /modeloOrganizarRevisoes = aiSdk\.getGenerativeModel\(firebaseAI/);
    assert.doesNotMatch(nuvem.slice(nuvem.indexOf('async organizarRevisoes')), /^.*AIza/m, 'sem chave no código');
});
test('pedido em texto sem IA: "só 10 min por dia", "sábado sem revisão", "folga no domingo"', () => {
    const datas = Array.from({ length: 14 }, (_, i) => Rev.addDays(HOJE, i));
    const p = Rev.parseRequest('semana de prova, só 10 min por dia; sábado sem revisão', datas);
    assert.equal(p['2026-12-10'], 10);
    assert.equal(p['2026-12-12'], 0, 'sábado');
    assert.equal(p['2026-12-19'], 0);
    assert.deepEqual(Rev.parseRequest('folga no domingo', datas), { '2026-12-13': 0, '2026-12-20': 0 });
    assert.deepEqual(Rev.parseRequest('', datas), {});
    assert.match(js, /data-org-ask/);
    assert.match(js, /pedido: String\(request \|\| ''\)\.trim\(\)\.slice\(0, 300\)/);
    assert.match(nuvem, /<pedido>\$\{pedido\}<\/pedido>/);
    assert.match(nuvem, /o pedido só muda dias e minutos, nunca apaga revisão/);
});
test('a IA olha a memória de cada assunto e o cronograma do dia', () => {
    assert.match(js, /memoria: memory \?\? null/);
    assert.match(js, /estudoMin: blocks/);
    assert.match(ler('hoje.js'), /window\.KingHoje = \{[^}]*blocksOf/);
});
test('datas de revisão: adicionar, mover e apagar; no caderno, na matéria e em Configurações', () => {
    for (const nome of ['function addDate', 'function moveDate', 'function removeDate']) assert.ok(js.includes(nome), nome);
    assert.match(js, /toque em outro dia para mover/);
    assert.match(js, /data-cal-do="remove">\$\{B\.ph\('trash'\)\} Apagar/);
    const apagar = js.slice(js.indexOf('function removeDate'), js.indexOf('function openDatesFor'));
    assert.match(js, /const placeholder = item => Boolean\(item\.dataManual\) && item\.origem === 'agenda-manual' && !item\.respostas\?\.length/);
    assert.match(apagar, /if \(placeholder\(item\)\)/, 'só some a revisão criada pela data e ainda não feita');
    assert.match(apagar, /else toAutomatic\(item\)/);
    assert.match(ler('materias.js'), /data-mt="dates"[^`]*Datas de revisão/);
    assert.match(ler('materias.js'), /action === 'dates'\) window\.KingRevisoes\?\.openTopicDates\(subject\.id, topic\.id\)/);
    assert.match(ler('cadernos.js'), /data-cad="datas">\$\{B\.ph\('calendar-blank'\)\} Datas de revisão/);
    assert.match(ler('cadernos.js'), /window\.KingRevisoes\?\.openTopicDates\(a\.subject\.id, a\.topic\.id\)/);
    assert.match(ler('king-settings.js'), /data-review-days>Dias de revisão/);
    assert.match(css, /\.rv-cal-day\.picked/);
});
