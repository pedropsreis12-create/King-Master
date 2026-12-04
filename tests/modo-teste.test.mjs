import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const codigo = fs.readFileSync(new URL('../modo-teste.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cloud = fs.readFileSync(new URL('../cloud-sync.js', import.meta.url), 'utf8');
const warmup = fs.readFileSync(new URL('../auth-warmup.js', import.meta.url), 'utf8');

// Navegador de mentira: um Storage simples guardando tudo num objeto.
function navegador(search) {
    class Storage {
        getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; }
        setItem(k, v) { this[k] = String(v); }
        removeItem(k) { delete this[k]; }
        clear() { for (const k of Object.keys(this)) delete this[k]; }
    }
    const localStorage = new Storage();
    localStorage.qg_pedro_data = '{"real":true}';
    const ctx = { Storage, localStorage, sessionStorage: new Storage(), location: { search }, URLSearchParams, console };
    ctx.window = ctx;
    vm.runInNewContext(codigo, ctx);
    return ctx;
}

test('sem ?teste nada muda: o site lê os dados reais', () => {
    const w = navegador('');
    assert.equal(w.KING_TESTE, false);
    assert.equal(w.localStorage.getItem('qg_pedro_data'), '{"real":true}');
});

test('com ?teste os dados reais nunca são lidos, trocados nem apagados', () => {
    const w = navegador('?teste');
    assert.equal(w.KING_TESTE, true);
    assert.equal(w.localStorage.getItem('qg_pedro_data'), null, 'não enxerga o real');
    w.localStorage.setItem('qg_pedro_data', '{"teste":true}');
    assert.equal(w.localStorage['kmteste:qg_pedro_data'], '{"teste":true}');
    w.localStorage.removeItem('qg_pedro_data');
    w.localStorage.setItem('outra', '1');
    w.localStorage.clear();
    assert.equal(w.localStorage.qg_pedro_data, '{"real":true}', 'o real continua intacto');
    assert.equal(w.localStorage['kmteste:outra'], undefined, 'limpar só apaga o teste');
});

test('o modo teste carrega antes de tudo e desliga conta e nuvem', () => {
    const primeiro = html.match(/<script src="([^"?]+)/)[1];
    assert.equal(primeiro, 'modo-teste.js');
    assert.ok(cloud.indexOf('if (window.KING_TESTE) {') < cloud.indexOf("import('https://www.gstatic.com/firebasejs"), 'decide antes de abrir o Firebase');
    assert.ok(warmup.includes('if (window.KING_TESTE) return;'));
});
