import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8');
const scope = { Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Promise };
vm.runInNewContext(`${ler('cadernos-core.js')}; this.C = KingCadernosCore;`, scope);
const { C } = scope;
const copia = v => JSON.parse(JSON.stringify(v));
let n = 0;
const makeId = p => `${p}-${++n}`;

test('criar e salvar guardam o caderno sem apagar o resto do appData', () => {
    const data = { cycleItems: [{ id: 's1' }], historyItems: [{ id: 1 }] };
    const nota = C.criar(data, { subjectId: 's1', topicId: 't1', itemId: 'fis-03.2', titulo: 'Leis de Newton' }, { now: 1000, makeId });
    assert.equal(nota.titulo, 'Leis de Newton');
    assert.equal(nota.status, 'rascunho');
    assert.deepEqual(copia(data.historyItems), [{ id: 1 }]);
    // O mesmo assunto devolve o mesmo caderno (um por assunto).
    assert.equal(C.criar(data, { subjectId: 's1', topicId: 't1', itemId: 'fis-03.2' }, { makeId }).id, nota.id);
    const r = C.salvar(data, nota.id, { texto: '## Inércia\nUm corpo parado continua parado.', fonte: 'Aula 3', status: 'revisado' }, 2000);
    assert.equal(r.versao, true);
    assert.equal(r.item.fonte, 'Aula 3');
    assert.equal(r.item.status, 'revisado');
    // Salvar igual não cria versão nova.
    assert.equal(C.salvar(data, nota.id, { texto: '## Inércia\nUm corpo parado continua parado.' }, 3000).versao, false);
    assert.throws(() => C.criar(data, { subjectId: 's1' }), /Escolha/);
});

test('versões: guarda até 10, mostra a mais nova primeiro e restaurar não perde a atual', () => {
    const data = {};
    const nota = C.criar(data, { subjectId: 's', topicId: 't', itemId: 'mat-01.1' }, { now: 1, makeId });
    for (let i = 1; i <= 14; i++) C.salvar(data, nota.id, { texto: `texto ${i}` }, 100 + i);
    const lista = C.versoes(data, nota.id);
    assert.equal(lista.length, C.MAX_VERSOES);
    assert.equal(lista[0].texto, 'texto 14');
    const antiga = lista.at(-1);
    C.restaurar(data, nota.id, antiga.id, 500);
    assert.equal(C.nota(data, nota.id).texto, antiga.texto);
    const depois = C.versoes(data, nota.id);
    assert.equal(depois[0].texto, antiga.texto);
    assert.ok(depois.some(v => v.texto === 'texto 14'), 'a versão que estava antes continua guardada');
    assert.throws(() => C.restaurar(data, nota.id, 'nao-existe'), /não encontrada/);
});

test('destaques: pinta, acha o trecho mesmo se o texto mudar de lugar, e a borracha apaga', () => {
    const data = {}, alvo = 'nota:abc', texto = 'A força resultante é igual a massa vezes aceleração.';
    const d = C.destacar(data, { alvo, quote: 'massa vezes aceleração', offset: texto.indexOf('massa'), cor: 'verde' }, 10);
    C.destacar(data, { alvo, quote: 'força', offset: 2, cor: 'roxo' }, 11);
    let f = C.faixas(data, alvo, texto);
    assert.equal(f.length, 2);
    assert.equal(f.find(x => x.id === d.id).de, texto.indexOf('massa'));
    assert.equal(f.find(x => x.id !== d.id).cor, 'amarelo', 'cor desconhecida vira amarelo');
    // Texto ganhou uma frase no começo: o destaque é achado pelo trecho.
    const novo = `Revisão. ${texto}`;
    assert.equal(C.faixas(data, alvo, novo).find(x => x.id === d.id).de, novo.indexOf('massa'));
    // Borracha num ponto dentro de "massa".
    const p = texto.indexOf('massa') + 2;
    assert.equal(C.apagarDestaques(data, alvo, texto, p, p + 1), 1);
    f = C.faixas(data, alvo, texto);
    assert.equal(f.length, 1);
    assert.equal(C.destacar(data, { alvo, quote: '   ' }), null);
    // Anotação por seção do arquivo, sem mexer no arquivo.
    C.anotar(data, 'arq:fis-03.2#inercia', 'Lembrar do ônibus freando');
    assert.equal(C.anotacao(data, 'arq:fis-03.2#inercia'), 'Lembrar do ônibus freando');
    C.anotar(data, 'arq:fis-03.2#inercia', 'Trocada');
    assert.equal(data.cadernosRevisao.anotacoes.length, 1);
    assert.equal(data.cadernosRevisao.anotacoes[0].id, 'anot:arq:fis-03.2#inercia');
    C.anotar(data, 'arq:fis-03.2#inercia', '');
    assert.equal(C.anotacao(data, 'arq:fis-03.2#inercia'), '');
});

