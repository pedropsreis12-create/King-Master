// Revisão em 3 etapas, selo "Pronto", minutos do dia e datas escolhidas à mão.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../revisoes-core.js';
import '../cadernos-core.js';

const Rev = globalThis.KingRevisoesCore, Cad = globalThis.KingCadernosCore;
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const js = ler('revisoes.js'), script = ler('script.js');
const banco = (n, fonte) => Array.from({ length: n }, (_, i) => ({ id: `${fonte}-${i}`, fonte }));
const rankOf = q => ({ enem: 0, vest: 1, ia: 3 })[q.fonte];

test('questões: de 5 a 8 conforme os minutos do dia', () => {
    assert.deepEqual([15, 20, 30, 45, 60, 120].map(Rev.questionCount), [5, 5, 6, 7, 8, 8]);
    assert.equal(Rev.quizMinutes(5), 13);
});
test('questões: ENEM primeiro, depois vestibulares; nunca vistas antes das já feitas', () => {
    const pool = [...banco(10, 'ia'), ...banco(10, 'vest'), ...banco(3, 'enem')], out = Rev.pickQuestions(pool, { count: 6, rankOf });
    assert.deepEqual(out.map(q => q.fonte), ['enem', 'enem', 'enem', 'vest', 'vest', 'vest']);
    const visto = Rev.pickQuestions([...banco(5, 'enem'), ...banco(5, 'vest')], { count: 5, rankOf, answered: Object.fromEntries(banco(5, 'enem').map(q => [q.id, { ok: true, em: 1 }])) });
    assert.ok(visto.every(q => q.fonte === 'vest'));
});
test('questões: não repete as das últimas revisões, nem quando o assunto tem poucas', () => {
    const pool = banco(30, 'enem'), log = [0, 6, 12].map(i => ({ ids: pool.slice(i, i + 6).map(q => q.id) }));
    for (let i = 0; i < 20; i++) assert.ok(Rev.pickQuestions(pool, { count: 6, log }).every(q => Number(q.id.split('-')[1]) >= 18));
    const poucas = banco(8, 'enem'), ultima = [{ ids: poucas.slice(0, 5).map(q => q.id) }];
    assert.deepEqual(Rev.pickQuestions(poucas, { count: 5, log: ultima }).map(q => q.id).sort(), ['enem-5', 'enem-6', 'enem-7']);
});

const rev = (topic, certas, total = 5, novas = total) => Rev.registerQuiz(topic, Array.from({ length: total }, (_, i) => ({ id: `q${Math.random()}`, ok: i < certas, nova: i < novas })), Date.now());
test('Pronto: 75% em questões novas, em 2 revisões seguidas; sai abaixo de 60%', () => {
    const t = {};
    assert.equal(rev(t, 4), ''); assert.equal(Rev.isReady(t), false);
    assert.equal(rev(t, 4), 'ganhou'); assert.equal(Rev.isReady(t), true);
    assert.equal(rev(t, 3), '', '60% ainda segura o selo');
    assert.equal(rev(t, 2), 'perdeu'); assert.equal(Rev.isReady(t), false);
    assert.equal(rev(t, 5), '', 'recomeça a contagem'); assert.equal(rev(t, 5), 'ganhou');
});
test('Pronto: uma revisão fraca no meio zera; questões já vistas não contam', () => {
    const t = {};
    rev(t, 5); rev(t, 3); assert.equal(rev(t, 5), ''); assert.equal(rev(t, 5), 'ganhou');
    const velho = {};
    for (let i = 0; i < 4; i++) assert.equal(rev(velho, 5, 5, 0), '');
    assert.equal(Rev.isReady(velho), false);
});
test('Pronto: o registro guarda só as últimas revisões e a contagem por matéria fecha', () => {
    const t = {}; for (let i = 0; i < 30; i++) rev(t, 5);
    assert.equal(t.revisoesQuestoes.length, Rev.QUIZ.KEEP);
    const c = Rev.readyCount([{ id: 1, subject: 'Biologia', topicos: [t, {}] }, { id: 2, subject: 'Física', topicos: [{}] }, { id: 3, subject: 'Vazia', topicos: [] }]);
    assert.deepEqual([c.ready, c.total, c.rows.length], [1, 3, 2]);
});

