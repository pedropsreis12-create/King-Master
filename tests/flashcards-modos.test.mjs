import test from 'node:test';
import assert from 'node:assert/strict';
await import('../flashcards-core.js');
await import('../progress-core.js');
const core = globalThis.KingFlashcardsCore, P = globalThis.KingProgressCore;
const now = Date.UTC(2026, 11, 5, 15);
let n = 0;
const makeId = prefix => `${prefix}-${++n}`;
const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('áudio: fórmulas e lacunas viram fala em português; imagem fica de fora', () => {
    assert.equal(core.speakable('$E_c = \\frac{m v^2}{2}$'), 'E c igual a m v ao quadrado sobre 2');
    assert.equal(core.speakable('$\\Delta s = v \\cdot t$'), 'delta s igual a v vezes t');
    assert.equal(core.speakable('A água ferve a [&hellip;]'.replace('&hellip;', '…')), 'A água ferve a lacuna');
    assert.equal(core.speakable('Mora no [lugar].'), 'Mora no lacuna, dica: lugar .');
    assert.equal(core.speakable('Custa R$ 5.'), 'Custa R$ 5.');
    assert.equal(core.audible({ occlusion: { imageId: 'i', rects: [], target: 0 } }), false);
    assert.equal(core.audible({ front: 'a', back: 'b' }), true);
});

function world() {
    const data = { cycleItems: [{ id: 1, subject: 'Física', topicos: [{ id: 'f1', nome: 'Cinemática' }] }, { id: 2, subject: 'Química', topicos: [{ id: 'q1', nome: 'Mol' }] }], flashcards: { cards: [], states: {}, reviews: [], version: 2 } };
    const add = (deck, extra, seen = true) => { const res = core.addCard(data, { deckId: deck, makeId, now, ...extra }); if (seen) data.flashcards.states[res.card.id] = { reps: 1, s: 3, d: 5, dueAt: now + 3 * core.DAY, lastReviewedAt: now - core.DAY }; return res.card; };
    add('t:f1', core.tfCard({ statement: 'Velocidade é vetor.', truth: true }));
    add('t:f1', core.tfCard({ statement: 'Massa é vetor.', truth: false }), false); // novo: fica de fora
    for (const raw of ['A unidade de força é o {{newton}}.', 'Aceleração mede a variação da {{velocidade}}.', 'Na queda livre a aceleração é a {{gravidade}}.']) {
        const g = core.saveClozeGroup(data, { deckId: 't:f1', raw, makeId, now });
        for (const c of g.created) data.flashcards.states[c.id] = { reps: 2, s: 5, d: 5, dueAt: now + core.DAY, lastReviewedAt: now - core.DAY };
    }
    add('t:f1', { front: 'Explique a 1ª lei', back: 'Um corpo em repouso tende a ficar em repouso, e um corpo em movimento tende a seguir em linha reta.' });
    add('t:q1', core.tfCard({ statement: 'Um mol tem 6,02 × 10²³ partículas.', truth: true }));
    return data;
}

test('desafio: só cartões já vistos, V/F e lacunas curtas (com 3 opções); filtra por matéria', () => {
    const data = world();
    const items = core.challengeItems(data, { rand: seeded() });
    assert.equal(items.filter(i => i.kind === 'tf').length, 2, 'o V/F novo fica de fora');
    assert.equal(items.filter(i => i.kind === 'cloze').length, 3, 'pergunta aberta longa fica de fora');
    const cloze = items.find(i => i.kind === 'cloze');
    assert.equal(cloze.options.length, 3);
    assert.ok(cloze.options.includes(cloze.answer));
    assert.equal(new Set(cloze.options).size, 3);
    assert.equal(core.challengeItems(data, { subjectId: 2, rand: seeded() }).length, 1);
});

test('desafio NÃO mexe no agendamento; guarda recorde por matéria; dá XP e conta como dia de estudo', () => {
    const data = world();
    const states = JSON.stringify(data.flashcards.states), reviews = data.flashcards.reviews.length;
    const a = core.saveChallenge(data, { subjectId: 1, right: 7, wrong: 2, at: now });
    assert.equal(a.record, true);
    const b = core.saveChallenge(data, { subjectId: 1, right: 5, wrong: 0, at: now + 1000 });
    assert.equal(b.record, false);
    assert.equal(b.best, 7);
    assert.equal(core.challengeBest(data, 2), 0, 'recorde é por matéria');
    assert.equal(JSON.stringify(data.flashcards.states), states, 'FSRS intacto');
    assert.equal(data.flashcards.reviews.length, reviews, 'nenhuma revisão registrada');
    assert.equal(P.counts(data, () => false).desafio, 12, 'XP: um por acerto');
    assert.ok(P.total(P.counts(data, () => false)) >= 12 * P.XP.desafio);
    assert.ok(core.challengeDays(data).has(core.iso(now)), 'conta para o Foguinho');
});

test('tela: áudio em pt-BR com mãos livres (5 s, sem nota), desafio de 60 s e "Abrir no caderno" no verso', async () => {
    const { readFile } = await import('node:fs/promises');
    const js = await readFile(new URL('../flashcards.js', import.meta.url), 'utf8');
    assert.match(js, /u\.lang = 'pt-BR'/);
    assert.match(js, /\/\^pt\[-_\]br\/i/, 'voz pt-BR também no formato do Android (pt_BR)');
    assert.match(js, /r\.flipped \? 1500 : 5000/, 'mãos livres: 5 s para pensar');
    assert.match(js, /rating: 'listen'/, 'mãos livres não dá nota');
    assert.match(js, /filter\(core\.audible\)/, 'cartões de imagem ficam fora do áudio');
    assert.match(js, /core\.saveChallenge\(appData/);
    const game = js.slice(js.indexOf('function challenge('), js.indexOf('function onGameKey'));
    assert.doesNotMatch(game, /core\.review\(|\.reviews\.push|states\[/, 'o desafio não toca no FSRS');
    assert.match(js, /data-fc="caderno">\$\{B\.ph\('books'\)\} Abrir no caderno/);
    const css = await readFile(new URL('../flashcards.css', import.meta.url), 'utf8');
    assert.doesNotMatch(css, /(^|[\s,}])\.fc-types\b/m, 'não reusa classes do modo foco (hoje.css)');
});
