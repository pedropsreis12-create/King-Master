// Revisões: primeira revisão em 1 dia (1 → 3 → 7), perguntas de verdade e nota gravada (desfazer só em 10 s).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../revisoes-core.js';
import '../memoria-core.js';
import '../cadernos-core.js';

const Rev = globalThis.KingRevisoesCore, Memory = globalThis.KingMemoriaCore, Cad = globalThis.KingCadernosCore, DAY = 86400000;
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const js = ler('revisoes.js'), nuvem = ler('cloud-sync.js'), css = ler('revisoes.css');

/* ---------- 1. primeira revisão mais cedo ---------- */
test('assunto novo: 1 dia, depois 3, depois 7; daí cresce como antes; Esqueci volta para 1 dia', () => {
    assert.equal(Rev.FIRST_INTERVAL, 1);
    let dias = Rev.FIRST_INTERVAL;
    const caminho = [dias];
    for (let i = 0; i < 4; i++) { dias = Rev.next(dias, 'facil').interval; caminho.push(dias); }
    assert.deepEqual(caminho, [1, 3, 7, 18, 45]);
    assert.deepEqual([1, 3].map(n => Rev.next(n, 'esforco').interval), [3, 7], 'Com esforço também sobe a escada 1 → 3 → 7');
    assert.equal(Rev.next(7, 'esforco').interval, 8);
    for (const n of [1, 3, 7, 45]) assert.deepEqual(Rev.next(n, 'esqueci'), { interval: 1, mastered: false, weak: true });
});
test('revisão relâmpago: a primeira (1 dia) conta só ~5 minutos na Sessão do dia', () => {
    assert.equal(Rev.FLASH_MINUTES, 5);
    assert.match(js, /if \(!item\.respostas\?\.length && intervalOf\(item\) === 1\) list\.at\(-1\)\.minutes = Core\.FLASH_MINUTES;/);
});
test('memória: sem questões feitas começa em 100% e marca 70% no dia da revisão (1 dia depois)', () => {
    const dia = '2026-12-01', estudo = new Date(`${dia}T12:00:00`).getTime(), topic = { id: 't1' };
    const history = [{ topicId: 't1', dataISO: dia, tempoSegundos: 1500 }];
    assert.equal(Memory.strength(topic, { history, now: estudo }), 100);
    assert.equal(Memory.strength(topic, { history, now: estudo + DAY }), 70);
    // Com questões, a força inicial ainda depende do acerto.
    assert.ok(Memory.strength({ id: 't1', questoes: 10, acertos: 5 }, { history, now: estudo }) < 100);
    // Esqueci: a força volta a marcar 70% já no dia seguinte.
    const reviews = [{ topicId: 't1', historicoRevisoes: [{ acao: 'esqueci', em: estudo + 3 * DAY, proximo: 1 }] }];
    assert.equal(Memory.strength(topic, { history, reviews, now: estudo + 4 * DAY }), Math.round(.6 * (.85 + .15 * .75) * Memory.curve(1, 1) * 100));
});
test('revisões que já existiam não mudam de data (não reagenda)', () => {
    const antiga = { id: 1764000000000, criadoEm: 1764000000000 }, nova = { id: Date.now(), criadoEm: Date.now() };
    assert.equal(Rev.legacy(antiga), true);
    assert.equal(Rev.legacy(nova), false);
    assert.equal(Rev.legacy({ id: 1764000000000 }), true, 'sem criadoEm usa o id (que é a hora da criação)');
    assert.equal(Rev.LEGACY_FIRST, 7);
    // A de 24h antiga continua aparecendo em 7 dias; as novas seguem a data marcada (1 dia).
    assert.match(js, /return first && Core\.legacy\(item\) \? Core\.addDays\(item\.dataEstudo, Core\.LEGACY_FIRST\) : item\.dataAlvo;/);
    assert.match(js, /return Math\.max\(Core\.legacy\(item\) \? Core\.LEGACY_FIRST : Core\.FIRST_INTERVAL, planned \|\| 0\);/);
});

