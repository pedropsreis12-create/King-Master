import test from 'node:test';
import assert from 'node:assert/strict';
import '../checklist-data.js';
import '../checklist-core.js';
import '../limpeza-conteudos-core.js';

const C = globalThis.KingChecklistCore, L = globalThis.KingLimpezaConteudos;

// Conta "bagunçada": as 10 matérias do checklist + sobras antigas em Matemática.
function conta() {
    const data = { cycleItems: [], historyItems: [], revisoesItems: [], cadernoErrosItems: [] };
    C.upgrade(data);
    const mat = data.cycleItems.find(s => s.base === 'matematica');
    const fund = mat.topicos[0], [ass1, ass2] = C.items(fund);
    mat.topicos.push(
        { id: 'velho-1', nome: ass1.nome, concluido: true, questoes: 10, acertos: 7 },        // nome de assunto, feito
        { id: 'velho-2', nome: ass2.nome.toUpperCase() + ' ', concluido: false },              // nome de assunto, outra grafia
        { id: 'velho-3', nome: fund.nome, questoes: 3, acertos: 1 },                           // conteúdo repetido
        { id: 'velho-4', nome: 'Coisa que não existe no checklist' },                          // vai para conferir
        { id: 'velho-5', nome: 'coisa que não existe no checklist' },                          // repetida da de cima
        { ...fund, id: 'velho-6', questoes: 2 },                                               // mesmo conteúdo (mesma base) duas vezes
    );
    data.historyItems.push(
        { id: 1, subjectId: mat.id, topicId: 'velho-1', tempoSegundos: 1800 },
        { id: 2, subjectId: mat.id, topicId: 'velho-4', tempoSegundos: 600 },
        { id: 3, subjectId: mat.id, topicId: 'velho-3', tempoSegundos: 300 },
    );
    data.revisoesItems.push({ id: 'r1', topicId: 'velho-2', assunto: ass2.nome });
    return { data, mat, fund, ass1, ass2 };
}
const tempo = data => data.historyItems.reduce((n, h) => n + h.tempoSegundos, 0);

test('reconstrói com exatamente os 167 conteúdos do checklist', () => {
    const { data, mat } = conta();
    assert.equal(L.precisa(data), true);
    const antes = mat.topicos.length;
    const resumo = L.aplicar(data);
    assert.equal(data.cycleItems.reduce((n, s) => n + s.topicos.length, 0), 167);
    assert.equal(mat.topicos.length, C.list().find(e => e.key === 'matematica').contents.length);
    assert.deepEqual(mat.topicos.map(t => t.base), C.list().find(e => e.key === 'matematica').contents.map(c => c.base), 'na ordem do checklist');
    assert.equal(resumo.materias[0].antes, antes);
    assert.equal(L.precisa(data), false, 'roda uma vez só');
});

test('sobras com nome de assunto viram o assunto certo, mantendo o feito e as ligações', () => {
    const { data, fund, ass1, ass2 } = conta();
    const resumo = L.aplicar(data);
    assert.equal(resumo.movidos, 2);
    const item1 = C.items(fund).find(i => i.id === ass1.id), item2 = C.items(fund).find(i => i.id === ass2.id);
    assert.equal(item1.feito, true, 'o que estava feito continua feito');
    assert.equal(item2.feito, false);
    const sessao = data.historyItems.find(h => h.id === 1);
    assert.equal(sessao.topicId, fund.id);
    assert.equal(sessao.itemId, ass1.id, 'a sessão passa para o assunto');
    assert.equal(data.revisoesItems[0].topicId, fund.id);
    assert.equal(data.revisoesItems[0].itemId, ass2.id, 'a revisão passa para o assunto');
    assert.equal(fund.questoes, 15, 'questões somadas: 10 + 3 + 2');
});

test('repetidos viram um; o resto vai para Para conferir; nenhum tempo some', () => {
    const { data, mat } = conta();
    const total = tempo(data);
    const resumo = L.aplicar(data);
    assert.equal(tempo(data), total, 'tempo estudado igual');
    assert.equal(data.historyItems.length, 3, 'nenhuma sessão apagada');
    assert.equal(resumo.juntados, 3, 'conteúdo repetido por nome, por base e a sobra repetida');
    assert.equal(mat.paraConferir.length, 1);
    assert.equal(mat.paraConferir[0].id, 'velho-4');
    assert.equal(data.historyItems.find(h => h.id === 3).topicId, mat.topicos[0].id, 'sessão do conteúdo repetido foi para o conteúdo');
    const pend = L.pendentes(data);
    assert.equal(pend[0].segundos, 600, 'a lista mostra o tempo estudado no item');
});

test('Para conferir: juntar vira assunto do conteúdo escolhido; apagar mantém o tempo na matéria', () => {
    const { data, mat } = conta();
    L.aplicar(data);
    const destino = mat.topicos[2];
    assert.equal(L.juntar(data, mat.id, 'velho-4', destino.id), true);
    assert.ok(C.items(destino).some(i => i.nome === 'Coisa que não existe no checklist'));
    const sessao = data.historyItems.find(h => h.id === 2);
    assert.equal(sessao.topicId, destino.id);
    assert.ok(sessao.itemId);
    assert.equal(mat.paraConferir, undefined);

    const outra = conta();
    L.aplicar(outra.data);
    assert.equal(L.apagar(outra.data, outra.mat.id, 'velho-4'), true);
    assert.equal(tempo(outra.data), 2700, 'o tempo continua');
    assert.equal(outra.data.historyItems.find(h => h.id === 2).subjectId, outra.mat.id, 'continua na matéria');
});

test('conta já arrumada não muda', () => {
    const data = { cycleItems: [] };
    C.upgrade(data);
    assert.equal(L.precisa(data), false);
});

test('nome "Conteúdo - Assunto" vai para o assunto certo, mesmo quando o assunto se repete em outro conteúdo', () => {
    const { data, mat } = conta();
    const entry = C.list().find(e => e.key === 'matematica');
    const repetidos = entry.contents.flatMap(c => c.items.map(i => [c, i])).filter(([, i], _, all) => all.filter(([, j]) => C.key(j.nome) === C.key(i.nome)).length > 1);
    const [conteudo, assunto] = repetidos[0] || [entry.contents[1], entry.contents[1].items[0]];
    mat.topicos.push({ id: 'velho-7', nome: `${conteudo.name} - ${assunto.nome}`, concluido: true });
    data.historyItems.push({ id: 9, subjectId: mat.id, topicId: 'velho-7', tempoSegundos: 900 });
    L.aplicar(data);
    const sessao = data.historyItems.find(h => h.id === 9), dono = mat.topicos.find(t => t.base === conteudo.base);
    assert.equal(String(sessao.topicId), String(dono.id));
    assert.equal(sessao.itemId, assunto.id);
    assert.ok(!(mat.paraConferir || []).some(t => t.id === 'velho-7'));
});
