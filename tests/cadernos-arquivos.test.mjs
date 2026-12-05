// Confere os cadernos em arquivo (cadernos/**/*.md): assunto válido no checklist, caminho certo,
// presença no cadernos/indice.json e imagens que existem (até 300 KB).
import test from 'node:test';
import assert from 'node:assert/strict';
import { assuntos, conferir, imagensDe } from '../scripts/cadernos.mjs';

test('todo caderno em arquivo tem assunto do checklist, está no índice e as imagens existem', () => {
    const problemas = conferir();
    assert.deepEqual(problemas, [], `\n${problemas.join('\n')}`);
});

test('o caminho de cada assunto é minúsculo, sem acento e com hífens', () => {
    const lista = assuntos();
    assert.ok(lista.size > 300, `só ${lista.size} assuntos no checklist`);
    for (const a of lista.values()) assert.match(a.caminho, /^cadernos\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9_-]+\.md$/, a.caminho);
    const caminhos = [...lista.values()].map(a => a.caminho), repetidos = caminhos.filter((c, i) => caminhos.indexOf(c) !== i);
    assert.deepEqual(repetidos, [], 'dois assuntos não podem cair no mesmo arquivo');
});

test('acha as imagens citadas no Markdown', () => {
    assert.deepEqual(imagensDe('a ![x](cadernos/img/a.webp) b ![y](nimg:abc) ![z](cadernos/img/b.svg "t")'), ['cadernos/img/a.webp', 'cadernos/img/b.svg']);
});
