// Os blocos do modelo (Perguntas-chave, Anotações, Resumo, Perguntas de revisão) saem de todos os cadernos
// quando estão vazios. O que o aluno escreveu fica.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('../cadernos-core.js');
const C = globalThis.KingCadernosCore;
const tela = fs.readFileSync(new URL('../cadernos.js', import.meta.url), 'utf8');

test('modelo vazio some; bloco com texto e outros blocos ficam', () => {
    assert.equal(C.semModelo(C.MODELO), '');
    const meu = '## Inércia\n\n' + C.MODELO.replace('> - ', '> - O que é inércia?') + '\n\nNo carro, use o cinto.';
    assert.equal(C.semModelo(meu), '## Inércia\n\n> [!chave] Perguntas-chave\n> - O que é inércia?\n\nNo carro, use o cinto.');
    assert.equal(C.semModelo('> [!formula] Fórmula-chave\n> \n\nOi'), '> [!formula] Fórmula-chave\n> \n\nOi', 'só os 4 blocos do modelo');
    assert.equal(C.semModelo('> [!resumo] Resumo\n> Corpo parado fica parado.'), '> [!resumo] Resumo\n> Corpo parado fica parado.');
    assert.equal(C.semModelo('> [!revisao] Perguntas de revisão\n> 1.\n>\n> 2. '), '');
});

test('limpeza dos cadernos salvos roda uma vez só e não apaga anotações', () => {
    const data = { cadernosRevisao: { notas: [
        { id: 'a', texto: C.MODELO },
        { id: 'b', texto: 'Texto meu\n\n' + C.MODELO.replace('[!notas] Anotações\n> ', '[!notas] Anotações\n> Inércia é manter o estado.') },
        { id: 'c', texto: 'Sem modelo nenhum.' },
    ] } };
    assert.equal(C.limparModelo(data, 5), 2);
    const [a, b, c] = data.cadernosRevisao.notas;
    assert.equal(a.texto, '');
    assert.equal(b.texto, 'Texto meu\n\n> [!notas] Anotações\n> Inércia é manter o estado.');
    assert.equal(c.texto, 'Sem modelo nenhum.');
    assert.equal(c.atualizadoEm, undefined);
    a.texto = C.MODELO; // depois da limpeza, um bloco posto à mão fica
    assert.equal(C.limparModelo(data, 6), 0);
    assert.equal(a.texto, C.MODELO);
});

test('tela: página nova em branco e a limpeza roda ao abrir o Caderno', () => {
    assert.match(tela, /const inicial = nota \? proprio\.html : '<p><br><\/p>';/);
    assert.match(tela, /C\.limparModelo\(appData\)/);
    assert.doesNotMatch(tela, /modeloMd/);
});