test('revisei guarda as datas sem repetir e apagar devolve uma cópia para desfazer', () => {
    const data = {};
    const a = C.criar(data, { subjectId: 's', topicId: 't', itemId: 'bio-01.1' }, { makeId });
    const b = C.criar(data, { subjectId: 's', topicId: 't', itemId: 'bio-01.2' }, { makeId });
    C.salvar(data, b.id, { relacionados: [a.id] });
    C.revisei(data, a.id, '2026-12-01');
    C.revisei(data, a.id, '2026-12-01');
    C.revisei(data, a.id, '2026-12-04');
    assert.deepEqual(copia(C.nota(data, a.id).revisadoEm), ['2026-12-01', '2026-12-04']);
    C.destacar(data, { alvo: `nota:${a.id}`, quote: 'x', offset: 0 });
    const volta = C.apagar(data, a.id);
    assert.equal(C.nota(data, a.id), null);
    assert.equal(volta.nota.id, a.id);
    assert.equal(volta.destaques.length, 1);
    assert.deepEqual(copia(C.nota(data, b.id).relacionados), []);
});

test('Markdown: títulos com id para o sumário, tabela, fórmula e nada de HTML perigoso', () => {
    const md = '# Título\n## Leis de Newton\nTexto **forte** e $F = m \\cdot a$.\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n$$E = mc^2$$\n\n<script>alert(1)</script>\n![x](javascript:alert(1))\n![esquema](cadernos/img/newton.svg)\n- um\n  - dois';
    const { html, titulos } = C.render(md, { prefixo: 'p' });
    assert.deepEqual(copia(titulos.map(t => [t.nivel, t.texto])), [[1, 'Título'], [2, 'Leis de Newton']]);
    assert.match(html, /<h2 id="p-leis-de-newton"/);
    assert.match(html, /<strong>forte<\/strong>/);
    assert.match(html, /\$F = m \\cdot a\$/);
    assert.match(html, /<table>/);
    assert.match(html, /cad-formula/);
    assert.match(html, /src="cadernos\/img\/newton.svg"/);
    assert.doesNotMatch(html, /<script|javascript:/);
    assert.match(html, /&lt;script&gt;/);
});

test('arquivo do caderno é dividido em seções pelo ## e lê o cabeçalho', () => {
    const arq = C.lerArquivo('---\nassunto: fis-03.2\ntitulo: Leis de Newton\n---\nIntro\n## 2026-12-01 · Inércia\nA\n## 2026-12-04 · Inércia\nB');
    assert.equal(arq.meta.assunto, 'fis-03.2');
    assert.deepEqual(copia(arq.secoes.map(s => s.id)), ['inicio', '2026-12-01-inercia', '2026-12-04-inercia']);
});

test('IA: usa só o texto dos cadernos e avisa quando está vazio ou só tem imagem', () => {
    const r = C.fonteIa([{ titulo: 'A', texto: 'Inércia: um corpo tende a manter o movimento.' }, { titulo: 'B', texto: '![foto](nimg:abc123)' }, { titulo: 'C', texto: '' }]);
    assert.deepEqual(Array.from(r.usadas), ['A']);
    assert.deepEqual(Array.from(r.vazias), ['B', 'C']);
    assert.match(r.texto, /Inércia/);
    assert.equal(C.fonteIa([{ titulo: 'B', texto: '![foto](nimg:abc123)' }]).texto, '');
});

test('revisão da semana (segunda a domingo) e do mês pegam os assuntos estudados no período', () => {
    assert.deepEqual(copia(C.periodo('semana', '2026-12-04')), { de: '2026-11-30', ate: '2026-12-06' });
    assert.deepEqual(copia(C.periodo('mes', '2026-12-04')), { de: '2026-12-01', ate: '2026-12-31' });
    const hist = [{ dataISO: '2026-12-02', topicId: 't1', itemId: 'fis-03.2' }, { dataISO: '2026-11-20', topicId: 't2' }];
    const e = C.estudados(hist, C.periodo('semana', '2026-12-04'));
    assert.deepEqual([...e.conteudos], ['t1']);
    assert.deepEqual([...e.assuntos], ['fis-03.2']);
});

test('backup e Word saem completos', () => {
    const data = {};
    const a = C.criar(data, { subjectId: 's', topicId: 't', itemId: 'q-1', titulo: 'Ácidos', texto: 'pH < 7' }, { makeId });
    const json = JSON.parse(C.backup(data));
    assert.equal(json.notas[0].id, a.id);
    const doc = C.word('Ácidos', '<p>pH &lt; 7</p>', 'Química');
    assert.match(doc, /<h1>Ácidos<\/h1>/);
    assert.match(doc, /urn:schemas-microsoft-com:office:word/);
});

test('o site liga o caderno às revisões, ao menu, ao service worker e à CSP do KaTeX', () => {
    const rv = ler('revisoes.js'), nav = ler('king-nav.js'), html = ler('index.html'), sw = ler('sw.js'), ui = ler('cadernos.js');
    assert.match(nav, /\['caderno-revisao', 'Caderno de Revisão'\]/);
    assert.match(html, /<section id="caderno-revisao"/);
    assert.match(html, /cadernos-core\.js\?v=/);
    assert.match(html, /script-src 'self'[^;]*https:\/\/cdn\.jsdelivr\.net/);
    assert.match(rv, /data-rv="caderno"/);
    assert.match(rv, /rateTopic/);
    assert.match(ler('materias.js'), /data-mt="caderno"/);
    assert.match(sw, /\/cadernos\/[\s\S]{0,120}cache: 'no-store'/);
    assert.match(ui, /integrity: 'sha384-/, 'KaTeX com verificação de integridade');
    assert.doesNotMatch(ui, /AIza[0-9A-Za-z_-]{20,}/, 'sem chave de API');
});
