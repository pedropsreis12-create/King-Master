import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Sem depender do fim de linha do Windows (CRLF) ou do Linux (LF).
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const scope = { Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Promise };
vm.runInNewContext(`${ler('cadernos-core.js')}; this.C = KingCadernosCore;`, scope);
const { C } = scope;
const js = ler('cadernos.js'), css = ler('cadernos.css');

test('tela simples: largura Larga (72rem) e letra fixas, sem botões de largura, letra, papel ou caneta', () => {
    assert.match(js, /larga: \['Larga', '72rem'\]/);
    assert.match(js, /largura: 'total',\s*letra: 1,/, 'sem sobra à direita: folha na largura toda');
    assert.match(js, /const papelAtual = \(\) => 'liso';/);
    for (const resto of ['data-largura="', 'data-letra="', 'data-papel="', 'data-caneta aria', 'data-cad="foco"', 'Arquivo de ', 'Revisado ${']) assert.ok(!js.includes(resto), resto);
    assert.match(js, /<details class="cad-sumario"><summary>/, 'sumário começa fechado');
    assert.match(css, /\.cad-folha \{[^}]*max-width:var\(--cad-largura,72rem\)/);
    assert.match(css, /\.cad-dica \{[^}]*max-width:var\(--cad-largura,72rem\)/);
    assert.doesNotMatch(css, /max-width:46rem|max-width:60rem/);
    assert.match(css, /\.cad-layout\.foco \.cad-leitura \{[^}]*var\(--cad-largura/);
    assert.match(css, /\.cad-layout\.larg-total\.foco \{ padding-inline:24px; \}/);
    assert.match(css, /\.cad-layout\.expandido:not\(\.foco\) \.cad-lista \{ display:none; \}/);
});

test('letra fixa: tamanho e altura da linha continuam vindo do mesmo ajuste', () => {
    assert.match(js, /setProperty\('--cad-linha'/);
    assert.match(css, /\.cad-folha \{ --linha:var\(--cad-linha,28px\);/);
    assert.match(css, /\.cad-editor \{[^}]*font-size:var\(--cad-letra,1\.02rem\);[^}]*line-height:var\(--linha,28px\)/);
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
    assert.match(css, /@media print \{ .cad-ajustes, .cad-seta, \.cad-cornell-x \{ display:none !important; \}/);
});

test('setinha ao lado da lista abre e fecha a lista; o caderno usa toda a largura e o site lembra', () => {
    assert.ok(!js.includes('cad-lista-btn'), 'botão Fechar lista saiu do topo');
    assert.match(js, /<\/aside><button type="button" class="cad-seta" data-cad-expandir aria-pressed="\$\{ajuste\.expandido\}"/);
    assert.match(css, /\.cad-layout \{ display:grid; grid-template-columns:minmax\(240px,300px\) 22px minmax\(0,1fr\);/);
    assert.match(css, /\.cad-layout\.expandido:not\(\.foco\) \{ grid-template-columns:22px minmax\(0,1fr\); \}/);
    assert.match(css, /\.cad-seta::before \{ content:'‹'; \}\n\.cad-seta\[aria-pressed="true"\]::before \{ content:'›'; \}/);
    assert.match(css, /\.cad-seta \{ display:none !important; \}\n\s*\.cad-layout\.expandido:not\(\.foco\) \{ grid-template-columns:minmax\(0,1fr\); \}/, 'no celular não há setinha');
    assert.match(js, /guardarPref\('qg_caderno_expandido', ajuste\.expandido \? '1' : '0'\)/);
    assert.ok(css.includes("html body > main:has(#caderno-revisao.active) > * { max-width:none; }"));
    assert.match(css, /\.cad-layout\.painel-lista\.expandido:not\(\.foco\) \.cad-lista \{ display:block; \}/);
});
