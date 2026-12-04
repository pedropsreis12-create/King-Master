import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../checklist-data.js';
import '../checklist-core.js';

const Core = globalThis.KingChecklistCore, read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
/* Conta pequena com o conteúdo de verdade do checklist. */
function setup(minutes) {
    const content = Core.list().flatMap(s => s.contents).find(c => c.items.some(i => i.nome === 'MMC e MDC'));
    const topic = { id: 'fund', base: content.base, nome: content.name }, subject = { id: 1, subject: 'Matemática', topicos: [topic] }, state = { history: [] };
    Core.useSessions(() => ({ history: state.history, minutes }));
    const id = name => content.items.find(i => i.nome === name).id;
    return {
        topic, subject, state, id,
        item: name => Core.items(topic).find(i => i.id === id(name)),
        study: (name, min) => { const s = { id: state.history.length + 1, subjectId: 1, topicId: 'fund', itemId: name ? id(name) : undefined, tempoSegundos: min * 60 }; state.history = [...state.history, s]; return s; },
        remove: s => { state.history = state.history.filter(x => x !== s); },
        time: () => Core.subjectStats(state.history, subject).seconds / 60
    };
}
const FRACTION = () => Core.list().flatMap(s => s.contents).find(c => c.items.some(i => i.nome === 'MMC e MDC')).items.find(i => i.nome !== 'MMC e MDC').nome;

test('a/b) 20 min marcam sozinho; apagar a sessão desmarca e tira o tempo', () => {
    const t = setup(), s = t.study('MMC e MDC', 20);
    assert.deepEqual([t.item('MMC e MDC').feito, t.item('MMC e MDC').auto, Core.status(t.topic), t.time()], [true, true, 'estudo', 20]);
    t.remove(s);
    assert.deepEqual([t.item('MMC e MDC').feito, Core.status(t.topic), t.time()], [false, 'pendente', 0]);
});
test('c) marcado à mão continua depois de apagar a sessão', () => {
    const t = setup(), name = FRACTION();
    Core.mark(t.topic, t.id(name), true);
    const s = t.study(name, 20);
    assert.equal(t.item(name).auto, false);
    t.remove(s);
    assert.deepEqual([t.item(name).feito, t.time(), Core.status(t.topic)], [true, 0, 'estudo']);
});
test('d) desmarcar à mão vence o tempo, e continua vencendo com mais estudo', () => {
    const t = setup();
    t.study('MMC e MDC', 20);
    Core.mark(t.topic, t.id('MMC e MDC'), false);
    t.study('MMC e MDC', 60);
    assert.equal(t.item('MMC e MDC').feito, false);
    assert.equal(Core.status(t.topic), 'pendente');
});
test('e) duas sessões de 10 min marcam; apagar uma desmarca', () => {
    const t = setup(), s = t.study('MMC e MDC', 10);
    assert.equal(t.item('MMC e MDC').feito, false);
    t.study('MMC e MDC', 10);
    assert.deepEqual([t.item('MMC e MDC').feito, t.item('MMC e MDC').sessoes, t.item('MMC e MDC').tempo], [true, 2, 1200]);
    t.remove(s);
    assert.equal(t.item('MMC e MDC').feito, false);
});
test('o tempo mínimo é ajustável e valores inválidos voltam a 15', () => {
    const t = setup(30);
    t.study('MMC e MDC', 20);
    assert.equal(t.item('MMC e MDC').feito, false);
    const u = setup(-3);
    u.study('MMC e MDC', 15);
    assert.equal(u.item('MMC e MDC').feito, true);
});
test('marcações antigas valem como feitas à mão; níveis deixados por sessões antigas não contam', () => {
    const t = setup(), id = t.id('MMC e MDC');
    t.topic.itens = [{ id, nome: 'MMC e MDC', feito: true, feitoEm: 1 }];
    assert.deepEqual([t.item('MMC e MDC').feito, t.item('MMC e MDC').auto], [true, false]);
    t.topic.itens = [];
    Object.assign(t.topic, { nivelDominio: 1, vezesEstudado: 3 });
    assert.equal(Core.status(t.topic), 'pendente');
});
test('nada automático é guardado e concluído ainda exige 70%', () => {
    const t = setup();
    t.study('MMC e MDC', 200);
    assert.equal(t.topic.itens, undefined);
    assert.equal(Core.done(t.topic), false);
    t.study('', 15);
    assert.equal(Core.verify(t.topic, 10, 7).approved, true);
    assert.equal(Core.status(t.topic), 'concluido');
});
test('sessão apagada não volta e a barra lateral tem subitens, contadores e rodapé', () => {
    const script = read('script.js'), nav = read('king-nav.js');
    assert.ok(script.includes('deletedSessionIds') && script.includes('removerSessoesApagadas();'));
    for (const part of ['nav-sub', 'qg_menu_fechados', 'nav-foot', 'navErrorBadge', 'calcularSequenciaAtual']) assert.ok(nav.includes(part), part);
    assert.ok(read('king-settings.js').includes('autoMarkMin'));
});
