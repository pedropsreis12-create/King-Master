import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('IA: uma tela só, com os atalhos da tela atual dentro dela', () => {
    assert.match(read('king-nav.js'), /window.KingNavIA/);
    assert.doesNotMatch(read('king-nav.js'), /aiHubModal/);
    assert.match(read('ia.js'), /data-ia-tool/);
});
test('IA: nova conversa pode ser desfeita e falha oferece tentar de novo', () => {
    assert.match(read('ia.js'), /mostrarDesfazer('Conversa apagada.'/);
    assert.match(read('ia.js'), /Tentar de novo/);
});
test('IA: textos que vêm dos dados do aluno são tratados antes de aparecer', () => {
    assert.match(read('ia.js'), /esc(name)/);
    assert.match(read('ia.js'), /esc(detail)/);
});
test('IA: estilos só no arquivo da área e letra legível', () => {
    assert.doesNotMatch(read('base.css'), /.ai-qg-composer/);
    for (const [, size] of read('ia.css').matchAll(/font-size: (.d+)rem/g)) assert.ok(Number(size) >= .75, size);
});
