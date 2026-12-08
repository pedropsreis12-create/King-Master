// Imagem SVG dos cadernos precisa dizer o próprio tamanho (width e height).
// Sem isso o navegador estica a imagem até a largura da folha e ela cresce junto com a tela.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const pasta = new URL('../cadernos/img/', import.meta.url);

test('toda imagem SVG dos cadernos tem largura e altura, e só encolhe (nunca cresce) com a tela', () => {
    const svgs = fs.readdirSync(pasta).filter(nome => nome.endsWith('.svg'));
    assert.ok(svgs.length >= 1);
    for (const nome of svgs) {
        const topo = /<svg\b[^>]*>/.exec(fs.readFileSync(new URL(nome, pasta), 'utf8'))?.[0] || '';
        assert.match(topo, /\swidth="\d+"/, `${nome} sem width`);
        assert.match(topo, /\sheight="\d+"/, `${nome} sem height`);
    }
    const css = fs.readFileSync(new URL('../cadernos.css', import.meta.url), 'utf8');
    assert.match(css, /\.markdown-cad img \{[^}]*max-width:min\(100%, 520px\);[^}]*max-height:420px;[^}]*height:auto;/);
});
