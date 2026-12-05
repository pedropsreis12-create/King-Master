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
const base = () => ({ cycleItems: [
    { id: 's1', subject: 'Física', topicos: [{ id: 't1', nome: 'Leis de Newton', itens: [{ id: 'fis-1', nome: 'Inércia' }, { id: 'fis-2', nome: 'Ação e reação' }] }, { id: 't2', nome: 'Óptica', base: 'fis-opt', itens: [] }] },
    { id: 's2', subject: 'Química', topicos: [] }
] });

test('árvore mostra toda matéria > conteúdo > assunto, com ou sem caderno', () => {
    const data = base();
    const nota = C.criar(data, { subjectId: 's1', topicId: 't1', itemId: 'fis-2' }, { makeId });
    C.salvar(data, nota.id, { texto: 'Para toda ação existe uma reação igual e contrária.' });
    const arv = C.arvore(data, { indice: new Map([['fis-opt', { assunto: 'fis-opt', arquivo: 'cadernos/fis/optica.md' }]]) });
    assert.equal(arv.length, 2);
    const [leis, optica] = arv[0].conteudos;
    // "Conteúdo inteiro" + 2 assuntos.
    assert.deepEqual(copia(leis.linhas.map(l => l.item?.nome || 'inteiro')), ['inteiro', 'Inércia', 'Ação e reação']);
    assert.deepEqual(copia(leis.linhas.map(l => l.tem)), [false, false, true]);
    assert.equal(leis.comCaderno, 1);
    assert.equal(optica.linhas[0].tem, true); // caderno em arquivo do conteúdo
    assert.equal(arv[0].comCaderno, 2);
    // Qualquer assunto é achado pela chave, mesmo sem caderno.
    const inercia = C.porChave(data, leis.linhas[1].chave);
    assert.equal(inercia.item.nome, 'Inércia');
    assert.equal(inercia.nota, null);
});

test('abrir um assunto não cria caderno; só escrever cria', () => {
    const data = base();
    const linha = C.porChave(data, C.arvore(data)[0].conteudos[0].linhas[1].chave);
    assert.equal(linha.nota, null);
    assert.equal(C.ensure(data).notas.length, 0);
    C.abriu(data, linha.chave, 1000);
    assert.equal(C.ensure(data).notas.length, 0);
    const nota = C.criar(data, { subjectId: 's1', topicId: 't1', itemId: 'fis-1' }, { makeId });
    C.salvar(data, nota.id, { texto: 'Um corpo em repouso tende a ficar em repouso.' });
    assert.equal(C.porChave(data, linha.chave).tem, true);
});

test('busca acha o trecho sem ligar para acento e maiúscula', () => {
    const t = C.trecho('A **Inércia** é a tendência de um corpo manter o estado. Inércia de novo.', 'inercia', 20);
    assert.equal(t.achado, 'Inércia');
    assert.equal(t.antes, 'A ');
    assert.equal(t.vezes, 2);
    assert.match(t.depois, /^ é a tendência/);
    assert.equal(C.trecho('nada aqui', 'inercia'), null);
    assert.equal(C.trecho('qualquer', 'a'), null); // termo curto demais
    const r = C.buscar([{ chave: 'a', titulo: 'Óptica', texto: 'Luz e espelhos' }, { chave: 'b', titulo: 'Leis', texto: 'reflexão da luz, luz de novo, luz' }, { chave: 'c', titulo: 'Outro', texto: 'sem nada' }], 'LUZ');
    assert.deepEqual(copia(r.map(x => x.chave)), ['b', 'a']);
    assert.equal(C.buscar([{ chave: 'a', titulo: 'Óptica geométrica', texto: '' }], 'optica')[0].chave, 'a');
});

test('continuar de onde parei guarda os 3 últimos, sem repetir', () => {
    const data = base();
    ['a', 'b', 'c', 'a', 'd'].forEach((k, i) => C.abriu(data, k, i));
    assert.deepEqual(copia(C.recentes(data).map(r => r.chave)), ['d', 'a', 'c']);
});

test('migração faz cópia, desfaz por 7 dias sem perder o texto novo e depois limpa a cópia', () => {
    const data = base();
    const nota = C.criar(data, { subjectId: 's1', topicId: 't1', itemId: 'fis-1' }, { makeId, now: 10 });
    C.salvar(data, nota.id, { texto: 'Texto antigo' }, 20);
    C.destacar(data, { alvo: `nota:${nota.id}`, quote: 'antigo', offset: 6, cor: 'verde' }, 30);
    const antes = copia(C.ensure(data).notas);
    assert.equal(C.migrar(data, 1000), true);
    assert.equal(C.migrar(data, 2000), false); // só uma vez
    assert.deepEqual(copia(C.ensure(data).notas), antes); // migrar não mexe no texto
    C.salvar(data, nota.id, { texto: 'Texto novo' }, 3000);
    C.ensure(data).destaques = [];
    assert.equal(C.podeDesfazer(data, 1000 + 6 * 864e5), true);
    assert.equal(C.desfazerMigracao(data, 4000), true);
    assert.equal(C.nota(data, nota.id).texto, 'Texto antigo');
    assert.equal(C.ensure(data).destaques.length, 1);
    // O texto novo ficou guardado em Versões.
    assert.ok(C.versoes(data, nota.id).some(v => v.texto === 'Texto novo'));
    assert.equal(C.desfazerMigracao(data, 5000), false);
    const outro = base(); C.migrar(outro, 0);
    assert.equal(C.podeDesfazer(outro, 8 * 864e5), false);
    assert.equal(C.limparMigracao(outro, 8 * 864e5), true);
    assert.equal(C.ensure(outro).migracao.copia, undefined);
    // O backup em JSON não leva a cópia da migração.
    assert.equal(JSON.parse(C.backup(data)).migracao, undefined);
});

test('atalho "Abrir caderno" no Hoje, cronômetro, Sessão do dia, Matérias e Mapa da memória; sem o "Novo caderno" de 3 listas', () => {
    assert.match(ler('hoje.js'), /data-hj="caderno"[\s\S]*abrirConteudo/);
    assert.match(ler('estudo.js'), /data-fc-caderno[\s\S]*abrirSobre/);
    const rev = ler('revisoes.js');
    assert.match(rev, /data-rv="caderno"/);
    assert.match(rev, /data-cad-top[\s\S]*abrirConteudo/);
    assert.match(ler('materias.js'), /data-mt="caderno"/);
    const tela = ler('cadernos.js');
    assert.doesNotMatch(tela, /data-cad="novo"|cadNovo/);
    assert.match(tela, /Continuar de onde parei/);
    assert.match(tela, /async function abrirConteudo\(subjectId, topicId, itemId = ''\)/);
});
