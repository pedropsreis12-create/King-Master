import test from 'node:test';
import assert from 'node:assert/strict';
import '../flashcards-core.js';

const core = globalThis.KingFlashcardsCore;
const base = () => ({ cycleItems: [{ id: 2, subject: 'Química', topicos: [{ id: 'q1', nome: 'Estequiometria' }] }], flashcards: { version: 2, cards: [], states: {}, reviews: [] } });
let seq = 0;
const makeId = prefix => `${prefix}-${++seq}`;

test('erro novo vira 1 cartão: pergunta = onde errei, resposta = a regra, marcado "veio do erro"', () => {
    const data = base();
    const errors = [{ id: 7, criadoEm: 2000, gatilho: 'Coeficiente da equação balanceada', regra: 'Coeficiente = proporção em mols', topicId: 'q1' }];
    const made = core.syncErrors(data, { errors, since: 1000, makeId, topicIdOf: item => item.topicId });
    assert.equal(made.length, 1);
    const card = data.flashcards.cards[0];
    assert.equal(card.deckId, 't:q1'); assert.equal(card.fromError, true); assert.equal(card.sourceLabel, 'Veio do erro');
    assert.match(card.front, /Coeficiente da equação balanceada/); assert.equal(card.back, 'Coeficiente = proporção em mols');
    assert.equal(core.syncErrors(data, { errors, since: 1000, makeId }).length, 0, 'não repete');
    data.flashcards.cards = [];
    assert.equal(core.syncErrors(data, { errors, since: 1000, makeId }).length, 0, 'cartão apagado pelo aluno não volta');
});

test('erro antigo (antes da troca) ou sem regra ainda não vira cartão; quando a regra chega, vira', () => {
    const data = base();
    assert.equal(core.syncErrors(data, { errors: [{ id: 1, criadoEm: 10, regra: 'x', gatilho: 'Ponto antigo' }], since: 1000, makeId }).length, 0);
    const error = { id: 2, criadoEm: 2000, questao: 'Quantos mols de água se formam a partir de 2 mols de H2?' };
    assert.equal(core.syncErrors(data, { errors: [error], since: 1000, makeId }).length, 0);
    error.respostaCorreta = '2 mols';
    const made = core.syncErrors(data, { errors: [error], since: 1000, makeId });
    assert.equal(made.length, 1); assert.match(made[0].front, /^Onde errei/); assert.equal(made[0].deckId, core.FREE);
});

test('cartão manual repetido no mesmo baralho não é criado', () => {
    const data = base();
    assert.equal(core.addCard(data, { deckId: 't:q1', front: 'O que é mol?', back: '6,02e23', makeId }).created, true);
    assert.equal(core.addCard(data, { deckId: 't:q1', front: 'o que e mol?', back: 'outro', makeId }).reason, 'duplicate');
    assert.equal(core.addCard(data, { deckId: 't:q1', front: 'X', back: '', makeId }).created, false);
});

test('prévia da IA remove cartões incompletos e repetidos', () => {
    const generated = [{ front: 'Qual é a função da mitocôndria?', back: 'Produzir ATP.' }, { front: 'qual e a funcao da mitocondria?', back: 'Dup' }, { front: 'Curta?', back: '' }, { front: 'Onde ocorre a respiração celular?', back: 'Na mitocôndria.' }];
    const result = core.validateCandidates({ cards: generated }, [], 10);
    assert.equal(result.length, 2);
    assert.equal(core.validateCandidates(generated, [result[0]], 10).length, 1);
});
