// Caderno: nota presa ao destaque (estilo Kindle), papelzinho, painel "Minhas marcações" e migração das anotações por seção.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../cadernos-core.js';

const C = globalThis.KingCadernosCore;
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const tela = ler('cadernos.js'), css = ler('cadernos.css');
const TEXTO = 'A inércia é a tendência de um corpo manter seu estado. O ônibus freia e o passageiro vai para frente.';
const novo = () => { const data = {}; C.ensure(data); return data; };

test('criar, editar e apagar a nota de um destaque (a nota fica no destaque, não na seção)', () => {
    const data = novo(), alvo = 'arq:fis#inercia';
    const d = C.destacar(data, { alvo, quote: 'tendência de um corpo', offset: TEXTO.indexOf('tendência'), cor: 'amarelo' });
    C.notaDoDestaque(data, d.id, '  Lembrar do ônibus  ');
    assert.equal(C.destaquePorId(data, d.id).nota, 'Lembrar do ônibus');
    assert.equal(C.anotacao(data, alvo), '', 'não cria anotação de seção');
    C.notaDoDestaque(data, d.id, 'Trocada');
    assert.equal(C.faixas(data, alvo, TEXTO)[0].nota, 'Trocada');
    C.notaDoDestaque(data, d.id, '');
    assert.equal(C.destaquePorId(data, d.id).nota, undefined, 'apagar a nota mantém o destaque');
    C.apagarDestaque(data, d.id);
    assert.equal(C.destaques(data, alvo).length, 0);
});
test('trocar a cor mantém a nota; borracha não perde nota (vira papelzinho)', () => {
    const data = novo(), alvo = 'nota:n1';
    const d = C.destacar(data, { alvo, quote: 'o passageiro vai para frente', offset: TEXTO.indexOf('o passageiro'), cor: 'amarelo' });
    C.notaDoDestaque(data, d.id, 'Exemplo da 1ª lei');
    C.corDoDestaque(data, d.id, 'verde');
    assert.equal(C.destaquePorId(data, d.id).cor, 'verde');
    assert.equal(C.destaquePorId(data, d.id).nota, 'Exemplo da 1ª lei');
    // O destaque que já cobre o trecho é reaproveitado (por "Anotar" e por trocar a cor).
    const de = TEXTO.indexOf('passageiro');
    assert.equal(C.destaqueEm(data, alvo, TEXTO, de, de + 10).id, d.id);
    C.apagarDestaques(data, alvo, TEXTO, 0, TEXTO.length);
    const ficou = C.destaquePorId(data, d.id);
    assert.ok(ficou?.soNota, 'com nota, sai só a cor');
    assert.equal(ficou.nota, 'Exemplo da 1ª lei');
    assert.equal(C.destaqueEm(data, alvo, TEXTO, de, de + 10), null, 'papelzinho não é reaproveitado como cor');
    C.corDoDestaque(data, d.id, 'rosa');
    assert.equal(C.destaquePorId(data, d.id).soNota, undefined, 'dar cor de novo volta a pintar');
    // Sem nota, a borracha apaga.
    const e = C.destacar(data, { alvo, quote: 'inércia', offset: 2, cor: 'azul' });
    C.apagarDestaques(data, alvo, TEXTO, 0, 10);
    assert.equal(C.destaquePorId(data, e.id), null);
    // Papelzinho que perde a nota some.
    C.tirarCor(data, d.id); C.notaDoDestaque(data, d.id, '');
    assert.equal(C.destaquePorId(data, d.id), null);
});
test('painel: todos os destaques do caderno, filtro por cor e "só com nota"', () => {
    const data = novo();
    const a = C.destacar(data, { alvo: 'arq:fis#s1', quote: 'inércia', cor: 'amarelo' }, 1);
    C.destacar(data, { alvo: 'arq:fis#s2', quote: 'ônibus', cor: 'verde' }, 2);
    C.destacar(data, { alvo: 'nota:n1', quote: 'corpo', cor: 'verde' }, 3);
    C.destacar(data, { alvo: 'arq:qui#s1', quote: 'outro caderno', cor: 'verde' }, 4);
    C.notaDoDestaque(data, a.id, 'nota');
    const alvos = ['nota:n1', 'arq:fis#'];
    assert.equal(C.marcacoes(data, alvos).length, 3);
    assert.deepEqual(C.marcacoes(data, alvos, { cor: 'verde' }).map(d => d.quote), ['ônibus', 'corpo']);
    assert.deepEqual(C.marcacoes(data, alvos, { soComNota: true }).map(d => d.quote), ['inércia']);
    assert.match(tela, /data-cad="marcacoes">\$\{B\.ph\('bookmark-simple'\)\} Minhas marcações/);
    assert.match(tela, /data-mc-nota[^`]*Só com nota/);
    assert.match(tela, /if \(b\.dataset\.mcIr\) \{ node\.close\(\); return irParaDestaque\(b\.dataset\.mcIr\); \}/, 'tocar leva ao trecho');
});
test('migração: anotação da seção vira nota presa ao primeiro parágrafo (uma vez só, sem duplicar)', () => {
    const data = novo(), alvo = 'arq:fis#inercia';
    C.anotar(data, alvo, 'Minha anotação antiga');
    const d = C.migrarAnotacao(data, alvo, { quote: 'Primeiro parágrafo da seção.', offset: 12 });
    assert.equal(d.nota, 'Minha anotação antiga');
    assert.equal(d.soNota, true, 'sem cor: só o papelzinho');
    assert.equal(d.id, `destaque-anot-${alvo}`, 'id fixo: a nuvem junta sem duplicar');
    assert.equal(C.anotacao(data, alvo), '', 'a anotação antiga sai');
    // Se a anotação voltar de outro aparelho, junta na mesma nota.
    C.anotar(data, alvo, 'Minha anotação antiga');
    C.migrarAnotacao(data, alvo, { quote: 'Primeiro parágrafo da seção.', offset: 12 });
    assert.equal(C.destaques(data, alvo).length, 1);
    assert.equal(C.destaques(data, alvo)[0].nota, 'Minha anotação antiga');
    assert.equal(C.migrarAnotacao(data, 'arq:x#y', { quote: 'p' }), null, 'sem anotação, nada muda');
    assert.match(tela, /KingAutoBackup\?\.snapshot\?\.\('Caderno: anotações das partes viram notas presas'\)/, 'cópia antes de migrar');
    assert.doesNotMatch(tela, /Anotar nesta parte/, 'a caixa do fim da seção saiu');
});
test('tela: barra com 4 cores + Anotar, papelzinho, balão, revisão esconde, flashcards ignoram papelzinho', () => {
    assert.match(tela, /data-f="anotar" title="Anotar neste trecho">\$\{B\.ph\('note-pencil'\)\}<span>Anotar<\/span>/);
    assert.match(tela, /C\.destaqueEm\(appData, alvo, t\.el\.textContent, t\.de, t\.ate\) \|\| C\.destacar\(appData, \{ alvo, quote: t\.quote, offset: t\.off, cor: 'amarelo'/, 'Anotar cria destaque amarelo');
    assert.match(tela, /abrirBalao\(d\.id, \{ focar: true \}\)/);
    assert.match(tela, /b\.innerHTML = B\.ph\('file-text'\)/, 'ícone de papel');
    assert.match(tela, /\(pointer: coarse\) and \(orientation: landscape\)/, 'na margem no tablet deitado');
    assert.match(tela, /const papel = e\.target\.closest\('\[data-papel\]'\);\n\s+if \(papel\) return abrirBalao/);
    assert.match(tela, /if \(state\.revisao\) return;\n\s+const camada/, 'revisão: sem papelzinho');
    assert.match(tela, /if \(state\.revisao \|\| !C\.destaquePorId/, 'revisão: sem balão');
    assert.match(tela, /if \(f\.soNota\) continue;/, 'papelzinho não pinta');
    assert.doesNotMatch(ler('flashcards.js'), /destaques\.filter|syncHighlights/, 'destaque nenhum vira cartão sozinho');
    assert.ok(css.includes('.cad-papel::before') && css.includes('.cad-balao {'));
});
