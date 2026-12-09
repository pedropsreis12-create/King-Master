import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../checklist-data.js';
import '../checklist-core.js';

const Core = globalThis.KingChecklistCore, read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const base = { id: 'sessao-1', seconds: 1801, tipoEstudo: 'revisao', subjectId: '1', topicId: 't', itemId: 'a', itens: ['a', 'b', 'c'] };

test('revisão com 3 assuntos vira 3 trechos e a soma fecha exata', () => {
    const parts = Core.splitReview(base);
    assert.equal(parts.length, 3);
    assert.deepEqual(parts.map(p => p.itemId), ['a', 'b', 'c']);
    assert.equal(parts.reduce((n, p) => n + p.seconds, 0), 1801);
    assert.ok(parts.every(p => p.seconds >= 600 && p.seconds <= 601));
    assert.equal(new Set(parts.map(p => p.id)).size, 3, 'cada trecho tem id próprio');
    assert.equal(parts[0].id, 'sessao-1');
    assert.equal(new Set(parts.map(p => p.grupo)).size, 1, 'mesmo grupo');
    assert.ok(parts.every(p => !('itens' in p)));
});

test('teoria, um assunto só ou tempo curto demais ficam num trecho só, sem perder tempo', () => {
    for (const entry of [{ ...base, tipoEstudo: 'teoria' }, { ...base, itens: ['a'] }, { ...base, seconds: 12 }]) {
        const parts = Core.splitReview(entry);
        assert.equal(parts.length, 1);
        assert.equal(parts[0].seconds, entry.seconds);
        assert.equal(parts[0].itemId, 'a');
    }
});

test('bloco do cronograma fica só no primeiro trecho, com o tempo inteiro', () => {
    const parts = Core.splitReview({ ...base, scheduleBlockId: 'b1', scheduleWeekKey: 'w' });
    assert.equal(parts[0].scheduleBlockId, 'b1');
    assert.equal(parts[0].blocoSegundos, 1801);
    assert.ok(parts.slice(1).every(p => p.scheduleBlockId === ''));
    assert.match(read('cronograma.js'), /pending\.blocoSegundos \|\| pending\.seconds/);
});

test('o cronômetro usa a divisão ao guardar e encerrar', () => {
    const estudo = read('estudo.js'), script = read('script.js');
    assert.match(estudo, /Core\.splitReview\(/);
    assert.match(estudo, /pode marcar vários/);
    assert.match(estudo, /tipo: data\.fcType, itens: \[\]/);
    assert.equal(script.match(/dividirTrechoRevisao\(\{/g)?.length, 2);
    assert.match(script, /studySegment\.itens\?\.length > 1 && !\(appData\.studySegment\.marcados\?\.length > 1\) \? \{ itens:/);
    assert.match(script, /studySegment\.marcados\.length > 1 \? \{ marcados:/);
});
