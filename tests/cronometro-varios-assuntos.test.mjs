// Cronômetro: vários assuntos em teoria, questões e revisão; tempo dividido; marcação automática; acertos no total ou por assunto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../checklist-core.js';

const Core = globalThis.KingChecklistCore;
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const js = ler('estudo.js'), script = ler('script.js');
const base = { id: 'sessao-1', seconds: 1801, subjectId: 'm1', topicId: 't1', topic: 'Estados Físicos', itemId: 'a', grupo: 'g1' };

test('três tipos com vários assuntos, até de conteúdos diferentes da mesma matéria', () => {
    for (const tipo of ['teoria', 'questoes', 'revisao']) {
        const parts = Core.splitReview({ ...base, tipoEstudo: tipo, marcados: [{ topicId: 't1', itemId: 'a' }, { topicId: 't1', itemId: '' }, { topicId: 't2', itemId: 'x' }] });
        assert.equal(parts.length, 3, tipo);
        assert.deepEqual(parts.map(p => [p.topicId, p.itemId]), [['t1', 'a'], ['t1', ''], ['t2', 'x']], 'o conteúdo inteiro continua valendo');
        assert.equal(parts[2].topic, '', 'o nome do outro conteúdo vem do próprio conteúdo');
        assert.ok(parts.every(p => p.tipoEstudo === tipo && p.grupo === 'g1' && p.trecho === 'sessao-1'));
    }
    // Formato antigo (revisão, itens do mesmo conteúdo) continua igual.
    const old = Core.splitReview({ ...base, tipoEstudo: 'revisao', itens: ['a', 'b'] });
    assert.deepEqual(old.map(p => [p.topicId, p.itemId]), [['t1', 'a'], ['t1', 'b']]);
    // Um assunto só: um trecho, sem divisão.
    assert.equal(Core.splitReview({ ...base, tipoEstudo: 'teoria' }).length, 1);
    assert.equal(Core.splitReview({ ...base, tipoEstudo: 'questoes', marcados: [{ topicId: 't2', itemId: 'y' }] })[0].itemId, 'y');
});
test('tempo dividido igualmente (a soma fecha exata) e cada pedaço sabe o tamanho do trecho inteiro', () => {
    const parts = Core.splitReview({ ...base, tipoEstudo: 'teoria', marcados: [{ topicId: 't1', itemId: 'a' }, { topicId: 't1', itemId: 'b' }, { topicId: 't2', itemId: '' }] });
    assert.deepEqual(parts.map(p => p.seconds), [601, 600, 600]);
    assert.equal(parts.reduce((n, p) => n + p.seconds, 0), 1801);
    assert.ok(parts.every(p => p.trechoSegundos === 1801 && p.divididoEm === 3));
    assert.match(script, /historico, \{ trechoSegundos: Math\.round\(Number\(detalhes\.trechoSegundos\)\), divididoEm:/);
    assert.match(js, /row\.pending\?\.trechoSegundos \? \{ trechoSegundos: row\.pending\.trechoSegundos, divididoEm: row\.pending\.divididoEm \}/);
});
test('marcação automática: cada assunto marcado vale quando o trecho inteiro tem pelo menos 15 min', () => {
    const topic = { id: 't1', itens: [{ id: 'a', nome: 'A' }, { id: 'b', nome: 'B' }, { id: 'c', nome: 'C' }] };
    let history = [{ topicId: 't1', itemId: 'a', tempoSegundos: 600, trechoSegundos: 1800 }, { topicId: 't1', itemId: 'b', tempoSegundos: 600, trechoSegundos: 1800 }];
    Core.useSessions(() => ({ history, minutes: 15 }));
    let items = Core.items(topic);
    assert.deepEqual(items.map(i => i.feito), [true, true, false], '10 min de um trecho de 30 min conta');
    assert.ok(items[0].auto);
    // Trecho de 12 min dividido em 2: não marca.
    history = [{ topicId: 't1', itemId: 'a', tempoSegundos: 360, trechoSegundos: 720 }];
    assert.equal(Core.items(topic)[0].feito, false);
    // "Já fiz" manual continua igual.
    topic.itens[2].marca = true;
    assert.equal(Core.items(topic)[2].feito, true);
    Core.useSessions(() => ({ history: [], minutes: 15 }));
});
test('questões no total (padrão, dividido igualmente) ou por assunto; acerto nunca passa das questões', () => {
    assert.deepEqual(Core.splitHits(10, 7, 3), [{ questoes: 4, acertos: 3 }, { questoes: 3, acertos: 2 }, { questoes: 3, acertos: 2 }]);
    assert.deepEqual(Core.splitHits(5, 5, 2), [{ questoes: 3, acertos: 3 }, { questoes: 2, acertos: 2 }]);
    assert.deepEqual(Core.splitHits(3, 9, 2), [{ questoes: 2, acertos: 2 }, { questoes: 1, acertos: 1 }]);
    for (const [q, h, n] of [[7, 4, 3], [1, 1, 4], [20, 13, 6]]) { const parts = Core.splitHits(q, h, n); assert.equal(parts.reduce((s, p) => s + p.questoes, 0), q); assert.equal(parts.reduce((s, p) => s + p.acertos, 0), h); assert.ok(parts.every(p => p.acertos <= p.questoes)); }
    assert.match(js, /data-gmode="total"[^`]*>No total</);
    assert.match(js, /data-gmode="each"[^`]*>Por assunto</);
    assert.match(js, /groups\[id\] \|\|= \{ mode: 'total', q: 0, h: 0 \}/, 'no total é o padrão');
    assert.match(js, /applyGroups\(\);\n            const bad = problem\(rows\);/);
});
test('tela: marcar vários em qualquer tipo, o conteúdo inteiro, outro conteúdo e o topo "Estados Físicos + 2 assuntos"', () => {
    assert.match(js, /\(pode marcar vários\)/);
    assert.doesNotMatch(js, /many = seg\.tipo === 'revisao'/, 'não é mais só na revisão');
    assert.match(js, /data-fc-whole[^`]*O conteúdo inteiro/);
    assert.match(js, /Assunto de outro conteúdo/);
    assert.match(js, /Escolha um assunto da mesma matéria/);
    assert.match(js, /\$\{more > 0 \? ` \+ \$\{more\} \$\{more === 1 \? 'assunto' : 'assuntos'\}` : ''\}/);
    assert.match(js, /keep\.length > 1 \? keep : \[\]/, 'trocar o tipo não apaga os marcados');
});
