import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../memoria-core.js';

const Memory = globalThis.KingMemoriaCore, DAY = 86400000, now = Date.now();
const iso = days => new Date(now - days * DAY).toISOString().slice(0, 10);
const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('mapa: só entra conteúdo com sessão real ou revisão respondida', () => {
    const old = { id: 'a', ultimoEstudoEm: now - 58 * DAY, vezesEstudado: 3 };
    assert.equal(Memory.strength(old, { now }), null);
    assert.equal(Memory.strength(old, { now, history: [{ topicId: 'a', dataISO: iso(3), tempoSegundos: 20 }] }), null);
    assert.ok(Memory.strength(old, { now, history: [{ topicId: 'a', dataISO: iso(3), tempoSegundos: 1500 }] }) > 50);
    assert.ok(Memory.strength(old, { now, history: [{ topicId: 'a', dataISO: iso(3), questoes: 5 }] }) > 50);
    assert.ok(Memory.strength(old, { now, reviews: [{ topicId: 'a', historicoRevisoes: [{ em: now - DAY, acao: 'facil', proximo: 18 }] }] }) > 50);
});
test('mapa: conteúdo tirado só volta com estudo novo', () => {
    const topic = { id: 'a', foraDoMapa: now - 2 * DAY }, at = days => Memory.strength(topic, { now, history: [{ topicId: 'a', dataISO: iso(days), tempoSegundos: 1500 }] });
    assert.equal(at(5), null);
    assert.ok(at(0) > 0);
});
test('caderno: excluir compara pelo id, nunca pelo objeto, que é refeito a cada leitura', () => {
    const js = read('erros.js');
    assert.ok(js.includes('set.has(Number(entry.id))'));
    assert.ok(!js.includes('filter(entry => entry !== item)'));
    assert.match(js, /data-question/);
});
test('hoje: mini cronômetro espelha o único do site, sem repetir ids', () => {
    const js = read('hoje.js');
    assert.match(js, /hj-timer/);
    assert.match(js, /hj-first/);
    assert.doesNotMatch(js, /id="(timeDisplay|playPauseBtn)"/);
});
