// Cartões prontos dos cadernos (cadernos/flashcards.json): entram só com o clique, uma vez cada, no baralho certo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { conferirCartoes } from '../scripts/cadernos.mjs';
await import('../flashcards-core.js');
const core = globalThis.KingFlashcardsCore;
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const raw = JSON.parse(ler('cadernos/flashcards.json')), indice = JSON.parse(ler('cadernos/indice.json'));
const base = () => ({ cycleItems: [
    { id: 1, subject: 'Matemática', topicos: [{ id: 'm', base: 'mat-01', nome: 'Fundamentos', itens: [{ id: 'mat-01.8' }, { id: 'mat-01.9' }] }] },
    { id: 2, subject: 'Física', topicos: [{ id: 'f', base: 'fis-03', nome: 'Cinemática I', itens: [{ id: 'fis-03.3' }] }] }
], flashcards: { version: 2, cards: [], states: {}, reviews: [] } });
const ids = () => { let n = 0; return tipo => `${tipo}-${++n}`; };

test('todo caderno tem cartões, e a conferência pega cartão ruim', () => {
    for (const c of indice.cadernos) assert.ok(raw.cartoes[c.assunto]?.length >= 5, c.assunto);
    const ruim = JSON.stringify({ cartoes: { 'x-1': [['a', 'b'], ['a', 'c'], ['só frente']] } });
    assert.equal(conferirCartoes(new Set(), ruim).length, 3);
});
test('entram no baralho do conteúdo, misturados por matéria, e só uma vez', () => {
    const data = base(), rows = core.readyCards(data, raw), total = raw.cartoes['mat-01.8'].length + raw.cartoes['mat-01.9'].length + raw.cartoes['fis-03.3'].length;
    assert.equal(rows.length, total, 'assunto fora do checklist do aluno fica de fora');
    assert.equal(data.flashcards.cards.length, 0, 'olhar não cria nada');
    const made = core.addReady(data, rows, { makeId: ids(), now: 1000 });
    assert.equal(made.length, total);
    assert.deepEqual(new Set(made.map(card => card.deckId)), new Set(['t:m', 't:f']));
    assert.notEqual(made[0].deckId, made[1].deckId);
    assert.equal(core.readyCards(data, raw).length, 0);
    data.flashcards.cards = data.flashcards.cards.slice(1);
    assert.equal(core.readyCards(data, raw).length, 0, 'cartão apagado não volta');
    assert.equal(core.fromNotebook(data, { alvos: ['arq:fis-03.3#'] }), raw.cartoes['fis-03.3'].length - (made[0].deckId === 't:f' ? 1 : 0));
});
test('verdadeiro ou falso vira cartão de V/F; cartão acrescentado depois aparece como novo', () => {
    const data = base();
    core.addReady(data, core.readyCards(data, raw), { makeId: ids(), now: 1000 });
    const vf = data.flashcards.cards.find(card => /Aceleração negativa/.test(card.front));
    assert.equal(vf.type, 'tf'); assert.equal(vf.tf, false);
    const mais = structuredClone(raw); mais.cartoes['fis-03.3'].push(['Pergunta nova do MUV?', 'Resposta']);
    assert.deepEqual(core.readyCards(data, mais).map(row => row.front), ['Pergunta nova do MUV?']);
});
test('nada entra sozinho: só pelos botões', () => {
    assert.match(ler('flashcards.js'), /action === 'add-ready'\) addReady\(\)/);
    assert.match(ler('cadernos.js'), /'cartoes-prontos'\(\)/);
});
