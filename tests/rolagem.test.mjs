import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
test('nenhum estilo carregado trava a rolagem da página', () => {
    const html = read('index.html');
    for (const [, file] of html.matchAll(/href="([\w-]+\.css)/g)) for (const [, selector, body] of read(file).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g))
        if (selector.split(',').some(s => /^\s*(html|body)\s*$/.test(s))) assert.doesNotMatch(body, /overflow(-y)?:\s*(hidden|clip)/, `${file}: ${selector.trim()}`);
    assert.match(read('king-base.css'), /overflow: visible auto/);
});
