import test from 'node:test';
import assert from 'node:assert/strict';
await import('../flashcards-core.js');
const core = globalThis.KingFlashcardsCore;
const now = Date.UTC(2026, 11, 5, 15);
let n = 0;
const makeId = prefix => `${prefix}-${++n}`;

test('lacuna {{ }}: cada lacuna da frase vira um cartão, com dica opcional', () => {
    const cards = core.clozeCards('A água ferve a {{100 °C}} ao nível do {{mar::lugar}}.');
    assert.equal(cards.length, 2);
    assert.equal(cards[0].front, 'A água ferve a […] ao nível do mar.');
    assert.equal(cards[1].front, 'A água ferve a 100 °C ao nível do [lugar].');
    assert.equal(cards[0].back, 'A água ferve a 100 °C ao nível do mar.');
    assert.equal(cards[1].answer, 'mar');
    assert.deepEqual(core.clozeCards('Sem lacuna nenhuma.'), []);
    assert.deepEqual(core.clozeCards('Vazia {{ }} aqui.'), [], 'lacuna vazia não conta');
});

test('grupo de lacunas: reescrever mantém o histórico, cria as novas e arquiva as que sumiram', () => {
    const data = { cycleItems: [], flashcards: { cards: [], states: {}, reviews: [] } };
    const first = core.saveClozeGroup(data, { raw: '{{Mitocôndria}} faz a {{respiração celular}}.', makeId, now });
    assert.equal(first.created.length, 2);
    const [a, b] = first.created;
    data.flashcards.states[a.id] = { reps: 2, s: 4, d: 5, dueAt: now };
    const again = core.saveClozeGroup(data, { raw: 'A {{mitocôndria}} faz a respiração.', group: first.group, makeId, now });
    assert.equal(again.updated, 1);
    assert.equal(again.archived, 1);
    assert.equal(a.front, 'A […] faz a respiração.');
    assert.equal(data.flashcards.states[a.id].reps, 2);
    assert.equal(b.archived, true);
    assert.equal(core.saveClozeGroup(data, { raw: 'nada', makeId }).ok, false);
});

test('fórmula: $...$ vira KaTeX, mas dinheiro (R$ 5) não', () => {
    const parts = core.splitMath('Custa R$ 5 e R$ 10. Área: $A = \\pi r^2$ e $$E=mc^2$$');
    assert.deepEqual(parts.filter(p => p.tex), [{ tex: 'A = \\pi r^2', display: false }, { tex: 'E=mc^2', display: true }]);
    assert.ok(parts[0].text.includes('R$ 5 e R$ 10'));
    assert.equal(core.hasMath('Custa R$ 5,00 e R$ 3'), false);
    assert.equal(core.typeOf({ front: 'Energia: $E=mc^2$', back: 'x' }), 'formula');
});

test('verdadeiro ou falso', () => {
    assert.deepEqual(core.tfCard({ statement: 'O Sol é uma estrela.', truth: true }), { front: 'O Sol é uma estrela.', back: 'Verdadeiro', type: 'tf', tf: true });
    assert.equal(core.tfCard({ statement: 'A Lua tem luz própria.', truth: false, why: 'ela reflete a luz do Sol' }).back, 'Falso — ela reflete a luz do Sol');
    assert.equal(core.tfCard({ statement: 'Frase', truth: 'sim' }), null);
});

test('imagem com áreas escondidas: um cartão por área, áreas presas dentro da imagem', () => {
    const cards = core.occlusionCards({ imageId: 'img1', title: 'Célula', rects: [{ x: .1, y: .1, w: .2, h: .1, label: 'Núcleo' }, { x: .9, y: .9, w: .5, h: .5 }, { x: 0, y: 0, w: .001, h: .5 }] });
    assert.equal(cards.length, 2, 'área minúscula é ignorada');
    assert.equal(cards[0].back, 'Núcleo');
    assert.equal(cards[1].back, 'Área 2');
    assert.deepEqual(cards[1].occlusion.rects[1], { x: .9, y: .9, w: .1, h: .1, label: '' });
    assert.equal(cards[1].occlusion.target, 1);
    assert.notEqual(cards[0].front, cards[1].front, 'frentes diferentes: nenhum cartão é barrado como repetido');
    assert.deepEqual(core.occlusionCards({ rects: [{ x: 0, y: 0, w: .5, h: .5 }] }), [], 'sem imagem, nada');
    assert.equal(core.MAX_IMAGE, 200 * 1024);
    assert.equal(core.imageBytes('data:image/webp;base64,' + 'A'.repeat(400)), 300);
});

test('tipos novos entram na fila e no FSRS como qualquer cartão', () => {
    const data = { cycleItems: [], flashcards: { cards: [], states: {}, reviews: [], version: 2 } };
    for (const c of core.occlusionCards({ imageId: 'i', rects: [{ x: 0, y: 0, w: .3, h: .3, label: 'A' }] })) core.addCard(data, { ...c, makeId, now });
    core.addCard(data, { ...core.tfCard({ statement: 'Água é H2O.', truth: true }), makeId, now });
    const q = core.queue(data, { now });
    assert.equal(q.items.length, 2);
    assert.deepEqual(q.items.map(row => core.typeOf(row.card)).sort(), ['occlusion', 'tf']);
});

test('tela: editor com os 6 tipos, imagem até 200 KB no aparelho e na nuvem, foto lida pelo mesmo Gemini', async () => {
    const { readFile } = await import('node:fs/promises');
    const js = await readFile(new URL('../flashcards.js', import.meta.url), 'utf8');
    const cloud = await readFile(new URL('../cloud-sync.js', import.meta.url), 'utf8');
    for (const tipo of ["'qa'", "'cloze'", "'formula'", "'tf'", "'occlusion'", "'photo'"]) assert.ok(js.includes(`[${tipo},`), tipo);
    assert.match(js, /compress\(file, max = core\.MAX_IMAGE/);
    assert.match(js, /indexedDB\.open\('king-flash'/);
    assert.match(js, /saveReviewImage/);
    assert.match(js, /sourceType: 'image', images: \[photo\]/);
    assert.match(cloud, /payload\.sourceType === 'image' \? 'A fonte é a foto anexada/);
    assert.doesNotMatch(js + cloud, /AIza[0-9A-Za-z_-]{20,}/, 'nenhuma chave no código');
});
