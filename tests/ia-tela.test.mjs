import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), has = (f, text) => assert.ok(read(f).includes(text), text);

test('IA: uma tela só, com os atalhos da tela atual dentro dela', () => {
    has('king-nav.js', 'window.KingNavIA');
    has('ia.js', 'data-ia-tool');
    assert.ok(!read('king-nav.js').includes('aiHubModal'));
});
test('IA: nova conversa pode ser desfeita e falha oferece tentar de novo', () => {
    has('ia.js', "mostrarDesfazer('Conversa apagada.'");
    has('ia.js', 'Tentar de novo');
});
test('IA: textos que vêm dos dados do aluno são tratados antes de aparecer', () => {
    has('ia.js', 'esc(name)');
    has('ia.js', 'esc(detail)');
});
test('IA: estilos só no arquivo da área e letra legível', () => {
    assert.ok(!read('base.css').includes('.ai-qg-composer'));
    for (const [, size] of read('ia.css').matchAll(/font-size: ([.][0-9]+)rem/g)) assert.ok(Number(size) >= .75, size);
});
