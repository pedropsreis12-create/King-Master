import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../checklist-core.js';
import '../materias-core.js';

const Core = globalThis.KingChecklistCore, M = globalThis.KingMateriasCore, read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
// Checklist pequeno: um Extra ENEM no meio, sem mudar o código dos outros.
globalThis.KingChecklistText = `
# Química
Propriedades da Matéria | alembic | | Estados Físicos; Misturas; Substâncias
+ Química Ambiental | leaf | | Chuva Ácida; Efeito Estufa
Estequiometria | scales | | Mol; Massa Molar
# Física
Cinemática I | car | | Velocidade; MRU
`;
Core.useSessions(() => ({ history: [], minutes: 15 }));
const data = () => ({ cycleItems: [], checklistVersion: 0 });
function setup() { const d = data(); Core.upgrade(d); return d; }
const quimica = d => d.cycleItems.find(s => s.base === 'quimica');

test('checklist: "+" vira Extra ENEM no lugar certo, com código próprio', () => {
    const q = Core.list().find(s => s.key === 'quimica');
    assert.deepEqual(q.contents.map(c => [c.base, c.name, c.extra]), [['qui-01', 'Propriedades da Matéria', false], ['qui-x01', 'Química Ambiental', true], ['qui-02', 'Estequiometria', false]]);
    const d = setup(), s = quimica(d);
    assert.deepEqual(s.topicos.map(t => t.id), ['qui-01', 'qui-x01', 'qui-02'], 'a matéria guarda na ordem do checklist');
    assert.equal(Core.isExtra(s.topicos[1]), true);
});

test('contagem com e sem extras; anel atualiza ao marcar assunto', () => {
    const d = setup(), s = quimica(d);
    assert.deepEqual(M.count(s), { done: 0, total: 2, extra: 1, extraDone: 0 });
    assert.deepEqual(M.count(s, { extras: false }), { done: 0, total: 2, extra: 0, extraDone: 0 });
    assert.equal(Core.progress([s]).total, 2, 'Extras não entram no total do site');
    assert.equal(M.topicsOf(s, { extras: false }).length, 2);
    // Marcar assunto: barras e status mudam na hora.
    const t = s.topicos[0];
    assert.deepEqual(M.itemsDone(t), { done: 0, total: 3 });
    Core.mark(t, Core.items(t)[0].id, true);
    assert.deepEqual(M.itemsDone(t), { done: 1, total: 3 });
    assert.equal(Core.status(t), 'estudo');
    // Concluir (verificação) muda o anel.
    Core.verify(t, 10, 8);
    assert.equal(M.count(s).done, 1);
    assert.equal(M.pct(M.count(s)), 50);
    Core.mark(t, Core.items(t)[0].id, false);
    assert.deepEqual(M.itemsDone(t), { done: 0, total: 3 });
});

test('próximo conteúdo e em andamento respeitam a ordem e os extras', () => {
    const d = setup(), s = quimica(d);
    assert.equal(M.next(s).id, 'qui-01');
    Core.verify(s.topicos[0], 10, 9);
    assert.equal(M.next(s).id, 'qui-x01', 'com extras visíveis, o extra é o próximo');
    assert.equal(M.next(s, { extras: false }).id, 'qui-02');
    assert.equal(M.current(s), null);
    Core.mark(s.topicos[2], Core.items(s.topicos[2])[0].id, true);
    Core.mark(s.topicos[1], Core.items(s.topicos[1])[0].id, true);
    const hist = [{ id: 1, topicId: 'qui-02' }, { id: 5, topicId: 'qui-x01' }];
    assert.equal(M.current(s, hist).id, 'qui-x01', 'o estudado por último');
    assert.equal(M.current(s, hist, { extras: false }).id, 'qui-02');
    assert.equal(M.focusItem(s.topicos[2], { segment: { topicId: 'qui-02', itemId: 'qui-02.2' } }), 'qui-02.2');
    assert.equal(M.focusItem(s.topicos[2], { history: [{ id: 3, topicId: 'qui-02', itemId: 'qui-02.1' }] }), 'qui-02.1');
});

test('endereço #materias/quimica: abrir, voltar e conteúdo direto', () => {
    const d = setup(), s = quimica(d);
    assert.equal(M.hashOf(s), '#materias/quimica');
    assert.equal(M.hashOf(s, s.topicos[2]), '#materias/quimica/qui-02');
    assert.equal(M.hashOf(), '#materias');
    assert.deepEqual(M.parseHash('#materias/quimica'), { subject: 'quimica', topic: '' });
    assert.deepEqual(M.parseHash('#materias/quimica/qui-02'), { subject: 'quimica', topic: 'qui-02' });
    assert.deepEqual(M.parseHash('#materias'), { subject: '', topic: '' });
    assert.equal(M.parseHash('#outra'), null);
    assert.equal(M.findBySlug(d.cycleItems, 'quimica'), s);
    assert.equal(M.findBySlug(d.cycleItems, String(s.id)), s, 'aceita o id antigo também');
    assert.equal(M.areaOf(s), 'natureza');
    assert.equal(M.areaOf({ subject: 'Matemática' }), 'matematica');
});

test('busca leva direto ao conteúdo (e ao assunto)', () => {
    const d = setup();
    const [hit] = M.search(d.cycleItems, 'massa molar');
    assert.equal(hit.hash, '#materias/quimica/qui-02');
    assert.equal(hit.itemId, 'qui-02.2');
    assert.equal(M.search(d.cycleItems, 'chuva', { extras: false }).length, 0, 'extra oculto não aparece');
    assert.equal(M.search(d.cycleItems, 'chuva')[0].topic.id, 'qui-x01');
});

test('tela: duas telas com histórico, voltar mantém filtros, toque ≥44px e movimento reduzido', () => {
    const js = read('materias.js'), css = read('materias.css'), html = read('index.html');
    assert.match(js, /hashchange/);
    assert.match(js, /history\.back\(\)/);
    assert.match(js, /Extras ENEM: /);
    assert.match(js, /qg_materias_extras/);
    assert.match(js, /Continuar: /);
    assert.match(js, /Ainda não começou/);
    assert.match(js, /Próximo: /);
    assert.match(js, /data-mt="caderno"/);
    assert.match(js, /homeScroll/, 'voltar devolve a rolagem');
    assert.match(css, /prefers-reduced-motion/);
    assert.match(css, /min-height: 44px/);
    assert.ok(html.indexOf('materias-core.js') > 0 && html.indexOf('materias-core.js') < html.indexOf('materias.js?'), 'regras carregam antes da tela');
});
