// Modo flexível: a meta semanal manda, não o dia. Trocar, Limpar dia, reposição (até 30%) e análises.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../cronograma-core.js';
import '../cronograma-flex-core.js';

const F = globalThis.KingFlexCore, C = globalThis.KingCronogramaCore;
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const hoje = ler('hoje.js'), crono = ler('cronograma.js'), dp = ler('desempenho.js');
const SEG = '2026-12-07', QUA = '2026-12-09';
const novo = (metas = { 1: 300, 2: 120 }) => ({ mode: 'flexivel', flex: { metas: { ...metas } } });
const estudo = w => Object.fromEntries(Object.entries(w.days).map(([d, l]) => [d, l.filter(x => !F.isAtividade(x)).reduce((n, x) => n + x.duration, 0)]));
const daMateria = (w, id) => Object.values(w.days).flat().filter(x => String(x.subjectId) === String(id)).reduce((n, x) => n + x.duration, 0);

test('trocar bloco: o tempo conta na matéria que eu realmente estudei', () => {
    const subjects = [{ id: 1, subject: 'Matemática' }, { id: 2, subject: 'Física' }];
    // O bloco era de Matemática, mas troquei e estudei Física: o histórico grava Física.
    const history = [{ subjectId: 2, materia: 'Física', tempoSegundos: 3600, data: QUA }];
    const studied = F.studiedFromHistory(history, subjects, SEG, h => h.data);
    assert.deepEqual(studied, { 3: { 2: 60 } });
    const a = F.analiseSemana(novo(), SEG, studied);
    assert.equal(a.linhas.find(l => l.id === '2').feito, 60);
    assert.equal(a.linhas.find(l => l.id === '1').feito, 0);
    assert.equal(F.analiseSemana(novo(), SEG, { 3: { 2: 200, 9: 50 } }).feitoMetas, 120, 'passar da meta ou estudar matéria sem meta não infla a conta da meta');
    assert.match(hoje, /data-hj="swap"/);
    assert.match(hoje, /Outro assunto de/);
    assert.match(hoje, /Outra matéria/);
    assert.match(hoje, /O tempo conta na meta da matéria que você realmente estudar\./);
    assert.match(hoje, /changes: \{ subjectId: s\.id, conteudos: \[\] \}/, 'o bloco do cronograma também troca');
});
test('o que não fiz não vira pendência: volta como sugestão em outro dia enquanto a meta não for batida', () => {
    assert.match(hoje, /function carriedInto\(date\) \{\n        if \(flexOn\(\)\) return \[\];/);
    const sch = novo({ 1: 300 }), w = F.week(sch, SEG, QUA);
    // Simula: segunda tinha 120 min de Matemática e foi tudo; depois apaga os de hoje em diante (não fez nada até aqui).
    for (const d of [3, 4, 5, 6, 7]) w.days[d] = [];
    const r = F.ressugerir(sch, { weekKey: SEG, today: QUA, studied: {} });
    assert.equal(r.added.reduce((n, x) => n + x.duration, 0), 300, 'a meta inteira volta para os dias que vêm');
    assert.ok(r.added.every(x => x.volta));
    assert.ok([1, 2].every(d => !w.days[d].some(x => x.volta)), 'nunca em dia que já passou');
    // Meta batida: nada volta.
    const sch2 = novo({ 1: 120 }), w2 = F.week(sch2, SEG, QUA);
    for (const d of [3, 4, 5, 6, 7]) w2.days[d] = [];
    assert.equal(F.ressugerir(sch2, { weekKey: SEG, today: QUA, studied: { 1: { 1: 130 } } }).added.length, 0);
});
test('limpar dia devolve o tempo para a semana (vai para os outros dias) e o dia limpo não recebe nada', () => {
    const sch = novo(), w = F.week(sch, SEG, QUA), antes = daMateria(w, 1) + daMateria(w, 2);
    const dia = Number(Object.entries(estudo(w)).find(([d, min]) => Number(d) >= 3 && min > 0)[0]);
    const r = F.limparDia(sch, { weekKey: SEG, day: dia, today: QUA });
    assert.equal(r.ok, true);
    assert.ok(r.minutos > 0);
    assert.equal(estudo(w)[dia], 0);
    assert.equal(daMateria(w, 1) + daMateria(w, 2), antes, 'o total da semana continua o mesmo');
    assert.deepEqual(w.limpos, [dia]);
    F.rebuild(sch, { weekKey: SEG, today: QUA });
    assert.equal(estudo(w)[dia], 0, 'Distribuir de novo também respeita o dia limpo');
    assert.equal(F.limparDia(sch, { weekKey: SEG, day: 1, today: QUA }).ok, false, 'dia que já passou não');
    assert.match(hoje, /UI\.modal\('hjClear', 'Limpar o dia\?'/);
    assert.match(hoje, /mostrarDesfazer\(`Dia limpo:/);
    assert.match(crono, /data-cr="clear"/);
    assert.match(crono, /UI\.modal\('crClear'/);
    assert.match(crono, /mostrarDesfazer\(`Dia limpo:/);
});
test('reposição: sobe pela falta até no máximo 30% da meta normal; o resto é perdoado; acima da meta não dá crédito', () => {
    const sch = novo({ 1: 300, 2: 120, 3: 60 });
    F.week(sch, SEG, SEG);
    const f = F.fecharSemana(sch, { weekKey: SEG, studied: { 1: { 1: 100 }, 2: { 2: 200 }, 3: { 3: 40 } } });
    assert.deepEqual(f.materias['1'], { meta: 300, feito: 100, falta: 200, reposicao: 90, perdoado: 110, acima: 0, bateu: false });
    assert.equal(f.materias['3'].reposicao, 15, 'faltou 20, mas o teto é 30% de 60 = 18 → 15 (passo de 15 min)');
    assert.deepEqual(f.materias['2'], { meta: 120, feito: 200, falta: 0, reposicao: 0, perdoado: 0, acima: 80, bateu: true });
    const prox = C.addDays(SEG, 7);
    assert.deepEqual(F.metasDaSemana(sch, prox), { 1: 390, 2: 120, 3: 75 }, 'Física acima da meta não reduz a próxima');
    assert.equal(F.REPOSICAO_MAX, 0.3);
    // Reposição não acumula sem fim: o teto é sempre sobre a meta NORMAL.
    F.week(sch, prox, prox);
    const g = F.fecharSemana(sch, { weekKey: prox, studied: {} });
    assert.equal(g.materias['1'].meta, 390);
    assert.equal(g.materias['1'].reposicao, 90);
    assert.equal(g.materias['1'].perdoado, 300);
});
test('fechamento da semana: só quando a semana anterior foi montada no Flexível; uma vez só; põe a reposição nos dias que vêm', () => {
    const sch = novo({ 1: 300 }), proxima = C.addDays(SEG, 7);
    assert.equal(F.fecharPendentes(sch, { today: proxima, studiedOf: () => ({}) }), null, 'sem semana anterior montada, não cobra nada');
    F.week(sch, SEG, SEG);
    F.week(sch, proxima, proxima);
    const antes = daMateria(sch.flex.weeks[proxima], 1);
    const r = F.fecharPendentes(sch, { today: proxima, studiedOf: key => key === SEG ? { 1: { 1: 60 } } : {} });
    assert.equal(r.weekKey, SEG);
    assert.equal(r.materias['1'].reposicao, 90);
    assert.equal(daMateria(sch.flex.weeks[proxima], 1), antes + 90, 'a reposição já aparece nos blocos');
    assert.equal(F.fecharPendentes(sch, { today: proxima, studiedOf: () => ({}) }), null, 'não fecha duas vezes');
    assert.match(hoje, /faltaram \$\{hm\(m\.falta \* 60\)\}/);
    assert.match(hoje, /KingAutoBackup\?\.snapshot\?\.\('antes-de-fechar-semana'\)/, 'cópia antes de mexer');
});
test('análise mensal: semanas lado a lado, % de semanas com meta batida, horas, assuntos e resumo de 3 linhas', () => {
    const sch = novo({ 1: 120, 2: 60 }), semanas = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'];
    semanas.forEach(k => F.week(sch, k, k));
    const studied = { '2026-11-30': { 1: { 1: 130, 2: 10 } }, '2026-12-07': { 1: { 1: 120, 2: 30 } }, '2026-12-14': { 1: { 1: 150 } }, '2026-12-21': { 1: { 1: 60, 2: 70 } } };
    const m = F.analiseMes(sch, { mes: '2026-12', studiedOf: k => studied[k] || {}, assuntos: 7, nomes: { 1: 'Matemática', 2: 'Física' }, today: '2026-12-26' });
    assert.deepEqual(m.semanas.map(s => s.weekKey), semanas, 'semana que começa no fim do mês anterior também entra');
    const mat = m.materias.find(r => r.id === '1'), fis = m.materias.find(r => r.id === '2');
    assert.deepEqual([mat.batidas, mat.semanas, mat.pct], [3, 4, 75]);
    assert.deepEqual([fis.batidas, fis.semanas, fis.pct], [1, 4, 25]);
    assert.equal(m.minutos, 570);
    assert.equal(m.resumo.length, 3);
    assert.match(m.resumo[0], /^Foi bem: Matemática/);
    assert.match(m.resumo[1], /^Ficou para trás: Física/);
    assert.match(m.resumo[2], /^Ajustar: /);
    assert.match(dp, /Bati as metas da semana\?/);
    assert.match(dp, /Como foi o mês\?/);
    assert.match(dp, /Semanas lado a lado/);
    assert.match(dp, /acima da meta/);
});
