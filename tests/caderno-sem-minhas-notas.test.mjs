// Caderno: a folha "Minhas notas" sai dos cadernos com conteúdo do Code; o texto antigo vira nota presa ao último parágrafo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../cadernos-core.js';

const C = globalThis.KingCadernosCore;
const tela = fs.readFileSync(new URL('../cadernos.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('a folha some só onde há conteúdo do Code (e volta se o arquivo não carregou)', () => {
    assert.match(tela, /const temCode = a => !!a\?\.arquivo && !\(partesArquivo && !partesArquivo\.secoes\.length\);/);
    assert.match(tela, /const folha = temCode\(a\) \|\| \(soLer && !nota\) \? '' :/, 'sem folha');
    assert.match(tela, /proprio\.titulos\.length && !temCode\(a\) \? \[\{ nivel: 2, texto: 'Minhas notas', id: 'cad-minhas' \}/, 'sem item no sumário');
    assert.match(tela, /a\.nota && !temCode\(a\) \? `<button type="button" class="qs-link cad-perigo" data-cad="apagar">/, 'sem "Apagar minhas notas"');
    // Cadernos sem arquivo do Code continuam com a folha para escrever.
    assert.match(tela, /<section class="cad-nota">/);
    assert.match(tela, /contenteditable="true" spellcheck="true" data-editor/);
});
test('texto antigo vira nota presa ao último parágrafo, uma vez só, com cópia antes', () => {
    const data = {}; C.ensure(data);
    const id = 'destaque-minhas-n1', fim = { alvo: 'arq:mat-01.9#s3', quote: 'Último parágrafo do caderno.', offset: 40 };
    const d = C.prenderNota(data, { id, ...fim, texto: 'Meu resumo antigo' });
    assert.equal(d.soNota, true);
    assert.equal(d.nota, 'Meu resumo antigo');
    assert.equal(C.faixas(data, fim.alvo, 'x'.repeat(40) + fim.quote)[0].nota, 'Meu resumo antigo', 'aparece no fim do trecho (papelzinho)');
    // Rodar de novo (outro aparelho) não duplica.
    C.prenderNota(data, { id, ...fim, texto: 'Meu resumo antigo' });
    assert.equal(C.destaques(data, fim.alvo).length, 1);
    assert.match(tela, /guardada\.virouNota \|\| !texto\) return;/, 'uma vez só');
    assert.match(tela, /KingAutoBackup\?\.snapshot\?\.\('Caderno: Minhas notas vira nota presa'\)/, 'cópia de segurança antes');
    assert.match(tela, /o texto inteiro continua em Mais > Versões/, 'texto longo não se perde');
    assert.match(tela, /const bloco = \[\.\.\.area\.querySelectorAll\('p, li'\)\]\.filter\(x => x\.textContent\.trim\(\)\)\.at\(-1\) \|\| area;/, 'último parágrafo');
});
test('IA sem a folha: resposta vira nota presa (ao trecho ou ao fim do caderno)', () => {
    assert.match(tela, /if \(!area\) return temCode\(a\) \? iaComoNota\(/);
    assert.match(tela, /data-ia-guardar disabled>Guardar como nota/);
    assert.match(tela, /if \(!editorAberto\(\) && !temCode\(atual\(\)\)\)/);
});
