import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Sem depender do fim de linha do Windows (CRLF) ou do Linux (LF).
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const scope = { Date, Math, Number, String, Array, Object, JSON, RegExp, Set, Map, Promise };
vm.runInNewContext(`${ler('cadernos-core.js')}; this.C = KingCadernosCore;`, scope);
const { C } = scope;
let n = 0; const makeId = p => `${p}-${++n}`;
const DIA = 864e5;

function montar() {
    const data = { outra: 'coisa', cycleItems: [{ id: 's1' }] };
    const a = C.criar(data, { subjectId: 's1', topicId: 't1', itemId: 'fis-1', texto: 'Texto A' }, { makeId, now: 1000 });
    const b = C.criar(data, { subjectId: 's1', topicId: 't2', itemId: 'fis-2', texto: 'Texto B' }, { makeId, now: 1000 });
    C.salvar(data, a.id, { texto: 'Texto A2' }, 5000);
    C.ensure(data).destaques.push({ id: 'd1', alvo: `nota:${a.id}`, quote: 'Texto', cor: 'amarelo' });
    C.ensure(data).anotacoes.push({ id: 'anot:arq:x', alvo: 'arq:x', texto: 'oi', em: 1 });
    C.addTraco(data, { alvo: `nota:${b.id}`, pts: [[1, 1], [5, 5]], w: 600 }, 2000, makeId);
    return { data, a, b };
}

test('apagar tudo tira textos, versões, destaques, anotações e traços, e não mexe no resto do appData', () => {
    const { data } = montar();
    const antes = JSON.stringify(C.ensure(data));
    assert.equal(C.apagarTudo(data, 10 * DIA), 2);
    const box = C.ensure(data);
    for (const campo of ['notas', 'versoes', 'destaques', 'anotacoes', 'tinta']) assert.deepEqual([...box[campo]], [], campo);
    assert.equal(data.outra, 'coisa');
    assert.equal(box.lixeira.total, 2);
    assert.equal(JSON.stringify(box.lixeira.copia.notas), JSON.stringify(JSON.parse(antes).notas));
    assert.equal(C.apagarTudo(data, 10 * DIA), 0, 'sem nada para apagar, não troca a cópia');
    assert.equal(box.lixeira.total, 2);
});

test('recuperar devolve tudo igual dentro de 7 dias; depois a cópia some', () => {
    const { data } = montar();
    const antes = JSON.parse(JSON.stringify(C.ensure(data)));
    C.apagarTudo(data, 10 * DIA);
    assert.equal(C.podeRecuperar(data, 16 * DIA), true);
    assert.equal(C.recuperarTudo(data, 16 * DIA), true);
    const box = JSON.parse(JSON.stringify(C.ensure(data)));
    for (const campo of ['notas', 'versoes', 'destaques', 'anotacoes', 'tinta']) assert.deepEqual(box[campo], antes[campo], campo);
    assert.equal(box.lixeira, undefined);

    C.apagarTudo(data, 20 * DIA);
    assert.equal(C.limparLixeira(data, 26 * DIA), false);
    assert.equal(C.podeRecuperar(data, 27.1 * DIA), false);
    assert.equal(C.recuperarTudo(data, 27.1 * DIA), false);
    assert.equal(C.limparLixeira(data, 27.1 * DIA), true);
    assert.equal(C.ensure(data).lixeira, undefined);
});

test('recuperar depois de escrever de novo no mesmo assunto: o texto novo vira versão, nada se perde', () => {
    const { data, a } = montar();
    C.apagarTudo(data, 10 * DIA);
    const novo = C.criar(data, { subjectId: 's1', topicId: 't1', itemId: 'fis-1', texto: 'Escrevi de novo' }, { makeId, now: 11 * DIA });
    C.recuperarTudo(data, 12 * DIA);
    const box = C.ensure(data);
    assert.equal(box.notas.filter(x => x.itemId === 'fis-1').length, 1, 'um caderno só por assunto');
    assert.equal(C.nota(data, novo.id).texto, 'Texto A2');
    assert.ok(box.versoes.some(v => v.notaId === novo.id && v.texto === 'Escrevi de novo'));
    assert.ok(box.destaques.some(d => d.alvo === `nota:${novo.id}`), 'destaque passa para o caderno de agora');
    assert.equal(C.nota(data, a.id), null);
});

test('na tela: botão com confirmação, aviso para recuperar e rascunhos limpos', () => {
    const js = ler('cadernos.js');
    assert.match(js, /data-cad="apagar-tudo">\$\{B\.ph\('trash'\)\} Apagar todos os cadernos/);
    assert.match(js, /'apagar-tudo'\(\) \{[^]*confirm\(/);
    assert.match(js, /salvarAgora\(\); clearTimeout\(timerSalvar\);[^]*C\.apagarTudo\(appData\)/);
    assert.match(js, /qg_caderno_rascunho:/);
    assert.match(js, /data-cad="recuperar-tudo">Recuperar cadernos/);
    assert.match(js, /mostrarDesfazer\?\.\(/);
    assert.match(js, /C\.limparLixeira\(appData\)/);
});

test('na nuvem: apagar tudo num aparelho continua apagado depois de juntar com o outro', () => {
    const window = {};
    vm.runInNewContext(ler('cloud-state.js'), { window, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, JSON, Date, Math, Number, String, Array, Object, Set, Map });
    const { data: base } = montar();
    const local = JSON.parse(JSON.stringify(base)), remoto = JSON.parse(JSON.stringify(base));
    C.apagarTudo(local, 10 * DIA);
    const junto = window.KingCloudState.mergeData(JSON.parse(JSON.stringify(base)), local, remoto);
    assert.deepEqual([...junto.cadernosRevisao.notas], []);
    assert.deepEqual([...junto.cadernosRevisao.tinta], []);
    assert.equal(junto.cadernosRevisao.lixeira.total, 2);
});

test('a folha aberta não salva por cima: apagar e recuperar soltam o editor antes', () => {
    const js = ler('cadernos.js');
    assert.match(js, /function soltarEditor\(\) \{[^}]*clearTimeout\(timerSalvar\); timerSalvar = 0;/);
    assert.match(js, /C\.apagarTudo\(appData\)[^]*soltarEditor\(\); render\(\);/);
    assert.match(js, /'recuperar-tudo'\(\) \{\n[^\n]*\n\s*soltarEditor\(\);/);
});

test('"Continuar de onde parei" também esvazia e volta ao recuperar', () => {
    const { data, a } = montar();
    C.abriu(data, a.itemId, 3000);
    C.apagarTudo(data, 10 * DIA);
    assert.deepEqual([...C.ensure(data).recentes], []);
    C.recuperarTudo(data, 11 * DIA);
    assert.equal(C.ensure(data).recentes[0].chave, a.itemId);
});
