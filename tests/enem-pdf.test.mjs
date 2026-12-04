import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { gabaritoDoTexto, desdeslocar, pareceTexto, corrigirFontes } from '../scripts/enem-pdf/extrair.mjs';

const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8');
const scope = { window: { addEventListener() {} }, document: { readyState: 'complete', addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }, localStorage: { getItem: () => null, setItem() {} }, setTimeout, clearTimeout, Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Promise };
vm.runInNewContext(`${ler('subject-icons.js')}; ${ler('questoes-assuntos.js')}; ${ler('questoes-banco.js')}; this.B = window.KingQuestoesBanco;`, scope);
const { B } = scope;
const PASTA = new URL('../dados/questoes-enem/', import.meta.url);
const provas = fs.readdirSync(PASTA).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(new URL(f, PASTA), 'utf8')));

test('lê o gabarito oficial, inclusive questão anulada', () => {
    const g = gabaritoDoTexto('QUESTÃO GABARITO\n 91   B        136   E\n 92   ANULADO  137   A\n 93 C');
    assert.deepEqual({ ...g }, { 91: 'B', 136: 'E', 92: null, 137: 'A', 93: 'C' });
});

test('desfaz as fontes com códigos deslocados e só aceita quando vira português', () => {
    assert.equal(desdeslocar('FRQVWUXomR'), 'construção');
    assert.equal(desdeslocar('FR'), 'co');
    assert.equal(desdeslocar('a b'.replace(/[a-z]/g, c => String.fromCharCode(c.charCodeAt(0) - 29))), 'a b', 'espaço de verdade continua espaço');
    assert.ok(pareceTexto('a construção da casa é para o povo'));
    assert.ok(!pareceTexto('xqz wkp ttr'));
    const deslocado = 'de uma casa para o povo'.replace(/[a-z]/g, c => String.fromCharCode(c.charCodeAt(0) - 29)).replace(/ /g, '\u0003');
    const paginas = [{ itens: [{ s: deslocado, fn: 'f1' }, { s: '\u0003\u0004\u0005', fn: 'f2' }, { s: 'normal', fn: 'f3' }] }];
    const ilegiveis = corrigirFontes(paginas);
    assert.match(paginas[0].itens[0].s, /^de uma casa para o povo/);
    assert.ok(ilegiveis.has('f2') && paginas[0].itens[1].ileg, 'símbolos sem conserto viram imagem');
    assert.equal(paginas[0].itens[2].s, 'normal');
});

test('as provas guardadas têm 5 alternativas, gabarito e imagens que existem', () => {
    assert.ok(provas.length >= 20, `só ${provas.length} provas`);
    let total = 0;
    for (const p of provas) {
        assert.match(p.prova, /^https:\/\/download\.inep\.gov\.br\//, `${p.id} sem PDF oficial`);
        for (const q of p.questoes) {
            total++;
            assert.equal(q.alternativas.length, 5, `${p.id} ${q.n}`);
            assert.ok(q.anulada || (q.correta >= 0 && q.correta < 5), `${p.id} ${q.n} sem gabarito`);
            const imagens = [...q.contexto.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map(m => m[1]).concat(q.alternativas.map(a => a.imagem).filter(Boolean));
            for (const img of imagens) assert.ok(fs.existsSync(new URL(`../${img}`, import.meta.url)), `falta ${img}`);
            for (const img of imagens) assert.ok(B.markdown(`![x](${img})`).includes('<img'), `o site recusaria ${img}`);
        }
    }
    assert.ok(total >= 1500, `só ${total} questões`);
});

test('o índice do banco aponta para questões que existem, sem repetir e só de Matemática e Natureza', () => {
    const existentes = new Set(provas.flatMap(p => p.questoes.filter(q => !q.anulada).map(q => `${p.id}:${q.n}`)));
    const vistas = new Set();
    for (const disc of ['matematica', 'geometria', 'estatistica', 'fisica', 'quimica', 'biologia', 'historia', 'portugues']) {
        const { provas: nomes, q } = JSON.parse(ler(`dados/questoes/${disc}.json`));
        for (const [fonte, ref, , , p, ano] of q.filter(l => l[0] === 3)) {
            assert.ok(['matematica', 'geometria', 'estatistica', 'fisica', 'quimica', 'biologia'].includes(disc), `${ref} em ${disc}`);
            assert.ok(existentes.has(ref), `${ref} não existe`);
            assert.ok(!vistas.has(ref), `${ref} repetida`);
            assert.equal(nomes[p], 'ENEM'); assert.ok(ano >= 2010 && ano <= 2025); assert.equal(fonte, 3);
            vistas.add(ref);
        }
    }
    assert.equal(vistas.size, existentes.size);
    const resumo = JSON.parse(ler('dados/questoes/resumo.json')).total;
    assert.equal(resumo.fisica, JSON.parse(ler('dados/questoes/fisica.json')).q.length);
});

test('questão do PDF vira cartão com o nome da aplicação', () => {
    const q = { n: 140, contexto: 'Texto\n\n![figura](dados/questoes-enem/img/2016-ppl-d2/140-1.webp)', alternativas: 'ABCDE'.split('').map(letra => ({ letra, texto: `alt ${letra}`, imagem: '' })), correta: 3 };
    const c = B.normalizarProvaPdf({ ano: 2016, aplicacao: 'PPL' }, q);
    assert.equal(c.rotulo, 'ENEM 2016 PPL · questão 140');
    assert.equal(c.correta, 3); assert.ok(c.temImagem);
    assert.equal(B.normalizarProvaPdf({ ano: 2024, aplicacao: 'regular' }, q).rotulo, 'ENEM 2024 · questão 140');
    assert.equal(B.normalizarProvaPdf({ ano: 2024, aplicacao: 'regular' }, { ...q, anulada: true }), null);
    assert.equal(B.normalizarProvaPdf({ ano: 2024, aplicacao: 'regular' }, undefined), null);
    assert.doesNotMatch(B.markdown('![x](dados/questoes-enem/img/../../segredo.webp)'), /<img/, 'só aceita o caminho das figuras');
    assert.doesNotMatch(B.markdown('![x](https://outro.site/a.png)'), /<img/);
});

test('"Ver resolução" em toda questão e, quando erra, explica o passo onde a alternativa falha', () => {
    assert.equal(B.chaveResolucao('enemp-x:1', null, 2), 'enemp-x:1', 'antes de responder: resolução geral');
    assert.equal(B.chaveResolucao('enemp-x:1', 2, 2), 'enemp-x:1', 'acertou: a mesma resolução geral');
    assert.equal(B.chaveResolucao('enemp-x:1', 0, 2), 'enemp-x:1:A', 'errou: uma por alternativa marcada');
    const tela = ler('questoes.js');
    assert.match(tela, /data-qs="peek"/);
    assert.match(tela, /Ver resolução/);
    assert.match(tela, /hide \? '' : peek\(c\)/, 'no simulado o botão não aparece antes de entregar');
    const ia = ler('cloud-sync.js');
    assert.match(ia, /passo em que a alternativa \$\{chosen\} falha/);
    assert.doesNotMatch(ler('questoes-banco.js'), /AIza|sk-ant-/, 'nenhuma chave no código');
});
