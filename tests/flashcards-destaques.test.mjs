import test from 'node:test';
import assert from 'node:assert/strict';
await import('../flashcards-core.js');
const core = globalThis.KingFlashcardsCore;
const now = Date.UTC(2026, 11, 5, 15);
const base = () => ({ cycleItems: [{ id: 1, subject: 'Química', topicos: [{ id: 't1', nome: 'Estequiometria' }] }], flashcards: { cards: [], states: {}, reviews: [] } });
const nota = 'A massa molar da água é 18 g/mol. O número de Avogadro vale 6,02 × 10²³ partículas por mol. Rendimento é a razão entre o obtido e o teórico.';

test('lacuna: trecho curto some da frase em volta; trecho longo esconde a palavra-chave', () => {
    assert.deepEqual(core.clozeOf('18 g/mol', 'A massa molar da água é 18 g/mol.'), { front: 'A massa molar da água é […].', back: '18 g/mol' });
    const long = core.clozeOf('Rendimento é a razão entre o obtido e o teórico', '');
    assert.equal(long.back, 'Rendimento');
    assert.ok(long.front.startsWith('[…] é a razão'));
    assert.equal(core.sentenceAround(nota, 'Avogadro', nota.indexOf('Avogadro')), 'O número de Avogadro vale 6,02 × 10²³ partículas por mol.');
    assert.equal(core.clozeOf('de', ''), null, 'sem palavra que valha a lacuna, não cria');
});

const ler = async nome => (await (await import('node:fs/promises')).readFile(new URL(`../${nome}`, import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
// Cartões como ficaram no aparelho de quem já usava a ligação automática.
const antigos = () => {
    const data = base();
    data.flashcards = { version: 2, cards: [
        { id: 'a1', deckId: 't:t1', front: 'A massa molar da água é […].', back: '18 g/mol', source: 'destaque', cloze: true, highlightId: 'd1', alvo: 'nota:n1' },
        { id: 'a2', deckId: 't:t1', front: 'O número de […] vale', back: 'Avogadro', source: 'destaque', cloze: true, highlightId: 'd2', alvo: 'nota:n1' },
        { id: 'a3', deckId: 't:t1', front: 'x […]', back: 'y', source: 'destaque', cloze: true, highlightId: 'd3', alvo: 'nota:n1', archived: true },
        { id: 'm1', deckId: 't:t1', front: 'O que é mol?', back: 'unidade' }
    ], states: { a1: { reps: 3, s: 5, d: 5, dueAt: now - 1, lastReviewedAt: now - 5 * core.DAY } }, reviews: [{ id: 'r1', cardId: 'a1', rating: 'good', at: now - 5 * core.DAY }] };
    return data;
};
const ids = data => core.queue(data, { now }).items.map(row => row.card.id);

test('destaque não vira mais cartão sozinho: a ligação por cor saiu', async () => {
    assert.equal(core.syncHighlights, undefined);
    for (const nome of ['flashcards.js', 'cadernos.js', 'flashcards-core.js']) assert.doesNotMatch(await ler(nome), /syncHighlights|cartoesDosDestaques|HIGHLIGHT_COLORS|data-cor="\$\{cor\}"\$\{cfg/, nome);
    assert.match(await ler('cadernos.js'), /if \(f === 'flash'\)[\s\S]{0,900}KingFlashcards\.create\(/, 'o botão da barra da seleção continua criando');
});
test('cartões automáticos antigos ficam em "Para revisar", fora da Sessão do dia, sem perder nada', () => {
    const data = antigos();
    assert.deepEqual(core.inbox(data).map(card => card.id), ['a1', 'a2']);
    assert.deepEqual(ids(data), ['m1']);
    assert.equal(core.statsByDeck(data, now).get('t:t1').total, 1);
    assert.equal(data.flashcards.cards.length, 4);
    assert.equal(data.flashcards.states.a1.reps, 3);
});
test('manter traz de volta com o histórico; arquivar só guarda; desarquivar volta ao estudo', () => {
    const data = antigos();
    assert.equal(core.keepCards(data, ['a1', 'm1']), 1);
    assert.deepEqual(ids(data).sort(), ['a1', 'm1']);
    assert.equal(data.flashcards.states.a1.reps, 3);
    core.archiveCards(data, ['a2'], true, now);
    assert.deepEqual(core.inbox(data), []);
    assert.equal(data.flashcards.cards.length, 4, 'nenhum cartão apagado');
    core.archiveCards(data, ['a2'], false, now);
    assert.deepEqual(core.inbox(data), [], 'desarquivado não volta para a pasta');
    assert.ok(ids(data).includes('a2'));
    assert.equal(core.fromNotebook(data, { alvos: ['nota:n1'] }), 2);
});
test('pasta: manter, editar e arquivar; nenhum botão apaga', async () => {
    const js = await ler('flashcards.js'), pasta = js.slice(js.indexOf('let inboxNode'), js.indexOf('/* ---------- Gerenciar'));
    for (const acao of ['keep', 'edit', 'archive']) assert.ok(pasta.includes(`data-in="${acao}"`), acao);
    assert.doesNotMatch(pasta, /removeCards|data-in="delete"/);
    assert.match(js, /editing\.cloze === true \? 'qa'/, 'editar cartão de destaque não cria outro');
});
test('Revisões de hoje: só conteúdos; flashcards e erros entram só quando pedidos pelas abas deles', async () => {
    const js = await ler('revisoes.js');
    assert.match(js, /function entries\(\{ all = false \} = \{\}\)/);
    assert.match(js, /if \(!all\) return list;/);
    assert.match(js, /entries\(\{ all: true \}\)\.filter\(entry => entry\.due <= now && \(!kinds/);
    assert.doesNotMatch(js, /reviewCards|cardsOn/);
});

test('IA do caderno: usa só o texto do caderno e avisa quando ele está vazio ou só tem imagem', async () => {
    const { readFile } = await import('node:fs/promises');
    await import('../cadernos-core.js');
    const C = globalThis.KingCadernosCore;
    assert.equal(C.fonteIa([{ titulo: 'Só imagem', texto: '![foto](data:image/png;base64,AAA)' }]).texto, '');
    assert.equal(C.fonteIa([{ titulo: 'Vazio', texto: '' }]).texto, '');
    const cad = await readFile(new URL('../cadernos.js', import.meta.url), 'utf8');
    const fn = cad.slice(cad.indexOf('async function gerarFlashcards'), cad.indexOf('function revisaoPeriodo'));
    assert.match(fn, /fonteOuErro\(partes\)/, 'caderno vazio vira aviso, não pedido à IA');
    assert.match(fn, /source: fonte\.texto/);
    assert.match(fn, /sourceType: 'text'/, 'só o material do aluno, sem conhecimento geral');
    assert.match(fn, /F\.suggest\(/, 'prévia com aceitar, editar, descartar e aceitar todos');
    assert.match(cad, /ctx: fraseDe\(s, t\)/, 'destaque guarda a frase para a lacuna');
    assert.match(cad, /sentenceAround\?\.\(usar\.textContent/, 'a frase vem do parágrafo do trecho');
});
