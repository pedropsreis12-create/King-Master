import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('desfazer tem estilo e fica acima das telas cheias', () => {
    assert.match(read('base.css'), /\.undo-bar \{ position: fixed;[^}]*z-index: 2400/);
});
test('apagar sessão também solta a revisão que nasceu dela, com desfazer', () => {
    const js = read('script.js');
    for (const part of ['function apagarSessoes', 'soltarRevisoesDasSessoes(sessoes)', 'devolverRevisoes();', 'function apagarDiaDoHistorico', 'histMinutes']) assert.ok(js.includes(part), part);
});
test('adiar vale: data escolhida não é trocada pela regra dos 7 dias', () => {
    const js = read('revisoes.js');
    assert.ok(js.includes("['adiada', 'reagendada'].includes(entry.acao)"));
    assert.ok(js.indexOf("'adiada', 'reagendada'") < js.indexOf('const trail = trailOf(item), first'));
    assert.ok(js.includes("document.addEventListener('keydown', escape)") && js.includes("document.removeEventListener('keydown', escape)"));
    assert.ok(js.includes('while (r.queue[r.index] && !exists('));
});
test('histórico fica à vista, fora de Detalhes', () => {
    const html = read('index.html');
    assert.ok(html.indexOf('id="historyListContainer"') < html.indexOf('class="dp-details"'));
    assert.equal(html.split('id="historyListContainer"').length, 2);
});
