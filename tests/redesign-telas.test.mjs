import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../checklist-core.js';
import '../checklist-data.js';
import '../erros-core.js';
import '../review-trail-core.js';
import '../revisoes-core.js';
import '../hoje-core.js';
import '../progress-core.js';
import '../desempenho-core.js';

const { KingRevisoesCore: Rev, KingHojeCore: Hoje, KingProgressCore: P, KingDesempenhoCore: D, KingErrosCore: Err } = globalThis;
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const html = read('index.html'), script = read('script.js');

test('revisões: assunto novo 1, 3, 7; depois 18, 45 e 112; Esqueci volta para 1 dia; dominado só com dois fáceis longos', () => {
    assert.deepEqual([1, 3].map(n => Rev.next(n, 'facil').interval), [3, 7]);
    assert.deepEqual([1, 3].map(n => Rev.next(n, 'esforco').interval), [3, 7]);
    assert.deepEqual([7, 18, 45].map(n => Rev.next(n, 'facil').interval), [18, 45, 112]);
    assert.deepEqual(Rev.next(45, 'esqueci'), { interval: 1, mastered: false, weak: true });
    assert.equal(Rev.next(7, 'esforco').interval, 8);
    assert.equal(Rev.next(60, 'facil', ['facil']).mastered, true);
    assert.equal(Rev.next(60, 'facil', ['esforco']).mastered, false);
});
test('sessão do dia respeita o limite de minutos e manda a sobra para amanhã', () => {
    const list = [...Array(6)].map((_, i) => ({ key: `r${i}`, kind: 'review', due: i ? '2026-01-10' : '2026-01-08' })), q = Rev.build(list, { today: '2026-01-10', budget: 20 });
    assert.deepEqual([q.today.length, q.overflow.length, q.overdue], [3, 3, 1]);
    assert.equal(q.today[0].key, 'r0');
    assert.equal(Rev.forecast(list, { today: '2026-01-10', budget: 20 })[1].count, 3);
    assert.equal(Rev.build(list, { today: '2026-01-10', budget: 5 }).today.length, 1);
});
test('dia cheio passa para o vizinho e nunca antes de amanhã', () => {
    assert.equal(Rev.level('2026-01-11', { '2026-01-11': 30, '2026-01-12': 5 }, 20, '2026-01-10'), '2026-01-12');
    assert.equal(Rev.level('2026-01-11', { '2026-01-11': 3 }, 20, '2026-01-10'), '2026-01-11');
});
test('hoje: o plano segue o cronograma e fecha por tempo estudado', () => {
    const subjects = [{ id: 1, subject: 'Física', topicos: [{ id: 'a', nome: 'MU', ok: 1 }, { id: 'b', nome: 'MUV' }] }], plan = Hoje.build({ date: '2026-01-10', blocks: [{ id: 'x', subjectId: 1, start: '08:00', duration: 40 }], subjects, isDone: t => t.ok });
    assert.deepEqual([plan.itens[0].topicId, plan.itens[0].min], ['b', 40]);
    assert.equal(Hoje.done(plan.itens[0], [{ topicId: 'b', tempoSegundos: 1920 }]), true);
    assert.equal(Hoje.done(plan.itens[0], [{ topicId: 'b', tempoSegundos: 600 }]), false);
});
const e = (date, subject, seconds, extra = {}) => ({ date, subject, topic: 'T', seconds, type: 'teoria', questions: 0, hits: 0, ...extra });
test('desempenho: semana compara com o mesmo trecho da anterior', () => {
    const r = D.range('semana', '2026-12-02'), s = D.studied([e('2026-12-01', 'Física', 3600), e('2026-11-24', 'Física', 1800), e('2026-11-28', 'Física', 9999)], r);
    assert.deepEqual([r.from, r.end, r.before.from, r.before.to], ['2026-11-30', '2026-12-06', '2026-11-23', '2026-11-25']);
    assert.deepEqual([s.seconds, s.before, s.diff, s.subjects[0].diff], [3600, 1800, 1800, 1800]);
});
test('desempenho: mês curto não invade o mês atual e tudo não tem comparação', () => {
    assert.deepEqual(D.range('mes', '2026-03-31').before, { from: '2026-02-01', to: '2026-02-28' });
    assert.equal(D.columns([], D.range('mes', '2026-03-31'), 'mes').length, 31);
    const r = D.range('tudo', '2026-12-02', '2026-10-20');
    assert.equal(r.before, null);
    assert.deepEqual(D.columns([e('2026-10-25', 'Física', 60)], r, 'tudo').map(c => c.seconds), [60, 0, 0]);
});
test('desempenho: acerto por matéria, por conteúdo e evolução por semana', () => {
    const list = [e('2026-12-01', 'Física', 0, { questions: 10, hits: 4 }), e('2026-12-01', 'Biologia', 0, { questions: 10, hits: 9 }), e('2026-11-24', 'Física', 0, { questions: 10, hits: 5 })], s = D.right(list, D.range('semana', '2026-12-02'));
    assert.deepEqual([s.pct, s.diff, s.subjects.map(x => x.pct), s.topics[0].subject], [65, 15, [90, 40], 'Física']);
    assert.deepEqual(D.evolution(list, '2026-12-02').map(x => x.pct), [50, 65]);
});
test('desempenho: fraqueza junta acerto e força da memória e ignora quem não tem dado', () => {
    const rows = D.weak([{ id: 'a', questions: 10, pct: 30, memory: 40, flag: false }, { id: 'b', questions: 2, pct: 0, memory: null, flag: false }, { id: 'c', questions: 0, pct: null, memory: 80, flag: false }]);
    assert.deepEqual(rows.map(r => [r.id, r.score]), [['a', 65], ['c', 20]]);
});
test('XP vem de progresso real, inclusive erro superado, e nunca do cronômetro', () => {
    const c = P.counts({ historyItems: [{ acertos: 3, tempoSegundos: 99999 }], cadernoErrosItems: [{ status: 'dominado' }, {}] }, () => false, Err.won);
    assert.deepEqual([c.questao, c.erro, c.superado], [3, 2, 1]);
    assert.equal(P.total(c), 3 * 10 + 2 * 5 + 30);
    assert.equal(P.level(300).level, 2);
});
test('sequência: domingo e sábado sem estudo não quebram', () => {
    const helpers = script.slice(script.indexOf('function dataLocalISO('), script.indexOf('function reconciliarHistoricoComMateriasAtuais()')), from = script.indexOf('function obterDiasDeEstudo()'), run = script.slice(from, script.indexOf('const formatarNumero', from));
    const at = (today, days) => { class Fake extends Date { constructor(...a) { super(...(a.length ? a : [`${today}T12:00:00`])); } } const ctx = { Date: Fake, Map, Set, Number, String, appData: { historyItems: days.map(d => ({ dataISO: d, tempoSegundos: 2400 })) } }; return vm.runInNewContext(`${helpers}\n${run}\ncalcularSequenciaAtual()`, ctx); };
    assert.equal(at('2026-10-28', ['2026-10-26', '2026-10-27']), 2);
    assert.equal(at('2026-11-01', ['2026-10-30']), 1);
});
test('telas antigas saíram e as novas estão no lugar', () => {
    for (const id of ['hojeRoot', 'revisoesRoot', 'mapaRoot', 'errosRoot', 'desempenhoRoot', 'perfilRoot']) assert.match(html, new RegExp(`id="${id}"`));
    assert.doesNotMatch(html, /Liga Bronze|1\.000\.000 XP|xpTestPanel|reviewTrailIntervals|weeklyChart|streak-row/);
    assert.doesNotMatch(script, /KingRankV2|XP_LAB/);
    for (const file of ['today.js', 'metas.js', 'review-queue.js', 'profile-overhaul.js', 'rank-system-v2.js', 'study-insights.js', 'progress.js']) assert.equal(fs.existsSync(new URL(`../${file}`, import.meta.url)), false, file);
});
test('dados antigos continuam guardados: metas, hábitos, ranking e metas antigas aparecem no Perfil', () => {
    assert.doesNotMatch(script, /delete appData\.(metas|rankV2|habits|personalSpaces|agendaItems)/);
    assert.match(read('perfil.js'), /Metas antigas/);
});
test('todo arquivo carregado existe, está no cache offline e na montagem', () => {
    const sw = read('sw.js'), vite = read('vite.config.js');
    for (const [, file] of html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))/g)) {
        assert.ok(fs.existsSync(new URL(`../${file}`, import.meta.url)), file);
        if (file !== 'firebase-config.js') assert.match(sw, new RegExp(`'\\./${file.replace('.', '\\.')}'`), file);
    }
    for (const file of ['desempenho.js', 'perfil.js', 'hoje.js', 'revisoes.js', 'erros.js']) assert.match(vite, new RegExp(`'${file.replace('.', '\\.')}'`));
});
test('nenhuma chave nova de IA no código', () => {
    for (const file of fs.readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.js'))) assert.doesNotMatch(read(file), /sk-ant-|api\.anthropic\.com/, file);
});
