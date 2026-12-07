import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8');
const scope = { Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Promise };
vm.runInNewContext(`${ler('cadernos-core.js')}; this.C = KingCadernosCore;`, scope);
const { C } = scope;
const js = ler('cadernos.js'), css = ler('cadernos.css');

test('largura da folha: Média 52rem, Larga 72rem (padrão) e Total, lembrada no aparelho', () => {
    assert.match(js, /media: \['Média', '52rem'\], larga: \['Larga', '72rem'\], total: \['Total', '100%'\]/);
    assert.match(js, /lerPref\('qg_caderno_largura', 'larga'\)/);
    assert.match(js, /guardarPref\('qg_caderno_largura'/);
    assert.match(css, /\.cad-folha \{[^}]*max-width:var\(--cad-largura,72rem\)/);
    assert.match(css, /\.cad-dica \{[^}]*max-width:var\(--cad-largura,72rem\)/);
    assert.doesNotMatch(css, /max-width:46rem|max-width:60rem/);
    assert.match(css, /\.cad-layout\.foco \.cad-leitura \{[^}]*var\(--cad-largura/);
    assert.match(css, /\.cad-layout\.larg-total\.foco \{ padding-inline:24px; \}/);
    assert.match(css, /\.cad-layout\.expandido:not\(\.foco\) \.cad-lista \{ display:none; \}/);
});

test('letra A−/A+ muda o tamanho e a altura da linha do papel pautado juntos', () => {
    assert.match(js, /data-letra="-1"[^>]*>A−/);
    assert.match(js, /data-letra="1"[^>]*>A\+/);
    assert.match(js, /setProperty\('--cad-linha'/);
    assert.match(css, /\.cad-folha \{ --linha:var\(--cad-linha,28px\);/);
    assert.match(css, /\.cad-editor \{[^}]*font-size:var\(--cad-letra,1\.02rem\);[^}]*line-height:var\(--linha,28px\)/);
    assert.match(js, /lerPref\('qg_caderno_letra'/);
    assert.match(js, /redesenharTinta\(\);\n    \}\n    function mudarAjuste/);
});

test('Cornell: coluna de 22% (150 a 240px), recolhível e em cima no tablet em pé e no celular', () => {
    assert.match(css, /\.cad-cornell \{ grid-template-columns:clamp\(150px,22%,240px\) minmax\(0,1fr\); \}/);
    assert.match(css, /\.cad-layout\.cornell-fechado \.cad-cornell \{ grid-template-columns:44px minmax\(0,1fr\); \}/);
    assert.match(css, /counter\(cad-q\)/);
    assert.match(css, /@media \(max-width:900px\), \(orientation:portrait\) and \(max-width:1100px\) \{\n    \.cad-cornell, \.cad-layout\.cornell-fechado \.cad-cornell \{ grid-template-columns:minmax\(0,1fr\)/);
    assert.match(js, /lerPref\('qg_caderno_cornell', 'aberto'\)/);
    const html = C.render(C.MODELO).html || C.render(C.MODELO);
    assert.match(String(html), /<div class="cad-cornell"><aside class="cad-bloco b-chave"[^]*data-cornell-x/);
});

test('o botão de recolher não vai para o texto salvo nem para o PDF/Word', () => {
    const md = C.MODELO;
    assert.doesNotMatch(md, /cornell-x/);
    assert.match(js, /script, \.cad-cornell-x'\)/);
    assert.match(js, /\.katex-mathml, \.cad-bloco-x, \.cad-cornell-x,/);
    assert.match(css, /@media print \{ .cad-ajustes, .cad-lista-btn, \.cad-cornell-x \{ display:none !important; \}/);
});

test('botão Fechar/Abrir lista no topo do caderno: fechada, o caderno usa toda a largura e o site lembra', () => {
    assert.match(js, /class="qg-btn light cad-lista-btn" data-cad-expandir/);
    assert.match(js, /ajuste\.expandido \? 'Abrir lista' : 'Fechar lista'/);
    assert.match(js, /guardarPref\('qg_caderno_expandido', ajuste\.expandido \? '1' : '0'\)/);
    assert.ok(css.includes("html body > main:has(#caderno-revisao.active .cad-layout.expandido:not(.foco)) > * { max-width:none; }"));
    assert.match(css, /\.cad-layout\.painel-lista\.expandido:not\(\.foco\) \.cad-lista \{ display:block; \}/);
});