/* ---------- 2. perguntas de verdade ---------- */
test('a pergunta genérica "quais são os pontos deste conteúdo" saiu', () => {
    assert.doesNotMatch(js, /quais são os \$\{points\.length\} pontos/);
    assert.doesNotMatch(js, /o que você lembra deste conteúdo\?/);
});
test('caderno: Perguntas de revisão e Perguntas-chave viram as perguntas; o resto é a resposta', () => {
    const texto = '> [!chave] Perguntas-chave\n> - O que é mol?\n> - Como balancear uma equação?\n\n> [!notas] Anotações\n> Mol é a unidade de quantidade de matéria: 6,02 × 10²³ partículas.\n\n> [!revisao] Perguntas de revisão\n> 1. Quanto vale a constante de Avogadro?';
    const lido = Cad.perguntasRevisao(texto);
    assert.deepEqual(lido.perguntas, ['Quanto vale a constante de Avogadro?', 'O que é mol?', 'Como balancear uma equação?'], 'primeiro as de revisão, depois as perguntas-chave');
    assert.match(lido.resposta, /6,02/);
    assert.doesNotMatch(lido.resposta, /Avogadro\?|O que é mol/, 'as perguntas não aparecem na resposta');
    assert.deepEqual(Cad.perguntasRevisao(Cad.MODELO), { perguntas: [], resposta: '' }, 'o caderno-modelo vazio não tem perguntas nem resposta');
});
test('ordem: questões do banco (ENEM primeiro); depois as perguntas do caderno; sem nenhuma das duas, IA (guardada)', () => {
    const prep = js.slice(js.indexOf('async function prepare('), js.indexOf('const questionsHtml'));
    assert.ok(prep.indexOf('bankQuestions(entry)') < prep.indexOf('const own = cadernoQuestions(entry.topic'));
    assert.ok(prep.indexOf('const own = cadernoQuestions(entry.topic') < prep.indexOf('kingGemini.perguntasRevisao'));
    assert.match(prep, /const saved = savedIa\(entry\.topic\);\n\s*if \(saved\) Object\.assign\(c, saved\);/, 'usa as guardadas antes de pedir de novo');
    assert.match(prep, /iaStore\(\)\[entry\.topic\.id\] = \{ em: Date\.now\(\), itens \};\n\s*save\(\);/);
    assert.match(js, /Core\.pickQuestions\(pool, \{ count: quizSize\(\), answered, log: entry\.topic\.revisoesQuestoes \|\| \[\], rankOf \}\)/);
    assert.match(js, /const rankOf = q => isEnem\(q\) \? 0 : \{ vest: 1, militar: 2, imp: 2, ia: 3 \}/);
    assert.match(js, /window\.KingTreino\.embed\(run\.node\.querySelector\('\.rv-question'\), question/, 'questões respondidas ali mesmo');
});
test('IA: usa o Gemini que o site já tem, sem chave no código, 3 perguntas curtas com resposta', () => {
    assert.match(nuvem, /const modeloPerguntasRevisao = aiSdk\.getGenerativeModel\(firebaseAI, \{/);
    assert.match(nuvem, /async perguntasRevisao\(payload = \{\}\) \{\n\s*if \(!await appCheckReady\)/);
    assert.match(nuvem, /responseSchema: S\.object\(\{ properties: \{ perguntas: S\.array/);
    assert.match(nuvem, /\.filter\(item => item\.p\.length >= 8 && item\.r\)\.slice\(0, 3\)/);
    assert.doesNotMatch(nuvem + js, /anthropic|claude-api|x-api-key/i);
});
test('a resposta só aparece depois de tentar: botão "Ver resposta"', () => {
    assert.match(js, /data-rv="check">Ver resposta<\/button>/);
    const extra = js.slice(js.indexOf('function drawExtra('), js.indexOf('function missesHtml('));
    assert.doesNotMatch(extra, /answerHtml|questionsHtml\(c\.perguntas, true\)/, 'antes de conferir não mostra resposta');
    assert.match(js, /questionsHtml\(c\.perguntas, false\)/, 'perguntas sem resposta antes de conferir');
    assert.match(css, /\.rv-qs \{/);
});

/* ---------- 3. sem trocar a nota depois ---------- */
test('nota gravada: só leitura até a próxima data', () => {
    const item = { historicoRevisoes: [{ acao: 'adiada', em: 1 }, { acao: 'esforco', em: 5, proximo: 3 }] };
    assert.deepEqual(Rev.lastGrade(item), { answer: 'esforco', at: 5, next: 3 });
    assert.equal(Rev.locked(item, '2026-12-10', '2026-12-08'), true);
    assert.equal(Rev.locked(item, '2026-12-08', '2026-12-08'), false, 'no dia marcado volta a ter botões');
    assert.equal(Rev.locked({ historicoRevisoes: [{ acao: 'adiada', em: 1 }] }, '2026-12-10', '2026-12-08'), false, 'sem nota não trava');
    assert.match(js, /if \(lockedBy\(item\)\) return null;/, 'rate recusa nota nova');
    assert.match(js, /r\.card\.locked = Boolean\(r\.card\.lockedBy\);/);
    assert.match(js, /if \(Core\.locked\(item, dueOf\(item\), today\(\)\)\) return item;/);
    assert.match(js, /Até lá, esta revisão fica só para leitura\./);
    assert.match(js, /rate\(\) \{ if \(!c\.locked && !c\.graded\) grade\(entry, button\.dataset\.answer\); \}/);
});
test('desfazer só nos primeiros 10 segundos (clique errado)', () => {
    assert.equal(Rev.UNDO_MS, 10000);
    assert.match(js, /\}, Core\.UNDO_MS\);/);
    assert.match(js, /if \(Date\.now\(\) - at > Core\.UNDO_MS \+ 500\) return showToast/);
    const script = ler('script.js');
    assert.match(script, /function mostrarDesfazer\(mensagem, desfazer, prazoMs = 8000\)/);
    assert.match(script, /setTimeout\(\(\) => barra\.remove\(\), prazoMs\)/);
});
test('a nota sai do acerto (menos de 50%, 50 a 79%, 80% ou mais), mas dá para trocar antes de confirmar', () => {
    assert.equal(Rev.gradeOf(0, 3), 'esqueci');
    assert.equal(Rev.gradeOf(1, 3), 'esqueci');
    assert.deepEqual([[3, 7], [3, 6], [4, 5], [6, 8], [7, 8], [0, 0]].map(([r, t]) => Rev.gradeOf(r, t)), ['esqueci', 'esforco', 'facil', 'esforco', 'facil', '']);
    assert.equal(Rev.gradeOf(2, 3), 'esforco');
    assert.equal(Rev.gradeOf(3, 3), 'facil');
    assert.equal(Rev.gradeOf(2, 2), 'facil');
    assert.match(js, /if \(quiz\.total && !c\.pick\) c\.pick = Core\.gradeOf\(quiz\.right, quiz\.total\);/);
    assert.match(js, /confirm\(\) \{ if \(!c\.locked && !c\.graded && c\.pick\) grade\(entry, c\.pick, \{ stay: true \}\); \}/);
    assert.match(js, /quiz\.total \? '<button type="button" class="qg-btn" data-rv="confirm">Confirmar nota<\/button>' : grades\(\)/, 'sem questões, escolhe a nota como antes');
});
test('Revisei no caderno também respeita a nota gravada', () => {
    assert.match(js, /if \(!created && lockedBy\(item\)\) return \{ locked: true, date: dueOf\(item\) \};/);
    assert.match(ler('cadernos.js'), /if \(resultado\?\.locked\) \{ state\.msg = `Este conteúdo já foi revisado e a nota ficou gravada\./);
});
test('a Sessão do dia continua com erros e flashcards (draw de cada tipo existe)', () => {
    for (const fn of ['drawReview', 'drawQuick', 'loadError', 'drawError', 'settle', 'after', 'keepRule', 'twin', 'drawCard']) assert.ok(js.includes(`function ${fn}(`), fn);
});
