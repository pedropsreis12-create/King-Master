/* Treino de questões: escolha em árvore, uma questão por tela, verificação, diagnóstico e lista em PDF. */
(() => {
    const Core = window.KingTrainerCore, Check = window.KingChecklistCore, UI = window.KingUI, home = document.getElementById('trainerHome');
    const QB = window.KingQuestoesBanco, A = window.KingQuestoesAssuntos;
    if (!Core || !Check || !UI || !QB || !home) return;
    const { esc } = UI, LETTERS = 'ABCDE';
    const DIF = { 1: 'Fácil', 2: 'Médio', 3: 'Difícil' };
    const state = { selected: new Set(), open: new Set(), mode: 'lista', count: 10, dif: '', only: '', exam: '', year: '', pool: [], loading: false, request: 0, error: '' };
    const target = () => Math.max(30, Number(appData.preferences?.questionTargetSec) || 180);
    const weights = () => appData.preferences?.difficultyMix || Core.MIX;
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

    /* ---------- escolha ---------- */
    function matches(entry, subject, topic, item) {
        if (item) return entry.itemId ? entry.itemId === item.id : Check.key(entry.assuntoNome) === Check.key(item.nome);
        if (topic) return entry.topicId ? String(entry.topicId) === String(topic.id) : (topic.bancos || []).includes(`${entry.disc}.${entry.sub}`) || (entry.assuntoNome && Check.key(entry.assuntoNome) === Check.key(topic.nome));
        return entry.materiaId ? String(entry.materiaId) === String(subject.id) : QB.discDaMateria(subject).includes(entry.disc);
    }
    function targets() {
        const out = [];
        for (const id of state.selected) {
            const [subjectId, topicId, itemId] = id.split('|'), subject = appData.cycleItems.find(s => String(s.id) === subjectId), topic = topicId && subject?.topicos?.find(t => String(t.id) === topicId), item = itemId && topic?.itens?.find(i => i.id === itemId);
            if (subject && (!topicId || topic) && (!itemId || item)) out.push({ subject, topic, item });
        }
        return out;
    }
    async function poolFor(list) {
        const discs = [...new Set(list.flatMap(({ subject, topic }) => [...QB.discDaMateria(subject), ...(topic?.bancos || []).map(k => k.split('.')[0])]))];
        const entries = await QB.entradas(discs);
        return entries.filter(entry => list.some(({ subject, topic, item }) => matches(entry, subject, topic, item)));
    }
    const filtered = () => {
        const done = QB.banco().respondidas;
        return state.pool.filter(e => (!state.dif || String(e.dif) === state.dif) && (!state.exam || e.prova === state.exam) && (!state.year || String(e.ano) === state.year) && (state.only !== 'new' || !done[e.id]) && (state.only !== 'wrong' || (done[e.id] && !done[e.id].ok)));
    };
    async function refresh() {
        const request = ++state.request, list = targets();
        state.error = '';
        if (!list.length) { state.pool = []; state.loading = false; return render(); }
        state.loading = true; render();
        try { const pool = await poolFor(list); if (request === state.request) state.pool = pool; }
        catch (error) { if (request === state.request) { state.pool = []; state.error = error.message; } }
        if (request !== state.request) return;
        state.loading = false;
        if (!state.pool.some(e => e.prova === state.exam)) state.exam = '';
        if (!state.pool.some(e => String(e.ano) === state.year)) state.year = '';
        render();
    }
    function tree() {
        const box = (id, label, extra = '') => `<label class="check"><input type="checkbox" data-pick="${esc(id)}"${state.selected.has(id) ? ' checked' : ''}><span>${esc(label)}</span>${extra}</label>`;
        return appData.cycleItems.map(subject => {
            const sid = String(subject.id), open = state.open.has(sid);
            return `<details class="tr-subject" data-open="${esc(sid)}"${open ? ' open' : ''}><summary><span class="ck-dot" style="--ck-color:${corSegura(subject.color)}"></span>${esc(subject.subject)}</summary>${open ? `<div class="tr-list">${box(sid, 'Matéria inteira')}${(subject.topicos || []).map(topic => { const id = `${sid}|${topic.id}`, items = topic.itens || [], inner = state.open.has(id); return `<div class="tr-topic">${box(id, topic.nome)}${items.length ? `<button type="button" class="qb-link" data-expand="${esc(id)}" aria-expanded="${inner}">${inner ? 'Fechar tópicos' : 'Tópicos'}</button>` : ''}${inner ? `<div class="tr-items">${items.map(item => box(`${id}|${item.id}`, item.nome)).join('')}</div>` : ''}</div>`; }).join('')}</div>` : ''}</details>`;
        }).join('');
    }
    function render() {
        const list = targets(), available = filtered(), years = [...new Set(state.pool.map(e => e.ano).filter(Boolean))].sort((a, b) => b - a), exams = [...new Set(state.pool.map(e => e.prova))].sort();
        const verify = state.mode === 'lista' && list.length === 1 && list[0].topic && !list[0].item;
        const select = (name, label, options, value) => `<label>${label}<select class="cycle-input" data-set="${name}">${UI.options(options, value)}</select></label>`;
        home.innerHTML = `<div class="tr-layout"><section class="king-card"><h2>O que treinar</h2>${appData.cycleItems.length ? tree() : '<p class="king-muted">Cadastre uma matéria ou carregue o checklist em Matérias.</p>'}</section>
            <section class="king-card tr-setup"><h2>Como treinar</h2>
                <div class="king-chips" role="group" aria-label="Modo"><button type="button" data-mode="lista" aria-pressed="${state.mode === 'lista'}">Lista</button><button type="button" data-mode="misturado" aria-pressed="${state.mode === 'misturado'}">Misturado</button></div>
                <div class="eq-grid">${select('count', 'Quantas', [5, 10, 15, 20, 30, 45].map(n => [n, n]), state.count)}${select('dif', 'Dificuldade', [['', 'Equilibrada'], ...Object.entries(DIF)], state.dif)}${select('only', 'Situação', [['', 'Todas'], ['new', 'Só não feitas'], ['wrong', 'Só erradas']], state.only)}${select('exam', 'Prova', [['', 'Todas'], ...exams.map(p => [p, p])], state.exam)}${select('year', 'Ano', [['', 'Todos'], ...years.map(y => [y, y])], state.year)}</div>
                <p class="king-muted" role="status">${state.error ? esc(state.error) : state.loading ? 'Contando questões…' : !list.length ? 'Escolha uma matéria, conteúdo ou tópico.' : `${available.length} ${available.length === 1 ? 'questão disponível' : 'questões disponíveis'}.${verify ? ` Com ${Check.GATE}% ou mais, o conteúdo fica concluído.` : ''}`}</p>
                <button type="button" class="cycle-btn primary tr-start" data-do="start"${state.loading || !available.length ? ' disabled' : ''}>Começar</button>
                ${list.length === 1 && list[0].topic ? '<button type="button" class="cycle-btn" data-do="generate">Criar 5 questões com IA</button>' : ''}
                <button type="button" class="cycle-btn" data-do="pdf"${state.loading || !available.length ? ' disabled' : ''}>Lista em PDF</button>
                <button type="button" class="cycle-btn" data-do="import">Importar prova em PDF</button></section></div>`;
    }
    const take = () => Core.pick(filtered(), { count: state.count, answered: QB.banco().respondidas, weights: weights(), useMix: !state.dif, interleave: state.mode === 'misturado' });

    /* ---------- IA: questões novas de um conteúdo ou tópico ---------- */
    async function generate(subject, topic, item, count = 5) {
        await window.kingGeminiReady;
        if (!window.kingGemini?.generateMockQuestions) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
        const name = item ? `${topic.nome}: ${item.nome}` : topic.nome;
        const avoid = QB.banco().geradas.filter(q => String(q.topicId) === String(topic.id)).slice(0, 15).map(q => q.contexto.slice(0, 160));
        const list = await window.kingGemini.generateMockQuestions({ subjects: [subject.subject], topics: [name], count, level: 'enem', banca: 'ENEM', banco: true, avoid });
        if (!list.length) throw new Error('A IA não trouxe questões válidas. Tente de novo.');
        return QB.guardarGeradas(list, { subject, topic, item });
    }

    /* ---------- uma questão por tela ---------- */
    let run = null;
    function start(entries, { title = 'Treino', verify = null, onFinish = null, examMode = '' } = {}) {
        if (!entries.length) return showToast('Nenhuma questão disponível aqui. Crie com a IA ou importe uma prova.', true);
        run?.node.remove(); clearInterval(run?.clock);
        const node = document.createElement('div');
        node.className = 'tr-screen'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.setAttribute('aria-label', title);
        document.body.append(node);
        run = { node, entries, title, verify, onFinish, examMode, index: 0, answers: [], choice: null, cut: new Set(), content: null, started: Date.now(), focus: document.activeElement, request: 0 };
        node.addEventListener('click', click); node.addEventListener('contextmenu', event => { const alt = event.target.closest('[data-alt]'); if (alt && !run.answers[run.index]) { event.preventDefault(); strike(Number(alt.dataset.alt)); } });
        run.clock = setInterval(() => { const el = node.querySelector('[data-clock]'); if (el && run.content && !run.answers[run.index]) { const s = (Date.now() - run.started) / 1000; el.textContent = mmss(s); el.classList.toggle('over', s > target()); } }, 1000);
        document.documentElement.classList.add('tr-open');
        show();
    }
    async function show() {
        const r = run, entry = r.entries[r.index], request = ++r.request;
        Object.assign(r, { choice: null, cut: new Set(), content: null, error: '', explanation: '', busy: false });
        draw();
        try { const q = await QB.conteudo(entry); if (run !== r || request !== r.request) return; if (!q) throw new Error('Esta questão não está disponível na fonte.'); r.content = q; r.started = Date.now(); }
        catch (error) { if (run !== r || request !== r.request) return; r.error = error.message === 'pausa' ? 'A fonte pediu uma pausa. Espere alguns segundos.' : 'Não foi possível abrir esta questão.'; }
        draw();
    }
    const topicName = entry => { const subject = QB.materiaDaEntrada(entry), topic = QB.topicoDaEntrada(entry, subject); return topic?.nome || entry.assuntoNome || A.nomeSub(entry.disc, entry.sub) || A.nomeTema(entry.disc, entry.sub) || ''; };
    function draw() {
        const r = run, entry = r.entries[r.index], q = r.content, answer = r.answers[r.index];
        const head = `<header class="tr-head"><button type="button" class="cycle-btn" data-do="quit">Sair</button><strong>${r.index + 1} de ${r.entries.length}</strong><span data-clock>${answer ? mmss(answer.seconds) : '0:00'}</span></header><div class="king-bar"><i style="width:${r.index / r.entries.length * 100}%"></i></div>`;
        let body;
        if (r.error) body = `<div class="tr-body"><p>${esc(r.error)}</p><div class="king-row"><button type="button" class="cycle-btn primary" data-do="retry">Tentar de novo</button><button type="button" class="cycle-btn" data-do="skip">Pular</button></div></div>`;
        else if (!q) body = '<div class="tr-body"><p class="king-muted">Abrindo a questão…</p></div>';
        else {
            const alts = q.alternativas.map((a, k) => `<div class="tr-alt${answer ? (k === q.correta ? ' is-correct' : k === answer.choice ? ' is-wrong' : '') : r.choice === k ? ' is-selected' : ''}${r.cut.has(k) ? ' is-cut' : ''}" data-alt="${k}"><button type="button" data-choose="${k}" aria-pressed="${r.choice === k}"${answer ? ' disabled' : ''}><b>${a.letra || LETTERS[k]}</b><span>${a.imagem ? `<img src="${esc(a.imagem)}" alt="Alternativa ${a.letra || LETTERS[k]}">` : esc(a.texto)}</span></button>${answer ? '' : `<button type="button" class="tr-cut" data-cut="${k}" aria-pressed="${r.cut.has(k)}" aria-label="Riscar alternativa ${a.letra || LETTERS[k]}">✕</button>`}</div>`).join('');
            const explanation = q.explicacao || r.explanation;
            body = `<div class="tr-body"><p class="king-muted">${esc(q.rotulo || `${entry.prova} ${entry.ano || ''}`)}${entry.dif ? ` · ${DIF[entry.dif]}` : ''}${answer ? ` · ${esc(topicName(entry))}` : ''}</p><div class="tr-stem">${QB.corpo(q)}${q.introducao ? `<p>${esc(q.introducao)}</p>` : ''}</div><div class="tr-alts" role="group" aria-label="Alternativas">${alts}</div>
                ${answer ? `<div class="tr-result ${answer.ok ? 'ok' : 'bad'}" role="status"><strong>${answer.ok ? 'Você acertou.' : `Resposta certa: ${LETTERS[q.correta]}`}</strong>${explanation ? `<div>${QB.textoIa(explanation)}</div>` : `<button type="button" class="cycle-btn" data-do="explain"${r.busy ? ' disabled' : ''}>${r.busy ? 'Explicando…' : 'Ver explicação'}</button>`}</div>${answer.errorSaved ? '<p class="king-muted">Erro guardado no Caderno de Erros.</p>' : `<div class="tr-error"><span>Registrar erro:</span><div class="king-chips">${window.KingErrorQuickCore.CAUSES.map(([id, label]) => `<button type="button" data-cause="${id}">${label}</button>`).join('')}</div></div>`}` : ''}</div>
                <footer class="tr-foot">${answer ? `<button type="button" class="cycle-btn primary" data-do="next">${r.index + 1 < r.entries.length ? 'Próxima' : 'Ver resultado'}</button>` : `<button type="button" class="cycle-btn" data-do="skip">Pular</button><button type="button" class="cycle-btn primary" data-do="answer"${r.choice === null ? ' disabled' : ''}>Responder</button>`}</footer>`;
        }
        r.node.innerHTML = head + body;
    }
    const strike = k => { run.cut.has(k) ? run.cut.delete(k) : run.cut.add(k); if (run.choice === k) run.choice = null; draw(); };
    function answer() {
        const r = run, entry = r.entries[r.index], q = r.content;
        if (!q || r.choice === null || r.answers[r.index]) return;
        const seconds = Math.min(3600, Math.round((Date.now() - r.started) / 1000)), ok = r.choice === q.correta;
        r.answers[r.index] = { id: entry.id, choice: r.choice, ok, seconds, topic: topicName(entry), itemId: entry.itemId || '' };
        QB.registrar(entry, r.choice, q.correta);
        draw();
        r.node.querySelector('[data-do="next"]')?.focus();
    }
    function next(skipped) {
        if (skipped && !run.answers[run.index]) run.answers[run.index] = { skipped: true, seconds: 0 };
        if (++run.index < run.entries.length) { show(); run.node.scrollTop = 0; } else finish();
    }
    function close() { if (!run) return; clearInterval(run.clock); run.node.remove(); document.documentElement.classList.remove('tr-open'); run.focus?.focus?.(); run = null; render(); }
    function finish() {
        const r = run, sum = Core.summary(r.answers);
        clearInterval(r.clock);
        let gate = '';
        if (sum.total) {
            appData.treinos = [...(appData.treinos || []), { id: UI.uid('treino'), em: Date.now(), titulo: r.title, total: sum.total, acertos: sum.hits, segundos: sum.seconds, conteudos: sum.topics.slice(0, 12) }].slice(-80);
            if (r.verify && sum.total === r.entries.length) {
                const { subject, topic } = r.verify, result = Check.verify(topic, sum.total, sum.hits);
                if (result) gate = `<p class="tr-gate ${result.approved ? 'ok' : 'bad'}">${result.approved ? `${esc(topic.nome)}: concluído.${Check.next(subject) ? ` Próximo: <b>${esc(Check.next(subject).nome)}</b>.` : ''}` : `Faltou chegar em ${Check.GATE}%. Reestude e refaça.`}</p>`;
            }
            r.onFinish?.(sum, r.answers);
            saveAppData(); window.KingChecklist?.render(); window.KingProgress?.refresh?.();
        }
        const wrong = r.entries.filter((e, i) => r.answers[i] && !r.answers[i].skipped && !r.answers[i].ok);
        r.node.innerHTML = `<div class="tr-body tr-end"><h2>${sum.total ? `${sum.hits} de ${sum.total} · ${sum.pct}%` : 'Nenhuma questão respondida'}</h2>${gate}${sum.total ? `<p class="king-muted">${mmss(sum.seconds / sum.total)} por questão, em média.</p><ul class="tr-topics">${sum.topics.map(t => `<li><span>${esc(t.name)}</span><b>${t.hits}/${t.total}</b></li>`).join('')}</ul>` : ''}<div class="king-row">${wrong.length ? `<button type="button" class="cycle-btn" data-do="redo">Refazer ${wrong.length === 1 ? 'a errada' : `as ${wrong.length} erradas`}</button>` : ''}<button type="button" class="cycle-btn primary" data-do="close">Concluir</button></div></div>`;
        r.wrong = wrong; r.done = true;
        r.node.querySelector('[data-do="close"]').focus();
    }
    async function explain() {
        const r = run, entry = r.entries[r.index];
        r.busy = true; draw();
        const text = await QB.resolver(entry, r.answers[r.index].choice);
        if (run !== r || r.entries[r.index] !== entry) return;
        r.busy = false; r.explanation = text || ''; draw();
    }
    function saveError(cause) {
        const r = run, entry = r.entries[r.index], q = r.content, a = r.answers[r.index], subject = QB.materiaDaEntrada(entry), topic = QB.topicoDaEntrada(entry, subject);
        const text = i => { const alt = q.alternativas[i]; return alt ? `${LETTERS[i]}) ${alt.imagem ? '[imagem]' : alt.texto}` : ''; };
        const id = window.KingErrorQuick.add(cause, { materia: subject?.subject || A.DISCIPLINAS[entry.disc]?.nome || '', assunto: topicName(entry), topicId: topic?.id, origem: q.rotulo || entry.prova, questao: String(q.contexto || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '[imagem]'), minhaResposta: text(a.choice), respostaCorreta: text(q.correta) });
        if (id) { a.errorSaved = true; draw(); }
    }
    function click(event) {
        const button = event.target.closest('button');
        if (!button || !run) return;
        const d = button.dataset;
        if (d.choose !== undefined) { run.choice = Number(d.choose); run.cut.delete(run.choice); draw(); run.node.querySelector(`[data-choose="${run.choice}"]`)?.focus({ preventScroll: true }); }
        else if (d.cut !== undefined) strike(Number(d.cut));
        else if (d.cause) saveError(d.cause);
        else if (d.do === 'answer') answer();
        else if (d.do === 'next') next();
        else if (d.do === 'skip') next(true);
        else if (d.do === 'retry') show();
        else if (d.do === 'explain') explain();
        else if (d.do === 'close') close();
        else if (d.do === 'redo') { const { wrong, title } = run; start(wrong, { title: `${title} · erradas` }); }
        else if (d.do === 'quit') { if (run.answers.some(Boolean)) finish(); else close(); }
    }
    document.addEventListener('keydown', event => {
        if (!run || run.done || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('.king-modal')) return;
        const k = LETTERS.indexOf(event.key.toUpperCase());
        if (k >= 0 && run.content?.alternativas[k] && !run.answers[run.index]) { run.choice = k; run.cut.delete(k); draw(); }
        else if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') run.answers[run.index] ? next() : answer();
        else if (event.key === 'Escape') run.answers.some(Boolean) ? finish() : close();
    });

    /* ---------- verificação e diagnóstico a partir de Matérias ---------- */
    async function openTopic(subjectId, topicId, action) {
        const { subject, topic } = window.KingChecklist.find(subjectId, topicId);
        if (!topic) return;
        if (action === 'diagnose') return diagnose(subject, topic);
        showToast('Separando as questões…');
        try {
            let pool = await poolFor([{ subject, topic }]);
            if (pool.length < Check.MIN_QUESTIONS) { await generate(subject, topic, null, 5); pool = await poolFor([{ subject, topic }]); }
            start(Core.pick(pool, { count: 10, answered: QB.banco().respondidas, weights: weights() }), { title: `Verificação · ${topic.nome}`, verify: { subject, topic } });
        } catch (error) { showToast(error.message || 'Não foi possível abrir as questões.', true); }
    }
    function diagnose(subject, topic) {
        const items = (topic.itens || []).filter(item => !item.feito);
        if (!items.length) return showToast((topic.itens || []).length ? 'Todos os tópicos deste conteúdo já estão marcados.' : 'Adicione os tópicos deste conteúdo primeiro.', true);
        const node = UI.modal('diagnoseModal', `Diagnóstico: ${topic.nome}`, `<p>Responda 5 questões de cada tópico. Com 4 ou 5 acertos, ele é marcado como visto. Os outros viram a sua lista de estudo.</p><p class="king-muted">As questões que faltarem são criadas pela IA.</p><div class="ck-load">${items.map(item => `<label class="check"><input type="checkbox" value="${esc(item.id)}" checked> ${esc(item.nome)}</label>`).join('')}</div><p role="status" class="king-muted"></p>`, '<button type="button" class="cycle-btn" data-close>Cancelar</button><button type="button" class="cycle-btn primary" data-go>Começar</button>');
        let stopped = false;
        node.addEventListener('king-close', () => { stopped = true; });
        node.querySelector('[data-go]').addEventListener('click', async event => {
            const chosen = items.filter(item => node.querySelector(`input[value="${CSS.escape(item.id)}"]`).checked), status = node.querySelector('[role=status]'), button = event.currentTarget;
            if (!chosen.length) return;
            button.disabled = true;
            const entries = [];
            for (const item of chosen) {
                status.textContent = `Preparando: ${item.nome}…`;
                try {
                    let pool = await poolFor([{ subject, topic, item }]);
                    const fresh = pool.filter(e => !QB.banco().respondidas[e.id]);
                    if (fresh.length < 5) { await generate(subject, topic, item, 5 - fresh.length); pool = await poolFor([{ subject, topic, item }]); }
                    entries.push(...Core.pick(pool, { count: 5, answered: QB.banco().respondidas, useMix: false }).map(e => ({ ...e, itemId: item.id })));
                } catch (error) { status.textContent = error.message; if (!entries.length) { button.disabled = false; return; } }
                if (stopped) return;
            }
            if (!entries.length) { button.disabled = false; return; }
            node.close();
            start(entries, { title: `Diagnóstico · ${topic.nome}`, onFinish: (sum, answers) => {
                const weak = [];
                for (const item of chosen) {
                    const mine = answers.filter(a => a && !a.skipped && a.itemId === item.id), hits = mine.filter(a => a.ok).length;
                    if (mine.length < 5) continue;
                    item.diagnostico = { questoes: mine.length, acertos: hits, em: Date.now() };
                    if (Core.diagnose(hits, mine.length)) { item.feito = true; item.feitoEm = Date.now(); } else weak.push(item.nome);
                }
                setTimeout(() => showToast(weak.length ? `Para estudar: ${weak.join(', ')}.` : 'Tópicos com 4 de 5 foram marcados como vistos.'), 300);
            } });
        });
    }

    /* ---------- lista em PDF ---------- */
    async function printList(entries, title) {
        const node = UI.modal('listPdfModal', 'Lista em PDF', `<p>${entries.length} questões. O gabarito sai em página separada.</p><label class="check"><input type="checkbox" data-ai checked> Gabarito comentado pela IA (mais lento)</label><p role="status" class="king-muted"></p>`, '<button type="button" class="cycle-btn" data-close>Cancelar</button><button type="button" class="cycle-btn primary" data-go>Montar PDF</button>');
        let stopped = false;
        node.addEventListener('king-close', () => { stopped = true; });
        node.querySelector('[data-go]').addEventListener('click', async event => {
            const ai = node.querySelector('[data-ai]').checked, status = node.querySelector('[role=status]'), rows = [];
            event.currentTarget.disabled = true;
            let failures = 0;
            for (const entry of entries) {
                status.textContent = `Questão ${rows.length + failures + 1} de ${entries.length}…`;
                try { const q = await QB.conteudo(entry); if (!q) throw new Error(); rows.push([entry, q, q.explicacao || (ai ? await QB.resolver(entry, null, true) : '')]); } catch { failures++; }
                if (stopped) return;
            }
            if (!rows.length) { status.textContent = 'Nenhuma questão pôde ser baixada. Verifique a internet.'; event.target.disabled = false; return; }
            node.close();
            UI.print(title, `<h1>${esc(title)}</h1><p class="muted">${rows.length} questões${failures ? ` (${failures} não puderam ser baixadas)` : ''}</p>${rows.map(([, q], i) => `<div class="q"><h3>${i + 1}. <span class="muted">${esc(q.rotulo || '')}</span></h3>${QB.corpo(q)}${q.introducao ? `<p>${esc(q.introducao)}</p>` : ''}${q.alternativas.map((a, k) => `<p>${LETTERS[k]}) ${a.imagem ? `<img src="${esc(a.imagem)}" alt="">` : esc(a.texto)}</p>`).join('')}</div>`).join('')}<h1 class="break">Gabarito</h1><p>${rows.map(([, q], i) => `${i + 1}. ${LETTERS[q.correta]}`).join(' · ')}</p>${rows.map(([, q, text], i) => text ? `<div class="q"><h3>${i + 1}. ${LETTERS[q.correta]}</h3>${QB.textoIa(text)}</div>` : '').join('')}`);
        });
    }

    /* ---------- tela de escolha ---------- */
    home.addEventListener('toggle', event => { const id = event.target.dataset.open; if (!id || state.open.has(id) === event.target.open) return; event.target.open ? state.open.add(id) : state.open.delete(id); render(); }, true);
    home.addEventListener('change', event => {
        const id = event.target.dataset.pick, field = event.target.dataset.set;
        if (id) { event.target.checked ? state.selected.add(id) : state.selected.delete(id); refresh(); }
        if (field) { state[field] = field === 'count' ? Number(event.target.value) : event.target.value; render(); }
    });
    home.addEventListener('click', async event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.mode) { state.mode = button.dataset.mode; return render(); }
        const expand = button.dataset.expand;
        if (expand) { state.open.has(expand) ? state.open.delete(expand) : state.open.add(expand); return render(); }
        const action = button.dataset.do, list = targets(), only = list.length === 1 ? list[0] : null, title = only ? (only.item || only.topic || {}).nome || only.subject.subject : state.mode === 'misturado' ? 'Misturado' : 'Treino';
        if (action === 'start') start(take(), { title, verify: state.mode === 'lista' && only?.topic && !only.item ? only : null });
        if (action === 'pdf') printList(take(), title);
        if (action === 'import') window.KingExamImport?.open();
        if (action === 'generate') {
            button.disabled = true; button.textContent = 'Criando…';
            try { await generate(only.subject, only.topic, only.item); showToast('5 questões criadas.'); } catch (error) { showToast(error.message, true); }
            refresh();
        }
    });
    window.addEventListener('king-master-section', event => { if (event.detail === 'question-timer') refresh(); });
    window.KingTrainer = { openTopic, start, refresh, printList, poolFor };
    render();
})();
