/* Questões: Banco, Treinar (modo foco) e Listas. O acervo fica em questoes-banco.js. */
(() => {
    const Core = window.KingQuestoesCore, Pick = window.KingTrainerCore, Check = window.KingChecklistCore, Err = window.KingErrosCore, QB = window.KingQuestoesBanco, A = window.KingQuestoesAssuntos, UI = window.KingUI, B = window.KingBase;
    const bankBox = document.getElementById('bancoRoot'), trainBox = document.getElementById('treinarRoot'), listBox = document.getElementById('listasRoot');
    if (!Core || !QB || !bankBox) return;
    const { esc } = UI, LETTERS = 'ABCDE', ORIGINS = { enem: 'ENEM', vest: 'Vestibulares', militar: 'Concursos militares', imp: 'Suas provas', lista: 'Listas de estudo', ia: 'Criadas pela IA' };
    const store = (key, value) => { try { if (value === undefined) return JSON.parse(localStorage.getItem(key) || 'null'); localStorage.setItem(key, JSON.stringify(value)); } catch { return null; } };
    const seed = () => String(Math.random());
    const blankFilter = () => ({ alvos: [], prova: [], ano: [], dif: [], situacao: [], ordem: 'aleatoria', semente: seed(), page: 1, size: 10 });
    const state = { f: Core.normalize({ ...blankFilter(), ...store('qg_questoes'), page: 1 }), opened: new Set(), moreExams: false, pool: [], loaded: false, error: '', open: false, list: '', train: { targets: [], count: 10, dif: '', when: 'now', only: '', ...store('qg_treino') }, trainPool: null, request: 0 };
    const lists = () => appData.listasQuestoes = Array.isArray(appData.listasQuestoes) ? appData.listasQuestoes : [];
    const answered = () => QB.banco().respondidas;
    const weights = () => appData.preferences?.difficultyMix || Pick.MIX;
    const find = (s, t, i) => { const subject = appData.cycleItems.find(x => String(x.id) === String(s)), topic = t && subject?.topicos?.find(x => String(x.id) === String(t)), item = i && topic && Check.items(topic).find(x => x.id === i); return { subject, topic: topic || null, item: item || null }; };

    /* ---------- de que conteúdo é a questão ---------- */
    function matches(entry, { subject, topic, item }) {
        if (!subject) return true;
        if (item) return entry.itemId ? entry.itemId === item.id : Boolean(entry.assuntoNome) && Check.key(entry.assuntoNome) === Check.key(item.nome);
        if (topic) return entry.topicId ? String(entry.topicId) === String(topic.id) : Check.banks(topic).includes(`${entry.disc}.${entry.sub}`);
        return entry.materiaId ? String(entry.materiaId) === String(subject.id) : QB.discDaMateria(subject).includes(entry.disc);
    }
    async function poolFor(targets) {
        const all = !targets.length, discs = all ? Object.keys(await QB.resumo()) : [...new Set(targets.flatMap(({ subject, topic }) => [...QB.discDaMateria(subject), ...(topic ? Check.banks(topic) : []).map(k => k.split('.')[0])]))];
        const entries = await QB.entradas(discs);
        return [...new Map(entries.filter(entry => all || targets.some(target => matches(entry, target))).map(e => [e.id, e])).values()];
    }
    const place = entry => { const subject = QB.materiaDaEntrada(entry), topic = QB.topicoDaEntrada(entry, subject); return { subject, topic, name: topic?.nome || entry.assuntoNome || A.nomeSub(entry.disc, entry.sub) || A.DISCIPLINAS[entry.disc]?.nome || 'Questão' }; };
    const ease = window.KingQuestoesFetch = (() => { let active = 0; const queue = []; const run = () => { while (active < 4 && queue.length) { const job = queue.shift(); active++; job().finally(() => { active--; run(); }); } }; return job => { queue.push(job); run(); }; })();

    /* ---------- cartão da questão ---------- */
    const cards = new Map();
    const fresh = () => ({ q: null, choice: null, done: false, cut: new Set(), busy: false, text: '', errorId: 0, cause: '', error: '' });
    const card = id => { if (!cards.has(id)) cards.set(id, fresh()); return cards.get(id); };
    function past(entry) {
        const r = answered()[entry.id];
        return r ? `${Number(r.n) || 1}× feita, última ${r.ok ? 'certa' : 'errada'} em ${new Date(r.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}${r.t ? `, ${Core.clock(r.t)}` : ''}` : '';
    }
    function head(entry, q, number, reveal = true) {
        const { subject, name } = place(entry);
        return `<header class="qs-head">${subject ? B.icon(subject.subject, 30) : ''}<div class="qg-sp"><b>${number ? `${number}. ` : ''}${esc(q?.rotulo || `${entry.prova || 'Questão'}${entry.ano ? ` ${entry.ano}` : ''}`)}</b><small>${[subject?.subject, reveal ? name : '', Core.DIF[entry.dif]].filter(Boolean).map(esc).join(' · ')}</small></div><button type="button" class="qs-star qs-flag" data-qs="report" aria-pressed="${Boolean(QB.banco().reportadas[entry.id])}" aria-label="Reportar problema" title="Reportar problema">${B.ph('flag')}</button><button type="button" class="qs-star" data-qs="save" aria-pressed="${isSaved(entry.id)}" aria-label="Guardar em uma lista">${B.ph('star')}</button></header>`;
    }
    function body(entry, c, hide, skip = true) {
        const q = c.q;
        if (c.error) return `<div class="qs-fail" role="status">${B.ph('warning')}<p>${esc(c.error)}</p><div class="qg-row">${skip ? `<button type="button" class="qg-btn" data-qs="skip">Pular para a próxima ${B.ph('caret-right')}</button>` : ''}<button type="button" class="qg-btn light" data-qs="retry">Tentar de novo</button></div></div>`;
        if (!q) return '<div class="qs-load"><i></i><i></i><i></i></div>';
        const done = c.done && !hide;
        return `<div class="qs-stem">${QB.corpo(q)}${q.introducao ? `<p>${esc(q.introducao)}</p>` : ''}</div><div class="qs-alts" role="group" aria-label="Alternativas">${q.alternativas.map((a, k) => `<div class="qs-alt${done ? k === q.correta ? ' ok' : k === c.choice ? ' no' : '' : c.choice === k ? ' sel' : ''}${c.cut.has(k) ? ' cut' : ''}"><button type="button" data-alt="${k}" aria-pressed="${c.choice === k}"${done ? ' disabled' : ''}><b>${a.letra || LETTERS[k]}</b><span>${a.imagem ? `<img src="${esc(a.imagem)}" alt="Alternativa ${LETTERS[k]}">` : esc(a.texto)}</span></button>${done ? '' : `<button type="button" class="qs-cut" data-cut="${k}" aria-pressed="${c.cut.has(k)}" aria-label="Riscar alternativa ${LETTERS[k]}">${B.ph('scissors')}</button>`}</div>`).join('')}</div>${done ? result(entry, c) : c.noPeek ? '' : hide ? '' : peek(c)}`;
    }
    // Antes de responder: a resolução pode ser aberta, mas fica fechada até o aluno pedir (não aparece no simulado).
    const peek = c => c.peek ? `<div class="qs-text">${QB.textoIa(c.peek)}</div>` : `<div class="qg-row"><button type="button" class="qg-btn light" data-qs="peek"${c.busy ? ' disabled' : ''}>${B.ph('sparkle')} ${c.busy ? 'Resolvendo…' : 'Ver resolução'}</button></div>`;
    function result(entry, c) {
        const q = c.q, ok = c.choice === q.correta, text = q.explicacao || c.text || (ok ? c.peek : ''), history = past(entry);
        return `<div class="qs-result ${ok ? 'ok' : 'no'}" role="status"><strong>${B.ph(ok ? 'check-circle' : 'x-circle')} ${ok ? 'Certa!' : `Gabarito: ${LETTERS[q.correta]}`}</strong>${history ? `<small>${esc(history)}</small>` : ''}</div>
            ${!ok && c.errorId ? causes(c) : ''}
            ${text ? `<div class="qs-text">${QB.textoIa(text)}</div>` : ''}<div class="qg-row">${text ? '' : `<button type="button" class="qg-btn light" data-qs="explain"${c.busy ? ' disabled' : ''}>${B.ph('sparkle')} ${c.busy ? 'Resolvendo…' : ok ? 'Ver resolução' : 'Ver resolução do meu erro'}</button>`}${ok && !c.errorId ? `<button type="button" class="qg-btn light" data-qs="error">${B.ph('warning')} Registrar erro</button>` : ''}</div>`;
    }
    const causes = c => `<div class="qs-cause"><span>${c.cause ? 'Causa' : 'Erro guardado. Por que errou?'}</span><div class="qg-row">${Err.CAUSES.map(([id, label]) => `<button type="button" class="qg-pill${c.cause === id ? ' on' : ''}" data-cause="${id}" aria-pressed="${c.cause === id}">${B.ph(Err.CAUSE_ICON[id])} ${label}</button>`).join('')}</div></div>`;
    async function load(entry, c, redraw) {
        c.error = '';
        try { c.q = await QB.conteudo(entry); if (!c.q) throw new Error(); }
        catch (error) { c.error = error.message === 'pausa' ? 'A fonte das questões pediu uma pausa. Espere alguns segundos.' : navigator.onLine === false ? 'Você está sem internet e esta questão ainda não foi aberta neste aparelho.' : 'O site que guarda esta questão não respondeu.'; }
        redraw();
    }
    /* Corrige uma questão: banco, conteúdo, histórico e caderno de erros. */
    function grade(entry, c, { seconds = 0, onAnswer, index } = {}) {
        const ok = c.choice === c.q.correta;
        QB.registrar(entry, c.choice, c.q.correta, { segundos: seconds });
        const handled = onAnswer?.(entry, { ok, choice: c.choice, seconds, q: c.q }, index);
        if (!ok && !handled) { c.errorId = window.KingErros?.fromQuestion(entry, c.q, c.choice, { ...place(entry), seconds }) || 0; }
        else if (handled?.errorId) c.errorId = handled.errorId;
        return ok;
    }
    async function act(target, entry, c, redraw) {
        const d = target.dataset;
        if (d.alt !== undefined) { if (c.done) return true; c.choice = Number(d.alt); c.cut.delete(c.choice); redraw(); return true; }
        if (d.cut !== undefined) { const k = Number(d.cut); c.cut.has(k) ? c.cut.delete(k) : c.cut.add(k); if (c.choice === k) c.choice = null; redraw(); return true; }
        if (d.cause) { c.cause = d.cause; window.KingErros?.setCause(c.errorId, d.cause); redraw(); return true; }
        if (d.qs === 'save') { chooseList(entry, redraw); return true; }
        if (d.qs === 'report') { report(entry, redraw); return true; }
        if (d.qs === 'retry') { redraw(); load(entry, c, redraw); return true; }
        if (d.qs === 'error') { c.errorId = window.KingErros?.fromQuestion(entry, c.q, c.choice, place(entry)) || 0; if (c.errorId) showToast('Guardada no Caderno de Erros.'); redraw(); return true; }
        if (d.qs === 'explain') {
            c.busy = true; redraw();
            try { c.text = await QB.resolver(entry, c.choice); } catch (error) { showToast(error.message || 'Não foi possível explicar agora.', true); }
            c.busy = false; redraw(); return true;
        }
        if (d.qs === 'peek') {
            c.busy = true; redraw();
            try { c.peek = c.q?.explicacao || await QB.resolver(entry, null); } catch (error) { showToast(error.message || 'Não foi possível resolver agora.', true); }
            c.busy = false; redraw(); return true;
        }
        return false;
    }

    /* Uma questão dentro de outra tela (sessão de revisão). */
    function embed(node, entry, { onAnswer, onDone } = {}) {
        // Na revisão a resolução só aparece depois de responder.
        const c = Object.assign(fresh(), { noPeek: true }), from = Date.now(), { subject } = place(entry);
        const draw = () => { node.innerHTML = `<article class="qs-focus" ${subject ? window.KingMaterias.color(subject) : ''}>${head(entry, c.q, 0, c.done)}${body(entry, c, false, false)}${c.q && !c.done ? `<div class="qg-row"><button type="button" class="qg-btn" data-embed${c.choice === null ? ' disabled' : ''}>Responder</button></div>` : ''}</article>`; };
        node.onclick = event => {
            if (event.target.closest('[data-embed]')) { c.done = true; const ok = grade(entry, c, { seconds: Math.min(600, Math.round((Date.now() - from) / 1000)), onAnswer }); draw(); onDone?.(ok); return; }
            const target = event.target.closest('[data-alt],[data-cut],[data-cause],[data-qs]');
            if (target) act(target, entry, c, draw);
        };
        draw(); load(entry, c, draw);
    }

    /* ---------- listas ---------- */
    const isSaved = id => Boolean(QB.banco().salvas[id]) || lists().some(list => list.ids.includes(id));
    function chooseList(entry, after) {
        const draw = () => `${[['', 'Salvas', Boolean(QB.banco().salvas[entry.id])], ...lists().map(list => [list.id, list.nome, list.ids.includes(entry.id)])].map(([id, name, on]) => `<button type="button" class="qs-line" data-l="${esc(id)}" aria-pressed="${on}">${B.ph(id ? 'folder' : 'star')}<span>${esc(name)}</span>${on ? B.ph('check') : ''}</button>`).join('')}<form class="qg-row"><input class="qg-input" name="nome" maxlength="40" placeholder="Nova lista" aria-label="Nova lista"><button class="qg-btn light">${B.ph('folder-plus')} Criar</button></form>`;
        const node = UI.modal('qsLists', 'Guardar em', `<div class="qs-lines">${draw()}</div>`), box = node.querySelector('.qs-lines');
        const refresh = () => { saveAppData(); box.innerHTML = draw(); after?.(); };
        box.addEventListener('click', event => {
            const id = event.target.closest('[data-l]')?.dataset.l;
            if (id === undefined) return;
            if (!id) QB.salvar(entry.id); else { const list = lists().find(x => x.id === id); list.ids = list.ids.includes(entry.id) ? list.ids.filter(x => x !== entry.id) : [...list.ids, entry.id]; }
            refresh();
        });
        box.addEventListener('submit', event => {
            event.preventDefault();
            const nome = event.target.elements.nome.value.trim();
            if (!nome) return;
            lists().push({ id: UI.uid('lista'), nome, ids: [entry.id], em: Date.now() }); refresh();
        });
    }
    function openErrors() {
        const ids = new Set((appData.cadernoErrosItems || []).filter(item => item.questaoId && !Err.won(item)).map(item => item.questaoId));
        for (const [id, r] of Object.entries(answered())) if (!r.ok) ids.add(id);
        return [...ids];
    }
    /* Reportar problema: a questão vai para a lista "Para revisar" e some do banco e das listas até ser corrigida. */
    const MOTIVO_ICON = { enunciado: 'note-pencil', gabarito: 'check-circle', materia: 'books', imagem: 'image' };
    function report(entry, after) {
        if (QB.banco().reportadas[entry.id]) { const before = QB.liberar(entry.id); after?.(); refreshPools(); mostrarDesfazer('A questão voltou ao banco.', () => { QB.banco().reportadas[entry.id] = before; saveAppData(); after?.(); refreshPools(); }); return; }
        const node = UI.modal('qsReport', 'Reportar problema', `<p class="qg-muted">Ela sai do banco e das listas e fica em Listas › Para revisar até ser corrigida.</p><div class="qs-lines">${Object.entries(QB.MOTIVOS).map(([id, label]) => `<button type="button" class="qs-line" data-motivo="${id}">${B.ph(MOTIVO_ICON[id])}<span>${label}</span></button>`).join('')}</div><label class="qs-note">Detalhe (opcional)<input class="qg-input" name="nota" maxlength="300" placeholder="Ex.: falta o texto II"></label>`);
        node.querySelector('.qs-lines').addEventListener('click', event => {
            const motivo = event.target.closest('[data-motivo]')?.dataset.motivo;
            if (!motivo || !QB.reportar(entry, motivo, node.querySelector('[name=nota]').value)) return;
            node.close(); after?.(); refreshPools();
            mostrarDesfazer('Questão reportada. Ela está em Listas › Para revisar.', () => { QB.liberar(entry.id); after?.(); refreshPools(); });
        });
    }
    function refreshPools() {
        if (state.loaded) loadBank();
        if (state.list) renderLists();
    }
    const allLists = () => [{ id: '@reportadas', nome: 'Para revisar', ids: Object.keys(QB.banco().reportadas), icon: 'flag' }, { id: '@erradas', nome: 'Erradas abertas', ids: openErrors(), icon: 'x-circle' }, { id: '@salvas', nome: 'Salvas', ids: Object.keys(QB.banco().salvas), icon: 'star' }, ...lists().map(list => ({ ...list, icon: 'folder' }))];
    async function renderLists() {
        const current = allLists().find(list => list.id === state.list);
        if (!current) {
            state.list = '';
            listBox.innerHTML = `<div class="qg-row mt-head"><h1 class="qg-sp">Listas</h1><button type="button" class="qg-btn" data-ls="new">${B.ph('folder-plus')} Nova lista</button></div><div class="qs-folders">${allLists().map(list => `<button type="button" class="qs-folder" data-ls="open" data-id="${esc(list.id)}">${B.ph(list.icon)}<strong>${esc(list.nome)}</strong><small>${list.ids.length} ${list.ids.length === 1 ? 'questão' : 'questões'}</small></button>`).join('')}</div>`;
            return;
        }
        const mine = !current.id.startsWith('@'), review = current.id === '@reportadas';
        listBox.innerHTML = `<button type="button" class="qg-pill" data-ls="back">${B.ph('caret-left')} Listas</button><div class="qg-row mt-head"><h1 class="qg-sp">${esc(current.nome)}</h1>${mine ? `<button type="button" class="qg-round" data-ls="rename" aria-label="Renomear">${B.ph('pencil-simple')}</button><button type="button" class="qg-round" data-ls="delete" aria-label="Apagar lista">${B.ph('trash')}</button>` : ''}</div>
            ${review ? '<p class="qg-muted">Questões com problema ficam aqui, fora do banco e das outras listas. Quando estiver certa, toque em Corrigida.</p>' : ''}<div class="qg-row qs-actions"${review ? ' hidden' : ''}><button type="button" class="qg-btn" data-ls="train"${current.ids.length ? '' : ' disabled'}>${B.ph('lightning')} Treinar</button><button type="button" class="qg-btn light" data-ls="exam"${current.ids.length ? '' : ' disabled'}>${B.ph('exam')} Virar simulado</button><button type="button" class="qg-btn light" data-ls="pdf"${current.ids.length ? '' : ' disabled'}>PDF</button></div><div class="qs-lines" data-ls-items><p class="qg-muted">${current.ids.length ? 'Abrindo…' : review ? 'Nenhuma questão reportada.' : 'Nenhuma questão aqui. Toque na estrela de uma questão para guardar.'}</p></div>`;
        if (!current.ids.length) return;
        try {
            const entries = await QB.porIds(current.ids, { reportadas: review }), box = listBox.querySelector('[data-ls-items]');
            if (!box || state.list !== current.id) return;
            box.innerHTML = entries.slice(0, 200).map(entry => { const { subject, name } = place(entry), r = answered()[entry.id]; return `<div class="qs-row">${subject ? B.icon(subject.subject, 30) : ''}<span class="qg-sp"><b>${esc(name)}</b><small>${esc([entry.prova, entry.ano, Core.DIF[entry.dif]].filter(Boolean).join(' · '))}</small></span>${r ? `<span class="qg-pill ${r.ok ? 'concluido' : 'bad'}">${r.ok ? 'Certa' : 'Errada'}</span>` : ''}${review ? `<span class="qg-pill bad">${esc(QB.MOTIVOS[QB.banco().reportadas[entry.id]?.motivo] || 'Problema')}</span><button type="button" class="qg-btn light" data-ls="fixed" data-id="${esc(entry.id)}">${B.ph('check')} Corrigida</button>` : current.id === '@erradas' ? '' : `<button type="button" class="qs-star" data-ls="remove" data-id="${esc(entry.id)}" aria-label="Tirar da lista">${B.ph('x')}</button>`}</div>`; }).join('');
        } catch (error) { listBox.querySelector('[data-ls-items]').innerHTML = `<p class="qg-muted">${esc(error.message)}</p>`; }
    }
    listBox.addEventListener('click', async event => {
        const button = event.target.closest('[data-ls]');
        if (!button) return;
        const action = button.dataset.ls, current = allLists().find(list => list.id === state.list), own = lists().find(list => list.id === state.list);
        if (action === 'open') { state.list = button.dataset.id; renderLists(); }
        if (action === 'back') { state.list = ''; renderLists(); }
        if (action === 'new' || action === 'rename') {
            const node = UI.modal('qsName', action === 'new' ? 'Nova lista' : 'Renomear lista', `<form><input class="qg-input" name="nome" maxlength="40" aria-label="Nome da lista" value="${esc(own?.nome || '')}" autofocus required></form>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="submit" class="qg-btn" data-ok>Salvar</button>');
            const form = node.querySelector('form'), save = event => { event.preventDefault(); const nome = form.elements.nome.value.trim(); if (!nome) return; if (action === 'new') lists().push({ id: UI.uid('lista'), nome, ids: [], em: Date.now() }); else own.nome = nome; saveAppData(); node.close(); renderLists(); };
            form.addEventListener('submit', save); node.querySelector('[data-ok]').addEventListener('click', save);
        }
        if (action === 'delete') { const before = lists(); appData.listasQuestoes = before.filter(list => list !== own); state.list = ''; saveAppData(); renderLists(); mostrarDesfazer('Lista apagada.', () => { appData.listasQuestoes = before; saveAppData(); renderLists(); }); }
        if (action === 'fixed') { const id = button.dataset.id, before = QB.liberar(id); renderLists(); mostrarDesfazer('A questão voltou ao banco.', () => { QB.banco().reportadas[id] = before; saveAppData(); renderLists(); }); }
        if (action === 'remove') { if (own) own.ids = own.ids.filter(id => id !== button.dataset.id); else delete QB.banco().salvas[button.dataset.id]; saveAppData(); renderLists(); }
        if (['train', 'exam', 'pdf'].includes(action)) {
            try {
                const entries = Pick.shuffle(await QB.porIds(current.ids)).slice(0, 90);
                if (action === 'pdf') printList(entries, current.nome);
                else start(entries, { title: current.nome, mode: action === 'exam' ? 'exam' : 'now', limit: action === 'exam' ? entries.length * Core.TARGET : 0 });
            } catch (error) { showToast(error.message, true); }
        }
    });

    /* ---------- Banco ---------- */
    /* Filtros de seleção múltipla: dentro de um filtro as escolhas somam (OU); entre filtros valem juntas (E). */
    const subjectOf = s => appData.cycleItems.find(x => String(x.id) === String(s));
    const tree = { topics: s => (subjectOf(s)?.topicos || []).map(t => String(t.id)), items: (s, t) => { const { topic } = find(s, t); return topic ? Check.items(topic).map(i => String(i.id)) : []; } };
    // Só o que ainda existe na conta; um conteúdo apagado não alarga o filtro para a matéria inteira.
    const targets = () => state.f.alvos.map(([s, t, i]) => ({ key: [s, t, i], ...find(s, t, i) })).filter(x => x.subject && (!x.key[1] || x.topic) && (!x.key[2] || x.item));
    const target = () => { const list = targets(); return list.length === 1 ? list[0] : { subject: null, topic: null, item: null }; };
    const shown = () => Core.list(state.pool, state.f, QB.banco(), QB.origemDe);
    const choice = f => ({ alvos: f.alvos, prova: f.prova, ano: f.ano, dif: f.dif, situacao: f.situacao });
    const keep = () => store('qg_questoes', { ...state.f, semente: undefined });
    const combos = () => appData.filtrosQuestoes = Array.isArray(appData.filtrosQuestoes) ? appData.filtrosQuestoes : [];
    const examLabel = p => p.startsWith('@') ? ORIGINS[p.slice(1)] || p.slice(1) : p;
    async function loadBank() {
        const request = ++state.request, scope = targets();
        state.loaded = false; state.error = ''; renderBank();
        try { const pool = await poolFor(scope); if (request === state.request) state.pool = pool; }
        catch (error) { if (request === state.request) state.error = error.message; }
        if (request === state.request) { state.loaded = true; renderBank(); }
    }
    function treeNode(s, t, i, name, color) {
        const key = [s, t, i], id = key.join('|'), mark = Core.treeState(state.f.alvos, key), leaf = i || (t && !tree.items(s, t).length), open = !leaf && state.opened.has(id);
        const children = !open ? '' : !t ? (subjectOf(s).topicos || []).map(x => treeNode(s, String(x.id), '', x.nome)).join('') : Check.items(find(s, t).topic).map(x => treeNode(s, t, String(x.id), x.nome)).join('');
        return `<li${color || ''}><div class="qs-node">${leaf ? '<span class="qs-twist"></span>' : `<button type="button" class="qs-twist" data-bk="twist" data-key="${esc(id)}" aria-expanded="${open}" aria-label="${open ? 'Fechar' : 'Abrir'} ${esc(name)}">${B.ph('caret-down')}</button>`}<label><input type="checkbox" data-tree="${esc(id)}"${mark === 'on' ? ' checked' : ''}${mark === 'mixed' ? ' data-mixed' : ''}><span>${esc(name)}</span></label></div>${children ? `<ul>${children}</ul>` : ''}</li>`;
    }
    function toggles(name, options, counts) {
        const on = new Set(state.f[name]);
        return options.map(([value, label]) => { const n = counts?.[name]?.[String(value)] || 0, pressed = on.has(String(value)); return `<button type="button" class="qs-tog${!n && !pressed ? ' none' : ''}" data-tog="${name}" data-v="${esc(value)}" aria-pressed="${pressed}" aria-label="${esc(label)}: ${n.toLocaleString('pt-BR')} ${n === 1 ? 'questão' : 'questões'}">${pressed ? B.ph('check') : ''}${esc(label)}${state.loaded ? `<small>${n.toLocaleString('pt-BR')}</small>` : ''}</button>`; }).join('');
    }
    function filters() {
        const f = state.f, years = [...new Set([...state.pool.map(e => e.ano).filter(Boolean).map(Number), ...f.ano.map(Number)])].sort((a, b) => b - a);
        const exams = [...new Set([...state.pool.map(e => e.prova).filter(Boolean), ...f.prova.filter(p => !p.startsWith('@'))])].sort((a, b) => a.localeCompare(b, 'pt'));
        const span = Core.ranges(f.ano), from = span[0]?.from ?? '', to = span[span.length - 1]?.to ?? '', yearOptions = [['', '—'], ...[...years].reverse().map(y => [y, y])];
        const saved = combos(), counts = state.loaded ? Core.facets(state.pool, f, QB.banco(), QB.origemDe) : null;
        return `<aside class="qs-filters${state.open ? ' open' : ''}">
            ${saved.length ? `<section class="qs-group"><h2>Combinações salvas</h2><div class="qs-saved">${saved.map(c => `<span class="qs-combo"><button type="button" class="qs-tog" data-bk="use" data-id="${esc(c.id)}">${esc(c.nome)}</button><button type="button" class="qs-x" data-bk="unsave" data-id="${esc(c.id)}" aria-label="Apagar a combinação ${esc(c.nome)}">${B.ph('x')}</button></span>`).join('')}</div></section>` : ''}
            <fieldset class="qs-group qs-tree-box"><legend>Matéria, conteúdo e assunto</legend><ul class="qs-tree">${appData.cycleItems.map(s => treeNode(String(s.id), '', '', s.subject, ` ${window.KingMaterias.color(s)}`)).join('') || '<li class="qg-muted">Nenhuma matéria cadastrada.</li>'}</ul></fieldset>
            <fieldset class="qs-group"><legend>Prova</legend><div class="qs-toggles">${toggles('prova', Object.entries(ORIGINS).map(([id, label]) => [`@${id}`, label]), counts)}</div>
                ${exams.length ? state.moreExams ? `<div class="qs-toggles">${toggles('prova', exams.map(p => [p, p]), counts)}</div><button type="button" class="qs-link" data-bk="exams" aria-expanded="true">Menos provas</button>` : `<button type="button" class="qs-link" data-bk="exams" aria-expanded="false">Escolher provas específicas (${exams.length})</button>` : ''}</fieldset>
            <fieldset class="qs-group"><legend>Ano</legend><div class="qs-range"><label>De<select class="qg-input" data-ano="de">${UI.options(yearOptions, from)}</select></label><label>Até<select class="qg-input" data-ano="ate">${UI.options(yearOptions, to)}</select></label></div>
                ${years.length ? `<p class="qg-muted qs-hint">Ou marque anos soltos:</p><div class="qs-toggles qs-years">${toggles('ano', years.map(y => [y, y]), counts)}</div>` : ''}</fieldset>
            <fieldset class="qs-group"><legend>Dificuldade</legend><div class="qs-toggles">${toggles('dif', Object.entries(Core.DIF), counts)}</div></fieldset>
            <fieldset class="qs-group"><legend>Situação</legend><div class="qs-toggles">${toggles('situacao', Object.entries(Core.SITUATIONS), counts)}</div></fieldset></aside>`;
    }
    /* Muitos pedaços da mesma matéria viram uma etiqueta só ("Matemática · 22 conteúdos"). */
    function tags() {
        const bySubject = new Map();
        for (const x of targets()) { const id = String(x.subject.id); if (!bySubject.has(id)) bySubject.set(id, []); bySubject.get(id).push(x); }
        return [...bySubject.values()].flatMap(list => {
            const one = x => [x.key.join('|'), x.item ? `${x.topic.nome} › ${x.item.nome}` : x.topic ? `${x.subject.subject} › ${x.topic.nome}` : x.subject.subject];
            if (list.length <= 3) return list.map(one);
            const topics = list.filter(x => !x.item).length, items = list.length - topics;
            const parts = [topics && `${topics} ${topics === 1 ? 'conteúdo' : 'conteúdos'}`, items && `${items} ${items === 1 ? 'assunto' : 'assuntos'}`].filter(Boolean).join(' + ');
            return [[`@${list[0].subject.id}`, `${list[0].subject.subject} · ${parts}`]];
        });
    }
    /* Etiquetas do que está escolhido; cada uma sai sozinha. */
    function pills() {
        const f = state.f, chip = (kind, value, label) => `<button type="button" class="qg-pill on" data-bk="drop" data-kind="${kind}" data-v="${esc(value)}" aria-label="Tirar ${esc(label)}">${esc(label)} ${B.ph('x')}</button>`;
        return [
            ...tags().map(([value, label]) => chip('alvos', value, label)),
            ...f.prova.map(p => chip('prova', p, examLabel(p))),
            ...Core.ranges(f.ano).map(y => chip('ano', `${y.from}-${y.to}`, y.label)),
            ...f.dif.map(d => chip('dif', d, Core.DIF[d] || d)),
            ...f.situacao.map(s => chip('situacao', s, Core.SITUATIONS[s] || s)),
        ].join('');
    }
    let visible = [];
    function renderBank() {
        const list = state.loaded && !state.error ? shown() : [], page = Core.pages(list.length, state.f.size, state.f.page), { topic } = target(), chips = pills(), focus = document.activeElement && bankBox.contains(document.activeElement) ? ['tree', 'tog', 'v', 'bk', 'key', 'ano', 'f'].map(k => document.activeElement.dataset[k]) : null;
        visible = list.slice(page.from, page.to);
        // A árvore e a coluna de filtros não voltam ao topo a cada marcação.
        const scrolls = [...bankBox.querySelectorAll('.qs-filters, .qs-tree')].map(node => node.scrollTop);
        bankBox.innerHTML = `<div class="qg-row mt-head"><h1 class="qg-sp">Banco de questões</h1><button type="button" class="qg-btn light qs-open" data-bk="filters" aria-expanded="${state.open}">${B.ph('funnel')} Filtros</button></div>
            <div class="qs-bank">${filters()}<div class="qs-main">${chips ? `<div class="qg-row qs-chips">${chips}<button type="button" class="qs-link" data-bk="clear">${B.ph('x')} Limpar tudo</button><button type="button" class="qs-link" data-bk="save">${B.ph('star')} Salvar seleção</button></div>` : ''}
            <div class="qg-row qs-tools"><b class="qg-sp" role="status">${state.error ? esc(state.error) : state.loaded ? `${list.length.toLocaleString('pt-BR')} ${list.length === 1 ? 'questão' : 'questões'}` : 'Carregando…'}</b><label>Ordem <select class="qg-input" data-f="ordem">${UI.options(Object.entries(Core.ORDERS), state.f.ordem)}</select></label><label>Por página <select class="qg-input" data-f="size">${UI.options([[10, 10], [20, 20]], state.f.size)}</select></label></div>
            ${visible.map((entry, i) => cardHtml(entry, page.from + i + 1)).join('')}
            ${state.loaded && !list.length ? `<div class="qs-empty"><p>Nenhuma questão com estes filtros.</p>${topic ? `<button type="button" class="qg-btn" data-bk="generate">${B.ph('sparkle')} Criar 5 com IA</button>` : ''}</div>` : ''}
            ${page.last > 1 ? `<nav class="qs-pages" aria-label="Páginas">${page.numbers.map(n => n ? `<button type="button" data-bk="page" data-page="${n}"${n === page.page ? ' aria-current="page"' : ''}>${n}</button>` : '<span>…</span>').join('')}</nav>` : ''}</div></div>`;
        state.f.page = page.page;
        for (const box of bankBox.querySelectorAll('[data-mixed]')) box.indeterminate = true;
        bankBox.querySelectorAll('.qs-filters, .qs-tree').forEach((node, i) => { if (scrolls[i]) node.scrollTop = scrolls[i]; });
        if (focus) refocus(focus);
        for (const entry of visible) { const c = card(entry.id); if (!c.q && !c.error && !c.asked) { c.asked = true; ease(() => load(entry, c, () => redrawCard(entry.id))); } }
    }
    /* Depois de redesenhar, o foco volta para o mesmo controle (teclado e leitor de tela não se perdem). */
    function refocus([tree, tog, v, bk, key, ano, f]) {
        const sel = tree ? `[data-tree="${CSS.escape(tree)}"]` : tog ? `[data-tog="${tog}"][data-v="${CSS.escape(v)}"]` : bk === 'twist' ? `[data-bk="twist"][data-key="${CSS.escape(key)}"]` : ano ? `[data-ano="${ano}"]` : f ? `[data-f="${f}"]` : bk ? `[data-bk="${bk}"]` : '';
        if (sel) bankBox.querySelector(sel)?.focus({ preventScroll: true });
    }
    function setFilter(next, reload) {
        state.f = { ...state.f, ...next, page: 1 }; keep();
        reload ? loadBank() : renderBank();
    }
    function yearSpan(from, to) {
        if (!from && !to) return [];
        const a = Number(from || to), b = Number(to || from), out = [];
        for (let y = Math.min(a, b); y <= Math.max(a, b); y++) out.push(String(y));
        return out;
    }
    /* Fonte fora do ar: um aviso só, no lugar de vários cartões iguais. */
    const failed = () => visible.filter(entry => card(entry.id).error);
    const cardHtml = (entry, number) => { const c = card(entry.id), { subject } = place(entry), bad = c.error ? failed() : []; if (c.error && bad[0] !== entry) return `<article class="qs-card" data-id="${esc(entry.id)}" hidden></article>`; if (bad.length > 1) return `<article class="qs-card" data-id="${esc(entry.id)}">${body(entry, { ...c, error: `${bad.length} questões desta página não abriram. ${c.error}` })}</article>`; return `<article class="qs-card" data-id="${esc(entry.id)}" ${subject ? window.KingMaterias.color(subject) : ''}>${head(entry, c.q, number)}${body(entry, c)}${c.q && !c.done ? `<footer><button type="button" class="qg-btn" data-bk="answer"${c.choice === null ? ' disabled' : ''}>Responder</button>${past(entry) ? `<small class="qg-muted">${esc(past(entry))}</small>` : ''}${['ia', 'imp'].includes(entry.fonte) ? `<span class="qg-sp"></span><button type="button" class="qs-star" data-bk="delete" aria-label="Apagar questão">${B.ph('trash')}</button>` : ''}</footer>` : c.done ? '<footer><button type="button" class="qs-link" data-bk="again">Refazer</button></footer>' : ''}</article>`; };
    function redrawCard(id, again) {
        const node = [...bankBox.querySelectorAll('.qs-card')].find(x => x.dataset.id === id), at = visible.findIndex(e => e.id === id);
        if (!node || at < 0) return;
        if (!again) for (const other of failed()) if (other.id !== id) redrawCard(other.id, true);
        const number = (state.f.page - 1) * state.f.size + at + 1, focus = node.contains(document.activeElement) && document.activeElement.dataset.alt;
        node.outerHTML = cardHtml(visible[at], number);
        if (focus !== undefined && focus !== false) [...bankBox.querySelectorAll('.qs-card')].find(x => x.dataset.id === id)?.querySelector(`[data-alt="${focus}"]`)?.focus({ preventScroll: true });
    }
    bankBox.addEventListener('change', event => {
        const el = event.target, name = el.dataset.f;
        if (el.dataset.tree) return setFilter({ alvos: Core.toggleTree(state.f.alvos, el.dataset.tree.split('|'), el.checked, tree) }, true);
        if (el.dataset.ano) { const de = bankBox.querySelector('[data-ano="de"]').value, ate = bankBox.querySelector('[data-ano="ate"]').value; return setFilter({ ano: yearSpan(de, ate) }); }
        if (!name) return;
        state.f[name] = name === 'size' ? Number(el.value) : el.value; state.f.page = 1;
        if (name === 'ordem') state.f.semente = seed();
        keep(); renderBank();
    });
    bankBox.addEventListener('click', async event => {
        const button = event.target.closest('button');
        if (!button) return;
        const action = button.dataset.bk, node = button.closest('.qs-card'), entry = node && visible.find(e => e.id === node.dataset.id), c = entry && card(entry.id);
        if (action === 'filters') { state.open = !state.open; renderBank(); }
        if (button.dataset.tog) { const name = button.dataset.tog, v = button.dataset.v, now = state.f[name]; return setFilter({ [name]: now.includes(v) ? now.filter(x => x !== v) : [...now, v].sort() }); }
        if (action === 'twist') { const key = button.dataset.key; state.opened.has(key) ? state.opened.delete(key) : state.opened.add(key); return renderBank(); }
        if (action === 'exams') { state.moreExams = !state.moreExams; return renderBank(); }
        if (action === 'clear') { const before = choice(state.f); setFilter(choice(blankFilter()), true); return mostrarDesfazer('Filtros limpos.', () => setFilter(before, true)); }
        if (action === 'drop') {
            const kind = button.dataset.kind, v = button.dataset.v, f = state.f;
            if (kind === 'alvos') return setFilter({ alvos: f.alvos.filter(a => v.startsWith('@') ? String(a[0]) !== v.slice(1) : a.join('|') !== v) }, true);
            if (kind === 'ano') { const [a, b] = v.split('-').map(Number); return setFilter({ ano: f.ano.filter(y => Number(y) < a || Number(y) > b) }); }
            return setFilter({ [kind]: f[kind].filter(x => x !== v) });
        }
        if (action === 'save') return saveCombo();
        if (action === 'use') { const c = combos().find(x => x.id === button.dataset.id); if (c) { setFilter(Core.normalize(c.f), true); showToast(`Filtros "${c.nome}" aplicados.`); } return; }
        if (action === 'unsave') { const before = combos(), c = before.find(x => x.id === button.dataset.id); appData.filtrosQuestoes = before.filter(x => x !== c); saveAppData(); renderBank(); return mostrarDesfazer('Combinação apagada.', () => { appData.filtrosQuestoes = before; saveAppData(); renderBank(); }); }
        if (action === 'page') { state.f.page = Number(button.dataset.page); renderBank(); bankBox.scrollIntoView({ block: 'start' }); }
        if (action === 'generate') { button.disabled = true; button.textContent = 'Criando…'; try { await QB.gerar(target()); showToast('5 questões criadas.'); } catch (error) { showToast(error.message, true); } loadBank(); }
        if (!entry) return;
        if (action === 'answer' && c.choice !== null && !c.done) { c.done = true; grade(entry, c); return redrawCard(entry.id); }
        if (action === 'again') { const q = c.q; cards.set(entry.id, { ...fresh(), q, asked: true }); return redrawCard(entry.id); }
        if (action === 'delete') { const bank = QB.banco(), before = [bank.geradas, bank.importadas]; QB.excluir(entry.id); loadBank(); return mostrarDesfazer('Questão apagada.', () => { [bank.geradas, bank.importadas] = before; saveAppData(); loadBank(); }); }
        if (button.dataset.qs === 'retry') { for (const other of failed()) { const x = card(other.id); x.error = ''; redrawCard(other.id); ease(() => load(other, x, () => redrawCard(other.id))); } return; }
        if (button.dataset.qs === 'skip') {
            const good = [...bankBox.querySelectorAll('.qs-card:not([hidden])')].find(x => x !== node && node.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING), more = bankBox.querySelector('[aria-current="page"] + [data-page], [aria-current="page"] + span + [data-page]');
            if (good) return good.scrollIntoView({ block: 'start' });
            return more ? more.click() : showToast('Não há mais questões nesta lista. Tente de novo em alguns minutos.');
        }
        act(button, entry, c, () => redrawCard(entry.id));
    });

    function saveCombo() {
        const node = UI.modal('qsCombo', 'Salvar esta seleção', `<form class="qs-form"><label>Nome<input class="qg-input" name="nome" maxlength="40" required placeholder="Ex.: Exatas ENEM fáceis"></label></form>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-ok>Salvar</button>');
        const input = node.querySelector('[name=nome]'), ok = () => {
            const nome = input.value.trim().slice(0, 40);
            if (!nome) return input.focus();
            const same = combos().find(c => c.nome.toLowerCase() === nome.toLowerCase());
            if (same) same.f = choice(state.f); else combos().push({ id: UI.uid(), nome, f: choice(state.f) });
            saveAppData(); node.close(); renderBank(); showToast(same ? `"${nome}" atualizada.` : `"${nome}" salva.`);
        };
        node.querySelector('form').addEventListener('submit', event => { event.preventDefault(); ok(); });
        node.querySelector('[data-ok]').addEventListener('click', ok);
        input.focus();
    }

    /* ---------- Treinar: escolha ---------- */
    const trainTargets = () => state.train.targets.map(([s, t, i]) => find(s, t, i)).filter(x => x.subject);
    const trainList = () => (state.trainPool || []).filter(e => (!state.train.dif || String(e.dif) === state.train.dif) && (!state.train.only || Core.situation(e.id, QB.banco(), state.train.only)));
    async function loadTrain() {
        state.trainPool = null; renderTrain();
        const request = ++state.request;
        try { const pool = await poolFor(trainTargets()); if (request === state.request) state.trainPool = pool; } catch (error) { state.trainPool = []; showToast(error.message, true); }
        renderTrain();
    }
    function weakest() {
        const out = [];
        for (const subject of appData.cycleItems) for (const topic of subject.topicos || []) { const stat = Check.stats(appData.historyItems, subject, topic); if (stat.questions >= 5) out.push({ subject, topic, pct: stat.pct }); }
        return out.sort((a, b) => a.pct - b.pct).slice(0, 5);
    }
    const seg = (name, options, value) => `<div class="qs-seg" role="group">${options.map(([id, label]) => `<button type="button" data-tr="set" data-name="${name}" data-value="${id}" aria-pressed="${String(id) === String(value)}">${label}</button>`).join('')}</div>`;
    function renderTrain() {
        const t = state.train, chosen = trainTargets(), total = state.trainPool ? trainList().length : -1, saved = readExam(), weak = weakest();
        trainBox.innerHTML = `<h1>Treinar</h1>${saved ? `<div class="qs-resume"><span class="qg-sp"><b>${esc(saved.title)}</b><small>${saved.answers.filter(a => a?.choice != null).length} de ${saved.ids.length} respondidas</small></span><button type="button" class="qg-btn" data-tr="resume">Continuar</button><button type="button" class="qg-btn light" data-tr="discard">Descartar</button></div>` : ''}
            <section class="qs-setup"><h2>O que treinar</h2><div class="qg-row">${chosen.map((x, i) => `<button type="button" class="qs-chip" data-tr="remove" data-i="${i}" ${window.KingMaterias.color(x.subject)} aria-label="Tirar ${esc((x.item || x.topic)?.nome || x.subject.subject)}">${B.icon(x.subject.subject, 28)}<span>${esc((x.item || x.topic)?.nome || x.subject.subject)}</span>${B.ph('x')}</button>`).join('') || '<span class="qg-pill">Todas as matérias, misturadas</span>'}<button type="button" class="qg-btn light" data-tr="add">${B.ph('plus')} Escolher</button>${weak.length ? `<button type="button" class="qg-btn light" data-tr="weak">${B.ph('target')} Os ${weak.length} mais fracos</button>` : ''}</div>
            <h2>Quantas</h2>${seg('count', [10, 15, 20].map(n => [n, n]), t.count)}<h2>Dificuldade</h2>${seg('dif', [['', '40 · 40 · 20'], ...Object.entries(Core.DIF)], t.dif)}<h2>Quais</h2>${seg('only', [['', 'Todas'], ['nao', 'Não feitas'], ['errei', 'Erradas']], t.only)}<h2>Correção</h2>${seg('when', [['now', 'Na hora'], ['end', 'No final']], t.when)}
            <button type="button" class="qg-btn qs-go" data-tr="start"${total > 0 ? '' : ' disabled'}>${B.ph('play')} ${total < 0 ? 'Contando…' : total ? `Começar com ${Math.min(t.count, total)}` : 'Nenhuma questão'}</button>
            <div class="qg-row">${chosen.length === 1 && chosen[0].topic ? `<button type="button" class="qg-btn light" data-tr="generate">${B.ph('sparkle')} Criar 5 com IA</button>` : ''}<button type="button" class="qg-btn light" data-tr="pdf"${total > 0 ? '' : ' disabled'}>Lista em PDF</button><button type="button" class="qg-btn light" data-tr="import">${B.ph('upload-simple')} Importar prova</button></div></section>`;
    }
    /* Misturado: divide por matéria, para as que têm mais questões não tomarem o treino. */
    function take() {
        const { count, dif } = state.train, options = { answered: answered(), weights: weights(), useMix: !dif }, list = trainList();
        if (trainTargets().length === 1) return Pick.pick(list, { ...options, count });
        return Core.spread(list, entry => String(QB.materiaDaEntrada(entry)?.id || entry.disc), count, (group, n) => Pick.pick(group, { ...options, count: n }), Pick.shuffle);
    }
    const keepTrain = () => store('qg_treino', state.train);
    trainBox.addEventListener('click', async event => {
        const button = event.target.closest('[data-tr]');
        if (!button) return;
        const action = button.dataset.tr, t = state.train, chosen = trainTargets(), title = chosen.length === 1 ? (chosen[0].item || chosen[0].topic)?.nome || chosen[0].subject.subject : 'Treino misturado';
        if (action === 'set') { const { name, value } = button.dataset; t[name] = name === 'count' ? Number(value) : value; keepTrain(); renderTrain(); }
        if (action === 'add') window.KingEstudo.pick({ title: 'O que treinar', whole: true }, next => { t.targets = [...t.targets.filter(x => x.join('|') !== [next.subjectId, next.topicId || '', next.itemId || ''].join('|')), [String(next.subjectId), next.topicId || '', next.itemId || '']]; keepTrain(); loadTrain(); });
        if (action === 'remove') { t.targets.splice(Number(button.dataset.i), 1); keepTrain(); loadTrain(); }
        if (action === 'weak') trainWeakest();
        if (action === 'start') { const only = chosen.length === 1 && chosen[0].topic && !chosen[0].item ? chosen[0] : null; start(take(), { title, mode: t.when, verify: only }); }
        if (action === 'pdf') printList(take(), title);
        if (action === 'import') window.KingExamImport?.open();
        if (action === 'generate') { button.disabled = true; button.textContent = 'Criando…'; try { await QB.gerar(chosen[0]); showToast('5 questões criadas.'); } catch (error) { showToast(error.message, true); } loadTrain(); }
        if (action === 'resume') resumeExam();
        if (action === 'discard') { const old = localStorage.getItem(examKey()); localStorage.removeItem(examKey()); renderTrain(); mostrarDesfazer('Prova descartada.', () => { localStorage.setItem(examKey(), old); renderTrain(); }); }
    });

    /* ---------- modo foco ---------- */
    const examKey = () => `king_prova:${appData.accountUid || 'local'}`;
    const readExam = () => { const saved = store(examKey()); return saved?.ids?.length ? saved : null; };
    let run = null;
    function start(entries, options = {}) {
        if (!entries.length) return showToast('Nenhuma questão disponível aqui. Crie com a IA ou importe uma prova.', true);
        closeRun();
        const node = document.createElement('div');
        node.className = 'qs-screen'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.setAttribute('aria-label', options.title || 'Treino');
        document.body.append(node);
        run = { node, entries, title: 'Treino', mode: 'now', limit: 0, index: 0, cards: entries.map(fresh), seconds: entries.map(() => 0), skipped: new Set(), left: options.limit || 0, focus: document.activeElement, sheet: false, ...options };
        node.addEventListener('click', clickRun);
        node.addEventListener('contextmenu', event => { const alt = event.target.closest('[data-alt]'), c = run?.cards[run.index]; if (alt && c && !c.done) { event.preventDefault(); act({ dataset: { cut: alt.dataset.alt } }, run.entries[run.index], c, drawRun); } });
        run.clock = setInterval(tick, 1000);
        document.documentElement.classList.add('tr-open');
        show(run.index);
    }
    function tick() {
        const r = run;
        if (!r || r.ended || document.hidden) return;
        const c = r.cards[r.index];
        if (c.q && !c.done) r.seconds[r.index]++;
        if (r.limit && --r.left <= 0) { showToast('Tempo encerrado.'); return finish(); }
        if (r.mode === 'exam' && r.seconds.reduce((a, b) => a + b, 0) % 10 === 0) keepExam();
        const ring = r.node.querySelector('[data-ring]'), total = r.node.querySelector('[data-left]');
        if (ring) { const s = r.seconds[r.index]; ring.dataset.level = Core.level(s); ring.querySelector('circle + circle').style.strokeDashoffset = 100 - Math.min(100, s / Core.TARGET * 100); ring.querySelector('b').textContent = Core.clock(s); }
        if (total) total.textContent = Core.clock(r.left);
    }
    function keepExam() { const r = run; if (r?.mode === 'exam' && !r.ended) store(examKey(), { title: r.title, area: r.area, ids: r.entries.map(e => e.id), index: r.index, limit: r.limit, left: r.left, seconds: r.seconds, answers: r.cards.map(c => ({ choice: c.choice, cut: [...c.cut] })) }); }
    async function resumeExam() {
        const saved = readExam();
        if (!saved) return;
        showToast('Abrindo a prova…');
        try {
            const entries = await QB.porIds(saved.ids);
            start(entries, { title: saved.title, mode: 'exam', limit: saved.limit, area: saved.area });
            const at = new Map(saved.ids.map((id, i) => [id, i]));
            run.left = saved.left; entries.forEach((e, i) => { const k = at.get(e.id); run.seconds[i] = saved.seconds[k] || 0; run.cards[i].choice = saved.answers[k]?.choice ?? null; run.cards[i].cut = new Set(saved.answers[k]?.cut || []); });
            show(Math.min(saved.index, entries.length - 1));
        } catch (error) { showToast(error.message, true); }
    }
    function show(index) {
        const r = run; r.index = index; r.sheet = false;
        const entry = r.entries[index], c = r.cards[index];
        drawRun(); r.node.scrollTop = 0;
        if (!c.q) load(entry, c, () => { if (run === r && r.entries[r.index] === entry) drawRun(); });
        const ahead = r.entries[index + 1]; if (ahead) QB.conteudo(ahead).catch(() => {});
    }
    const hidden = () => run.mode !== 'now';
    function drawRun() {
        const r = run, entry = r.entries[r.index], c = r.cards[r.index], last = r.index + 1 === r.entries.length, { subject } = place(entry), done = r.cards.filter(x => hidden() ? x.choice !== null : x.done).length;
        const ring = `<div class="qs-ring" data-ring data-level="${Core.level(r.seconds[r.index])}" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9"/><circle cx="18" cy="18" r="15.9" pathLength="100" stroke-dasharray="100" style="stroke-dashoffset:${100 - Math.min(100, r.seconds[r.index] / Core.TARGET * 100)}"/></svg><b>${Core.clock(r.seconds[r.index])}</b></div>`;
        const focus = document.activeElement?.dataset?.alt;
        r.node.innerHTML = `<header class="qs-top"><button type="button" class="qg-round" data-run="quit" aria-label="Sair">${B.ph('x')}</button><div class="qs-progress"><i style="width:${done / r.entries.length * 100}%"></i></div><b>${r.index + 1}/${r.entries.length}</b>${r.limit ? `<b class="qs-left" data-left>${Core.clock(r.left)}</b>` : ''}${hidden() ? `<button type="button" class="qg-btn light" data-run="sheet" aria-expanded="${r.sheet}">Folha</button>` : ''}${ring}</header>
            ${r.sheet ? `<div class="qs-sheet">${r.entries.map((e, i) => `<button type="button" data-run="go" data-i="${i}" class="${r.cards[i].choice !== null ? 'on' : ''}"${i === r.index ? ' aria-current="true"' : ''}>${i + 1}<small>${r.cards[i].choice !== null ? LETTERS[r.cards[i].choice] : '–'}</small></button>`).join('')}<button type="button" class="qg-btn" data-run="deliver">Entregar</button></div>` : ''}
            <article class="qs-focus" ${subject ? window.KingMaterias.color(subject) : ''}>${head(entry, c.q, 0, c.done && !hidden())}${body(entry, c, hidden())}</article>
            <footer class="qs-foot">${hidden() ? `<button type="button" class="qg-btn light" data-run="prev"${r.index ? '' : ' disabled'}>${B.ph('caret-left')} Anterior</button>${last ? '<button type="button" class="qg-btn" data-run="deliver">Entregar</button>' : `<button type="button" class="qg-btn" data-run="next">Próxima ${B.ph('caret-right')}</button>`}` : c.done ? `<button type="button" class="qg-btn" data-run="next">${last ? 'Ver resultado' : 'Próxima'} ${B.ph('caret-right')}</button>` : `<button type="button" class="qg-btn light" data-run="skip">Pular</button><button type="button" class="qg-btn" data-run="answer"${c.choice === null ? ' disabled' : ''}>Responder</button>`}</footer>`;
        if (focus !== undefined) r.node.querySelector(`[data-alt="${focus}"]`)?.focus({ preventScroll: true });
    }
    const answerOf = (r, i) => { const c = r.cards[i], q = c.q; return c.done ? { id: r.entries[i].id, choice: c.choice, ok: c.choice === q.correta, seconds: r.seconds[i], topic: place(r.entries[i]).name, itemId: r.entries[i].itemId || '' } : { skipped: true, seconds: r.seconds[i] }; };
    function answerNow() {
        const r = run, c = r.cards[r.index];
        if (!c.q || c.choice === null || c.done) return;
        c.done = true; grade(r.entries[r.index], c, { seconds: r.seconds[r.index], onAnswer: r.onAnswer, index: r.index });
        drawRun(); r.node.querySelector('[data-run="next"]')?.focus({ preventScroll: true });
    }
    function next() { const r = run; if (r.index + 1 < r.entries.length) { show(r.index + 1); keepExam(); } else finish(); }
    function closeRun() { if (!run) return; clearInterval(run.clock); run.node.remove(); document.documentElement.classList.remove('tr-open'); const { focus, onClose, answersDone } = run; run = null; focus?.focus?.(); onClose?.(answersDone); refreshActive(); }
    function quit() {
        const r = run;
        if (r.ended) return closeRun();
        const some = r.cards.some(c => c.done) || (hidden() && r.cards.some(c => c.choice !== null));
        if (!some) { if (r.mode === 'exam') localStorage.removeItem(examKey()); return closeRun(); }
        if (r.mode === 'exam') { keepExam(); closeRun(); return showToast('Prova guardada. Continue em Treinar.'); }
        finish();
    }
    async function finish() {
        const r = run;
        if (!r || r.ended) return;
        r.ended = true; clearInterval(r.clock);
        if (hidden()) {
            r.node.innerHTML = '<div class="qs-end"><p class="qg-muted">Corrigindo…</p></div>';
            for (let i = 0; i < r.entries.length; i++) {
                const c = r.cards[i];
                if (c.choice === null) continue;
                if (!c.q) try { c.q = await QB.conteudo(r.entries[i]); } catch { /* fica em branco */ }
                if (run !== r) return;
                if (c.q) { c.done = true; grade(r.entries[i], c, { seconds: r.seconds[i], onAnswer: r.onAnswer, index: i }); }
            }
            if (r.mode === 'exam') localStorage.removeItem(examKey());
        }
        const answers = r.entries.map((_, i) => answerOf(r, i)), sum = Pick.summary(answers); r.answersDone = answers;
        let gate = '';
        if (sum.total) {
            appData.treinos = [...(appData.treinos || []), { id: UI.uid('treino'), em: Date.now(), titulo: r.title, total: sum.total, acertos: sum.hits, segundos: sum.seconds, conteudos: sum.topics.slice(0, 12), tempos: answers.slice(0, 180).map(a => a.skipped ? 0 : a.ok ? a.seconds : -a.seconds) }].slice(-80);
            if (r.verify && sum.total === r.entries.length) { const result = Check.verify(r.verify.topic, sum.total, sum.hits); if (result) { gate = `<p class="qs-gate ${result.approved ? 'ok' : 'no'}">${result.approved ? `${esc(r.verify.topic.nome)}: concluído.` : `Faltou chegar em ${Check.GATE}% para concluir o conteúdo.`}</p>`; if (result.approved) r.verify.topic.fraco = false; if (result.approved && result.first) B.celebrate(); } }
            if (r.mode === 'exam') appData.simuladosItems.push({ id: Date.now() + Math.floor(Math.random() * 1000), title: r.title, date: dataLocalISO(), tempoMin: Math.max(1, Math.round(r.seconds.reduce((a, b) => a + b, 0) / 60)), format: 'banco', area: r.area || 'Geral', total: r.entries.length, acertos: sum.hits, erros: sum.total - sum.hits, brancos: r.entries.length - sum.total, mainError: '', nextStep: '', attachment: '' });
            r.onFinish?.(sum, answers);
            saveAppData(); window.KingMaterias?.render(); window.KingHoje?.render?.();
        }
        r.wrong = r.entries.map((entry, i) => [entry, i]).filter(([, i]) => r.cards[i].done && r.cards[i].choice !== r.cards[i].q.correta);
        r.sum = sum; r.gate = gate; r.answers = answers;
        drawEnd();
    }
    function drawEnd() {
        const r = run, { sum } = r, chart = Core.bars(r.answers), over = r.answers.filter(a => !a.skipped && a.seconds > Core.TARGET).length;
        r.node.innerHTML = `<header class="qs-top"><button type="button" class="qg-round" data-run="close" aria-label="Fechar">${B.ph('x')}</button><b class="qg-sp">${esc(r.title)}</b></header><div class="qs-end">${sum.total ? `<div class="qs-score"><b class="qg-n">${sum.pct}%</b><span>${sum.hits} de ${sum.total} certas · ${Core.clock(sum.seconds / sum.total)} por questão</span></div>${r.gate}
            <section><h2>Por conteúdo</h2>${sum.topics.map(t => `<div class="qs-topic"><span>${esc(t.name)}</span><div class="qg-bar"><i style="width:${t.hits / t.total * 100}%"></i></div><b>${t.hits}/${t.total}</b></div>`).join('')}</section>
            <section><h2>Tempo por questão</h2><p class="qg-muted">${over ? `${over} ${over === 1 ? 'passou' : 'passaram'} de 3 minutos.` : 'Todas dentro de 3 minutos.'}</p><div class="qs-times" role="img" aria-label="Tempo de cada questão"><em style="bottom:${chart.line}%"><span>3 min</span></em>${chart.rows.map(row => `<div class="${row.skipped ? 'skip' : row.ok ? 'ok' : 'no'}${row.hot ? ' hot' : ''}" style="height:${Math.max(2, row.height)}%" title="Questão ${row.n}: ${Core.clock(row.seconds)}"><small>${row.n}</small></div>`).join('')}</div></section>
            ${r.wrong.length ? `<section><h2>Erros (${r.wrong.length})</h2>${r.wrong.map(([entry, i]) => { const c = r.cards[i], { subject, name } = place(entry); return `<div class="qs-wrong" data-i="${i}" ${subject ? window.KingMaterias.color(subject) : ''}><div class="qg-row">${subject ? B.icon(subject.subject, 30) : ''}<span class="qg-sp"><b>${i + 1}. ${esc(name)}</b><small>Você: ${LETTERS[c.choice]} · Certa: ${LETTERS[c.q.correta]} · ${Core.clock(r.seconds[i])}</small></span></div>${c.errorId ? causes(c) : ''}</div>`; }).join('')}</section>` : ''}` : '<p class="qg-muted">Nenhuma questão respondida.</p>'}
            <div class="qg-row qs-actions">${r.wrong.length ? `<button type="button" class="qg-btn" data-run="redo">${B.ph('arrow-counter-clockwise')} Revisar estes erros</button>` : ''}<button type="button" class="qg-btn light" data-run="close">Fechar</button></div></div>`;
    }
    function clickRun(event) {
        const button = event.target.closest('button');
        if (!button || !run) return;
        const r = run, action = button.dataset.run;
        if (r.ended) {
            if (action === 'close') return closeRun();
            if (action === 'redo') return start(r.wrong.map(([entry]) => entry), { title: `${r.title} · erros`, onAnswer: () => ({}) });
            const i = Number(button.closest('[data-i]')?.dataset.i);
            if (button.dataset.cause) act(button, r.entries[i], r.cards[i], () => { const top = r.node.scrollTop; drawEnd(); r.node.scrollTop = top; });
            return;
        }
        if (action === 'quit') quit();
        else if (action === 'answer') answerNow();
        else if (action === 'next') next();
        else if (action === 'skip') next();
        else if (button.dataset.qs === 'skip') hidden() && r.index + 1 === r.entries.length ? deliver() : next();
        else if (action === 'prev') show(Math.max(0, r.index - 1));
        else if (action === 'go') show(Number(button.dataset.i));
        else if (action === 'sheet') { r.sheet = !r.sheet; drawRun(); }
        else if (action === 'deliver') deliver();
        else act(button, r.entries[r.index], r.cards[r.index], () => { if (run === r) { const top = r.node.scrollTop; drawRun(); r.node.scrollTop = top; } });
    }
    function deliver() {
        const blank = run.cards.filter(c => c.choice === null).length;
        if (!blank) return finish();
        const node = UI.modal('qsDeliver', 'Entregar agora?', `<p>${blank} ${blank === 1 ? 'questão está em branco' : 'questões estão em branco'}.</p>`, '<button type="button" class="qg-btn light" data-close>Voltar</button><button type="button" class="qg-btn" data-ok>Entregar</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => { node.close(); finish(); });
    }
    document.addEventListener('keydown', event => {
        if (!run || run.ended || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('.king-modal')) return;
        const c = run.cards[run.index], k = LETTERS.indexOf(event.key.toUpperCase());
        if (k >= 0 && c.q?.alternativas[k] && !c.done) act({ dataset: { alt: k } }, run.entries[run.index], c, drawRun);
        else if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') hidden() ? next() : c.done ? next() : answerNow();
        else if (event.key === 'Escape') quit();
        else if (hidden() && event.key === 'ArrowRight' && run.index + 1 < run.entries.length) show(run.index + 1);
        else if (hidden() && event.key === 'ArrowLeft' && run.index) show(run.index - 1);
    });
    window.addEventListener('pagehide', keepExam);

    /* ---------- atalhos das outras telas ---------- */
    async function openTopic(subjectId, topicId, action) {
        const scope = find(subjectId, topicId);
        if (!scope.topic) return;
        if (action === 'train') { state.train.targets = [[String(subjectId), topicId, '']]; keepTrain(); showSection('treinar'); return; }
        showToast('Separando as questões…');
        try {
            let pool = await poolFor([scope]);
            if (pool.length < Check.MIN_QUESTIONS) { await QB.gerar(scope); pool = await poolFor([scope]); }
            start(Pick.pick(pool, { count: 10, answered: answered(), weights: weights() }), { title: `Verificação · ${scope.topic.nome}`, verify: scope });
        } catch (error) { showToast(error.message || 'Não foi possível abrir as questões.', true); }
    }
    async function trainWeakest() {
        const weak = weakest();
        if (!weak.length) return showToast('Resolva pelo menos 5 questões de um conteúdo para achar os mais fracos.');
        showToast('Separando as questões…');
        try { const pools = await Promise.all(weak.map(x => poolFor([x]))); start(Pick.shuffle([...new Map(pools.flatMap(pool => Pick.pick(pool, { count: 3, answered: answered(), weights: weights() })).map(e => [e.id, e])).values()]), { title: 'Conteúdos mais fracos' }); }
        catch (error) { showToast(error.message, true); }
    }
    async function enemYears() { return Core.enemYears(await QB.entradas(Object.keys(await QB.resumo()))); }
    async function enem(year, day, language) {
        showToast('Montando a prova…');
        try { start(Core.enem(await QB.entradas(Object.keys(await QB.resumo())), year, day, language), { title: `ENEM ${year} · dia ${day}`, mode: 'exam', limit: Core.enemSeconds(year, day), area: day === 1 ? 'ENEM dia 1' : 'ENEM dia 2' }); }
        catch (error) { showToast(error.message, true); }
    }
    async function printList(entries, title) {
        const node = UI.modal('listPdfModal', 'Lista em PDF', `<p>${entries.length} questões. O gabarito sai em página separada.</p><label class="check"><input type="checkbox" data-ai checked> Gabarito comentado pela IA (mais lento)</label><p role="status" class="qg-muted"></p>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-go>Montar PDF</button>');
        let stopped = false;
        node.addEventListener('king-close', () => { stopped = true; });
        node.querySelector('[data-go]').addEventListener('click', async event => {
            const ai = node.querySelector('[data-ai]').checked, status = node.querySelector('[role=status]'), rows = []; let failures = 0;
            event.currentTarget.disabled = true;
            for (const entry of entries) {
                status.textContent = `Questão ${rows.length + failures + 1} de ${entries.length}…`;
                try { const q = await QB.conteudo(entry); if (!q) throw new Error(); rows.push([q, q.explicacao || (ai ? await QB.resolver(entry, null, true).catch(() => '') : '')]); } catch { failures++; }
                if (stopped) return;
            }
            if (!rows.length) { status.textContent = 'Nenhuma questão pôde ser baixada. Verifique a internet.'; return; }
            node.close();
            UI.print(title, `<h1>${esc(title)}</h1><p class="muted">${rows.length} questões${failures ? ` (${failures} não puderam ser baixadas)` : ''}</p>${rows.map(([q], i) => `<div class="q"><h3>${i + 1}. <span class="muted">${esc(q.rotulo || '')}</span></h3>${QB.corpo(q)}${q.introducao ? `<p>${esc(q.introducao)}</p>` : ''}${q.alternativas.map((a, k) => `<p>${LETTERS[k]}) ${a.imagem ? `<img src="${esc(a.imagem)}" alt="">` : esc(a.texto)}</p>`).join('')}</div>`).join('')}<h1 class="break">Gabarito</h1><p>${rows.map(([q], i) => `${i + 1}. ${LETTERS[q.correta]}`).join(' · ')}</p>${rows.filter(([, text]) => text).length ? rows.map(([q, text], i) => text ? `<div class="q"><h3>${i + 1}. ${LETTERS[q.correta]}</h3>${QB.textoIa(text)}</div>` : '').join('') : ''}`);
        });
    }
    /* ---------- simulados ---------- */
    const examBox = document.getElementById('simuladosNovo');
    function renderExams() {
        if (!examBox) return;
        const saved = readExam(), topics = lists().filter(list => list.ids.length >= 5);
        examBox.innerHTML = `${saved ? `<div class="qs-resume"><span class="qg-sp"><b>${esc(saved.title)}</b><small>Faltam ${Core.clock(saved.left)}</small></span><button type="button" class="qg-btn" data-ex="resume">Continuar</button></div>` : ''}<div class="qs-exams"><button type="button" class="qs-folder" data-ex="enem">${B.ph('exam')}<strong>ENEM completo</strong><small>Dia 1 ou 2, de 2009 a 2023</small></button><button type="button" class="qs-folder" data-ex="errors">${B.ph('x-circle')}<strong>Dos meus erros</strong><small>${openErrors().length} questões erradas</small></button><button type="button" class="qs-folder" data-ex="ai">${B.ph('sparkle')}<strong>Criar com IA</strong><small>Por matéria e assunto</small></button><button type="button" class="qs-folder" data-ex="record">${B.ph('note-pencil')}<strong>Registrar resultado</strong><small>Feito fora do site</small></button>${topics.map(list => `<button type="button" class="qs-folder" data-ex="list" data-id="${esc(list.id)}">${B.ph('folder')}<strong>${esc(list.nome)}</strong><small>${list.ids.length} questões</small></button>`).join('')}</div>`;
    }
    examBox?.addEventListener('click', async event => {
        const button = event.target.closest('[data-ex]'), action = button?.dataset.ex;
        if (action === 'resume') resumeExam();
        if (action === 'ai') window.KingMockExams.openSetup();
        if (action === 'record') window.KingEnemTools.abrirSimuladoEnem();
        if (action === 'errors') mistakesExam();
        if (action === 'list') { const list = lists().find(x => x.id === button.dataset.id); try { const entries = await QB.porIds(list.ids); start(entries, { title: list.nome, mode: 'exam', limit: entries.length * Core.TARGET }); } catch (error) { showToast(error.message, true); } }
        if (action === 'enem') {
            let years; try { years = await enemYears(); } catch (error) { return showToast(error.message, true); }
            const node = UI.modal('qsEnem', 'ENEM completo', `<form class="qs-form"><label>Ano<select class="qg-input" name="year">${UI.options(years.map(y => [y, y]), years[0])}</select></label><label>Dia<select class="qg-input" name="day"><option value="1">Dia 1</option><option value="2">Dia 2</option></select></label><label>Língua estrangeira<select class="qg-input" name="lang"><option value="ingles">Inglês</option><option value="espanhol">Espanhol</option></select></label></form><p class="qg-muted" data-time></p>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-ok>Começar</button>');
            const form = node.querySelector('form'), info = () => { node.querySelector('[data-time]').textContent = `Tempo: ${Core.clock(Core.enemSeconds(form.elements.year.value, form.elements.day.value)).slice(0, -3)} horas. Sair guarda a prova.`; };
            form.addEventListener('change', info); info();
            node.querySelector('[data-ok]').addEventListener('click', () => { const { year, day, lang } = form.elements; node.close(); enem(Number(year.value), Number(day.value), lang.value); });
        }
    });
    async function mistakesExam() {
        const ids = openErrors();
        if (!ids.length) return showToast('Nenhuma questão errada do banco ainda.');
        try { const entries = Pick.shuffle(await QB.porIds(ids)).slice(0, 45); start(entries, { title: 'Simulado dos meus erros', mode: 'exam', limit: entries.length * Core.TARGET, onAnswer: (entry, a) => window.KingErros?.byQuestion(entry.id, a.ok) }); } catch (error) { showToast(error.message, true); }
    }
    function refreshActive() {
        const id = document.querySelector('.content-section.active')?.id;
        if (id === 'question-timer') renderBank(); if (id === 'treinar') renderTrain(); if (id === 'listas') renderLists(); if (id === 'simulados') { renderExams(); window.renderizarSimulados?.(); }
    }
    window.addEventListener('king-master-section', event => {
        if (event.detail === 'question-timer') state.loaded ? renderBank() : loadBank();
        if (event.detail === 'treinar') loadTrain();
        if (event.detail === 'listas') renderLists();
        if (event.detail === 'simulados') renderExams();
    });
    window.KingTreino = { openTopic, start, embed, poolFor, trainWeakest, weakest, printList, mistakesExam, enem, place, refresh: () => { state.loaded = false; const id = document.querySelector('.content-section.active')?.id; if (id === 'question-timer') loadBank(); if (id === 'treinar') loadTrain(); } };
    refreshActive();
    if (document.getElementById('question-timer').classList.contains('active')) loadBank();
})();