test('limite do dia: com mais questões cabem menos conteúdos, e o limite não estoura', () => {
    const e = (id, minutes, extra = {}) => ({ id, kind: 'review', subjectId: String(id), due: '2026-12-10', minutes, ...extra }), opts = { today: '2026-12-10', budget: 30, spent: 0 };
    assert.equal(Rev.build([1, 2, 3, 4, 5].map(i => e(i, 6)), opts).today.length, 5);
    assert.equal(Rev.build([1, 2, 3, 4, 5].map(i => e(i, 15)), opts).today.length, 2);
    assert.equal(Rev.build([e(1, 13)], { ...opts, budget: 10 }).today.length, 1, 'dia vazio: pelo menos uma');
    assert.equal(Rev.build([e(1, 13)], { ...opts, budget: 20, spent: 13 }).today.length, 0, 'já estudou: não passa do limite');
    const cheio = Rev.build([e(1, 15), e(2, 15), e(3, 15, { manual: true })], opts);
    assert.ok(cheio.today.some(x => x.id === 3), 'data escolhida à mão fica no dia');
});

test('muitos erros acumulados não tiram a vaga do conteúdo', () => {
    const erros = Array.from({ length: 20 }, (_, i) => ({ id: `e${i}`, kind: 'error', subjectId: 'x', due: '2026-12-01', minutes: 4, weight: 1 }));
    const dia = Rev.build([...erros, { id: 'c', kind: 'review', subjectId: 'y', due: '2026-12-10', minutes: 17, weight: 0 }], { today: '2026-12-10', budget: 40, spent: 0 });
    assert.ok(dia.today.some(x => x.id === 'c'));
    assert.ok(dia.minutes <= 40);
});
test('questão reportada não entra na nota', () => {
    assert.match(js, /c\.answers = c\.answers\.filter\(answer => !reported\(answer\.id\)\);/);
});

test('intervalos meus: aceita "1, 3, 7, 15, 30" e limpa o que não serve', () => {
    assert.deepEqual(Rev.parseIntervals('1, 3, 7, 15, 30'), [1, 3, 7, 15, 30]);
    assert.deepEqual(Rev.parseIntervals('7 3 3 0 999 x'), [3, 7]);
    assert.deepEqual(Rev.parseIntervals(''), []);
    assert.deepEqual(Rev.INTERVAL_PRESETS[0], [1, 3, 7, 15, 30]);
});
test('manual sempre vence: a data escolhida não passa por regra automática', () => {
    assert.match(js, /function dueOf\(item\) \{\n\s*if \(item\.dataManual\) return item\.dataAlvo;/);
    assert.match(script, /if \(!espelho\.dataManual\) espelho\.dataAlvo = etapa\.dataPrevista;/, 'a trilha não troca data manual');
    assert.equal(script.match(/item\.dataManual = true;/g).length, 2, 'reagendar e definir prazo viram manual');
    assert.match(js, /if \(planned\) \{ date = planned\.dataAlvo;/, 'depois da nota, vai para a sua próxima data');
    assert.match(js, /data-int-auto>.*Voltar para o automático/);
});
test('Conferir: abre o caderno só no ponto do erro', () => {
    const textos = [{ titulo: 'Citologia', texto: '# Citologia\n## Mitocôndria\nA mitocôndria faz a respiração celular e produz ATP na membrana interna, nas cristas.\n## Ribossomo\nO ribossomo faz a síntese de proteínas a partir do RNA mensageiro na tradução.\n## Lisossomo\nO lisossomo faz a digestão intracelular com enzimas hidrolíticas em meio ácido.' }];
    assert.equal(Cad.pontoDoErro(textos, { busca: 'Uma célula muscular gasta muito ATP. A organela abundante é', certa: 'mitocôndria, na respiração celular' }).titulo, 'Mitocôndria');
    assert.equal(Cad.pontoDoErro(textos, { busca: 'Qual organela traduz o RNA mensageiro?', certa: 'ribossomo, na síntese de proteínas' }).titulo, 'Ribossomo');
    assert.equal(Cad.pontoDoErro(textos, { busca: 'Revolução Francesa e a queda da Bastilha', certa: 'burguesia' }), null);
    assert.equal(Cad.pontoDoErro([], { busca: 'x' }), null);
});
test('zerar um assunto também zera o selo e o registro', () => {
    assert.match(ler('account-reset.js'), /'pronto', 'revisoesQuestoes'/);
    assert.match(ler('materias.js'), /readyTag\(topic\)/);
    assert.match(ler('desempenho.js'), /\$\{readyHtml\(\)\}/);
});
