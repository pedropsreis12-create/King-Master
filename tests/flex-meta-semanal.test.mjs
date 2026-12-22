// Modo flexível: a meta semanal manda, não o dia. Trocar, Limpar dia e análises. Sem reposição: o que não foi estudado não é empurrado.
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
test('o que não fiz não volta: nada é empurrado para outro dia nem para a próxima semana', () => {
    assert.doesNotMatch(hoje, /carriedInto|ressugerir|fecharPendentes|reposicaoHtml/);
    assert.equal(F.ressugerir, undefined);
    assert.equal(F.carry, undefined);
    assert.equal(F.fecharSemana, undefined);
    assert.equal(F.fecharPendentes, undefined);
    assert.equal(F.REPOSICAO_MAX, undefined);
    // Estado antigo de reposição é apagado e não sobe a meta da semana.
    const sch = novo({ 1: 300, 2: 120 });
    sch.flex.reposicao = { [C.addDays(SEG, 7)]: { 1: 90 } };
    sch.flex.avisoReposicao = SEG;
    sch.flex.fechadas = { [SEG]: { materias: {} } };
    assert.deepEqual(F.metasDaSemana(sch, C.addDays(SEG, 7)), { 1: 300, 2: 120 });
    assert.equal(sch.flex.reposicao, undefined);
    assert.equal(sch.flex.avisoReposicao, undefined);
    assert.equal(sch.flex.fechadas, undefined);
    // Blocos já empurrados para uma semana futura saem; os normais ficam.
    const futura = '2099-01-05';
    sch.flex.weeks[futura] = { key: futura, days: { 1: [{ id: 'a', kind: 'materia', subjectId: 1, duration: 60, volta: true }, { id: 'b', kind: 'materia', subjectId: 1, duration: 60, vemDe: SEG }, { id: 'c', kind: 'materia', subjectId: 1, duration: 60 }], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] } };
    F.ensure(sch);
    assert.deepEqual(sch.flex.weeks[futura].days[1].map(x => x.id), ['c']);
    assert.doesNotMatch(crono, /(?<!sob)reposição|Passar para outro dia|volta como sugestão/);
    assert.doesNotMatch(dp, /reposi|repõe|perdoado/);
});
test('limpar dia tira os blocos sem passar o tempo para os outros dias', () => {
    const sch = novo(), w = F.week(sch, SEG, QUA), antes = daMateria(w, 1) + daMateria(w, 2);
    const dia = Number(Object.entries(estudo(w)).find(([d, min]) => Number(d) >= 3 && min > 0)[0]);
    const r = F.limparDia(sch, { weekKey: SEG, day: dia, today: QUA });
    assert.equal(r.ok, true);
    assert.ok(r.minutos > 0);
    assert.equal(estudo(w)[dia], 0);
    assert.equal(daMateria(w, 1) + daMateria(w, 2), antes - r.minutos, 'o tempo limpo não vai para outros dias');
    assert.deepEqual(r.espalhados, []);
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
test('análise da semana: meta normal, sem reposição nem perdão', () => {
    const sch = novo({ 1: 300, 2: 120, 3: 60 });
    const a = F.analiseSemana(sch, SEG, { 1: { 1: 100 }, 2: { 2: 200 }, 3: { 3: 40 } });
    assert.deepEqual(a.linhas.find(l => l.id === '1'), { id: '1', meta: 300, feito: 100, falta: 200, acima: 0, bateu: false });
    assert.deepEqual(a.linhas.find(l => l.id === '2'), { id: '2', meta: 120, feito: 200, falta: 0, acima: 80, bateu: true });
    assert.deepEqual(F.metasDaSemana(sch, C.addDays(SEG, 7)), { 1: 300, 2: 120, 3: 60 }, 'a falta não entra na próxima semana');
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
