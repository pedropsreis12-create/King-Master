// Cronômetro: folha de distrações (anota sem pausar, "Para depois" no fim do bloco, Agenda) e modo foco (tela cheia, saída da aba).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../checklist-core.js';

const Core = globalThis.KingChecklistCore;
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const js = ler('estudo.js'), script = ler('script.js'), dp = ler('desempenho.js');
const trecho = (de, ate) => js.slice(js.indexOf(de), js.indexOf(ate, js.indexOf(de)));

test('anotar pensamento: botão sempre visível e tecla N; Enter guarda e volta, sem pausar', () => {
    assert.match(js, /id="fcThought" aria-keyshortcuts="N"[^`]*Anotar pensamento/);
    assert.match(js, /\(event\.key === 'n' \|\| event\.key === 'N'\) && !event\.ctrlKey/);
    assert.match(js, /!event\.target\.closest\('input, textarea, select, \[contenteditable="true"\]'\)/, 'N não atrapalha a digitação');
    const anotar = trecho('function anotarPensamento()', '/* Marcar como feito');
    assert.doesNotMatch(anotar, /toggleTimer|isRunning = false|pausar/i, 'não pausa o cronômetro');
    assert.match(anotar, /caixa\.addEventListener\('submit'/, 'Enter envia');
    assert.match(anotar, /seg\.distracoes = \(Number\(seg\.distracoes\) \|\| 0\) \+ 1/, 'conta por bloco');
});
test('fim do bloco: lista "Para depois" com feito, apagar e Agenda; contagem vai para o registro', () => {
    assert.match(js, /<section class="es-depois" data-depois hidden><\/section>/);
    assert.match(js, /listaDepois\(node\.querySelector\('\[data-depois\]'\)\)/);
    for (const acao of ['feito', 'agenda', 'apagar']) assert.match(js, new RegExp(`data-dp-acao="${acao}"`));
    assert.match(js, /appData\.agendamentoItems = \[\.\.\.\(appData\.agendamentoItems \|\| \[\]\), \{ id: [^}]*title: item\.texto, date: dataLocalISO\(\)/, 'vai para a Agenda de hoje');
    assert.match(js, /mostrarDesfazer\(\{ apagar: 'Apagado\.', feito: 'Feito\.', agenda: 'Mandado para a Agenda de hoje\.' \}/);
    assert.match(js, /\.\.\.\(i \? \{\} : stats\)/, 'contagem só no primeiro trecho do bloco');
    assert.match(script, /for \(const campo of \['distracoes', 'foraSegundos', 'foraDescontado'\]\) if \(Number\(detalhes\?\.\[campo\]\) > 0\)/);
    assert.equal((js.match(/fimDoBloco\(\)/g) || []).length, 3, 'zera ao salvar, registrar depois e descartar');
});
test('saída da aba: detectada, perguntada e descontada (nunca negativo)', () => {
    assert.equal(Core.saida(12), null, 'menos de 30 s não pergunta');
    assert.deepEqual(Core.saida(45), { segundos: 45, texto: '45 s' });
    assert.deepEqual(Core.saida(185), { segundos: 185, texto: '3 min' });
    assert.deepEqual(Core.descontar(1200, 180), { segundos: 1020, tirado: 180 });
    assert.deepEqual(Core.descontar(100, 180), { segundos: 0, tirado: 100 });
    assert.match(js, /document\.addEventListener\('visibilitychange'/);
    assert.match(js, /if \(document\.hidden\) \{ if \(zen && isRunning && currentMode === 'estudo'\) saiuEm = Date\.now\(\); return; \}/);
    assert.match(js, /UI\.modal\('fcSaiu', `Você saiu por \$\{s\.texto\}`/);
    assert.match(js, /data-saiu="estudo">Era do estudo<\/button><button type="button" class="qg-btn" data-saiu="descontar">Descontar do tempo/);
    assert.match(js, /seg\.foraSeg = \(Number\(seg\.foraSeg\) \|\| 0\) \+ s\.segundos/, 'tempo fora conta à parte');
});
test('modo foco: tela cheia entrando e saindo, só o essencial e a dica do bloqueador', () => {
    assert.match(js, /await focus\.requestFullscreen\?\.\(\)/);
    assert.match(js, /await document\.exitFullscreen\(\)/);
    assert.match(js, /document\.addEventListener\('fullscreenchange'/);
    assert.match(js, /if \(zen\) modoFoco\(false\);/, 'fechar a tela sai do modo foco');
    assert.match(js, /LeechBlock/);
    const css = ler('hoje.css');
    assert.match(css, /\.fc\.zen \.fc-aside, \.fc\.zen \.fc-types/);
    assert.match(css, /\.fc\.zen \.fc-zen-tip \{ display: block; \}/);
});
test('análise: blocos com mais distrações e tempo fora, no período', () => {
    const h = [
        { dataISO: '2026-12-07', materia: 'Física', distracoes: 4, foraSegundos: 120, foraDescontado: 120 },
        { dataISO: '2026-12-08', materia: 'Química', distracoes: 1 },
        { dataISO: '2026-12-08', materia: 'Biologia', foraSegundos: 300 },
        { dataISO: '2026-12-08', materia: 'Sem nada' },
        { dataISO: '2026-11-20', materia: 'Antes', distracoes: 9 },
    ];
    const r = { from: '2026-12-07', to: '2026-12-13' };
    assert.deepEqual(Core.blocosDistraidos(h, r).map(x => x.materia), ['Física', 'Química', 'Biologia']);
    assert.deepEqual(Core.resumoFora(h, r), { blocos: 3, distracoes: 5, fora: 420, descontado: 120 });
    assert.match(dp, /\$\{metasHtml\(today\)\}\$\{distracoesHtml\(r\)\}/);
    assert.match(dp, /Blocos com mais distrações/);
});
