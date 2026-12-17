/* Caderno de Erros: registro automático e rápido, quadro de três colunas, detalhe, gatilhos e causas da semana. */
(() => {
    const Core = window.KingErrosCore, UI = window.KingUI, B = window.KingBase, root = document.getElementById('errosRoot');
    if (!Core || !UI || !root) return;
    const { esc } = UI, LETTERS = 'ABCDE', CACHE = 'king-erros-imagens', PAGE = 30;
    const COLUMNS = [['novo', 'Novos', 'Nenhum erro novo.'], ['recuperando', 'Em recuperação', 'Os erros refeitos aparecem aqui.'], ['superado', 'Superados', 'Duas certas seguidas no fim do ciclo e o erro chega aqui.']];
    const state = { filter: {}, more: {}, image: null, busy: false, signature: '', open: '', pick: null };
    const items = () => obterItensCadernoErros();
    const find = id => items().find(item => Number(item.id) === Number(id));
    const subjectOf = item => appData.cycleItems.find(subject => Core.key(subject.subject) === Core.key(item.materia)) || null;
    const topicOf = (item, subject = subjectOf(item)) => {
        const all = subject ? subject.topicos || [] : [];
        return all.find(topic => String(topic.id) === String(item.topicId || '')) || all.find(topic => Core.key(topic.nome) === Core.key(item.assunto)) || null;
    };
    const nextId = () => appData.cadernoErrosItems.reduce((max, item) => Math.max(max, Number(item.id) || 0), Date.now()) + 1;
    function redraw() { window.KingFlashcards?.syncErrors?.(); render(); renderizarRevisoes(); atualizarIndicadoresNavegacao(); }
    function patch(id, changes) {
        const list = items(), index = list.findIndex(item => Number(item.id) === Number(id));
        if (index < 0) return null;
        const before = list[index];
        list[index] = normalizarItemCadernoErro({ ...before, ...changes, atualizadoEm: Date.now() });
        try { saveAppData(); } catch { list[index] = before; showToast('Não foi possível salvar. Tente de novo.', true); return null; }
        redraw();
        return list[index];
    }

    /* ---------- registro ---------- */
    /* Cada questão errada fica uma vez só no caderno. Errar de novo volta para a etapa Refazer. */
    function fromQuestion(entry, q, choice, { subject, topic, name } = {}) {
        const known = items().find(item => item.questaoId === entry.id);
        if (known) { if (Core.won(known) || Core.step(known) > 0) answer(known.id, false); return known.id; }
        const text = i => { const alt = q.alternativas[i]; return alt ? `${LETTERS[i]}) ${alt.imagem ? '[imagem]' : alt.texto}` : ''; };
        const id = nextId(), before = items();
        const stem = [q.contexto, q.introducao].filter(Boolean).join(' ').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 1200);
        appData.cadernoErrosItems = [...before, normalizarItemCadernoErro({ id, materia: subject?.subject || Core.NO_SUBJECT, assunto: name || Core.NO_TOPIC, topicId: topic?.id, questaoId: entry.id, dif: entry.dif, origem: q.rotulo || entry.prova, tipo: 'conteudo', causaOk: false, questao: stem, minhaResposta: text(choice).slice(0, 200), respostaCorreta: text(q.correta).slice(0, 200), etapaRevisao: 0, proximaRevisao: dataCadernoErroComDias(Core.DAYS[0]), criadoEm: Date.now() })];
        try { saveAppData(); } catch { appData.cadernoErrosItems = before; showToast('Não foi possível guardar o erro.', true); return 0; }
        redraw();
        return id;
    }
    function setCause(id, cause) { if (Core.CAUSE[cause]) patch(id, { tipo: cause, causaOk: true }); }
    /* Questão refeita fora da sessão: se errou, volta ao começo do ciclo e não cria outro erro. */
    function byQuestion(questionId, right) {
        const item = items().find(entry => entry.questaoId === questionId);
        if (!item) return null;
        if (!right && (Core.won(item) || Core.step(item) > 0)) answer(item.id, false);
        return { errorId: right ? 0 : item.id };
    }
    /* Anda no ciclo. Errou: o conteúdo ganha a marca "fraco". */
    function answer(id, right) {
        const item = find(id);
        if (!item) return null;
        const topic = topicOf(item), next = Core.answer(item, right, dataLocalISO());
        if (topic && !right) topic.fraco = true;
        const saved = patch(id, next);
        if (saved && Core.won(saved)) B.celebrate();
        return saved;
    }

    const pendingUrl = id => `./__erro-pendente/${encodeURIComponent(appData.accountUid || 'local')}/${id}`;
    async function keepLocal(image, errorId) { try { await (await caches.open(CACHE)).put(pendingUrl(image.id), new Response(JSON.stringify({ ...image, errorId }))); return true; } catch { return false; } }
    async function upload(image, errorId) {
        await window.kingCloud.saveErrorImage({ ...image, errorId });
        try { await (await caches.open(CACHE)).delete(pendingUrl(image.id)); } catch { /* a fila tenta de novo */ }
    }
    /* Imagens que não subiram (sem internet) são reenviadas depois. */
    let flushing = false;
    async function flush() {
        if (flushing || !window.kingCloud?.saveErrorImage || !navigator.onLine || !appData.accountUid) return;
        flushing = true;
        try {
            const cache = await caches.open(CACHE), prefix = new URL(pendingUrl(''), location.href).href;
            for (const request of await cache.keys()) {
                if (!request.url.startsWith(prefix)) continue;
                const image = await (await cache.match(request)).json();
                cadernoErroImagemCache.set(image.id, image);
                if (!appData.cadernoErrosItems.some(item => Number(item.id) === Number(image.errorId))) { await cache.delete(request); continue; }
                await upload(image, image.errorId).catch(() => {});
            }
        } catch { /* sem Cache API */ } finally { flushing = false; }
    }
    const meta = image => ({ id: image.id, name: image.name, context: 'question', type: image.type, width: image.width, height: image.height });
    function attach(image, id) {
        cadernoErroImagemCache.set(image.id, image);
        keepLocal(image, id).then(kept => upload(image, id).catch(() => showToast(kept ? 'Salvo. A imagem sobe quando a internet voltar.' : 'Salvo, mas a imagem não subiu. Anexe de novo no erro.', !kept)));
    }
    /* A IA preenche só o que está vazio. A resposta dela fica como sugestão. */
    async function askAi(id, image) {
        try {
            await window.kingGeminiReady;
            const item = find(id);
            if (!item || !window.kingGemini?.diagnoseError) return;
            const names = appData.cycleItems.map(subject => subject.subject);
            const hint = await window.kingGemini.diagnoseError({ question: item.questao, images: image ? [image.dataUrl] : [], topic: item.assunto === Core.NO_TOPIC ? '' : item.assunto, attempt: item.minhaResposta, correct: item.respostaCorreta, subjects: names });
            const now = find(id);
            if (!now) return;
            const filled = Core.fill(now, hint, names), reply = filled.respostaCorreta;
            delete filled.respostaCorreta;
            patch(id, { ...filled, sugestao: { resposta: reply || '', regra: hint.rule || '' } });
            showToast('A IA preencheu o erro. Toque no cartão para conferir.');
        } catch { /* Tudo pode ser preenchido à mão. */ }
    }
    /* Um toque na causa salva. Nenhum outro campo é obrigatório. */
    function add(cause, { image = null, ...fields } = {}) {
        if (!Core.CAUSE[cause]) return 0;
        const id = nextId(), before = items();
        appData.cadernoErrosItems = [...before, normalizarItemCadernoErro({ materia: Core.NO_SUBJECT, assunto: Core.NO_TOPIC, ...fields, id, tipo: cause, imagens: image ? [meta(image)] : [], pendente: true, etapaRevisao: 0, proximaRevisao: dataCadernoErroComDias(Core.DAYS[0]), criadoEm: Date.now() })];
        try { saveAppData(); } catch { appData.cadernoErrosItems = before; showToast('Não foi possível salvar o erro. Tente de novo.', true); return 0; }
        if (image) attach(image, id);
        if (image || String(fields.questao || '').length >= 20) askAi(id, image);
        redraw();
        return id;
    }
    function quick() {
        const node = UI.modal('erroRapido', 'Registrar erro', `<div class="er-quick"><label class="er-drop">${B.ph('camera')}<span>Enviar imagem</span><small>ou cole com Ctrl+V</small><input type="file" accept="image/png,image/jpeg,image/webp" hidden></label><div data-preview></div>
            <textarea class="qg-input" rows="3" maxlength="1200" aria-label="Questão em texto" placeholder="Sem imagem? Cole a questão aqui."></textarea><p class="qg-muted" data-status role="status"></p>
            <div><b>Por que errou?</b><div class="qg-row er-causes">${Core.CAUSES.map(([id, label]) => `<button type="button" class="qg-pill" data-cause="${id}" disabled>${B.ph(Core.CAUSE_ICON[id])} ${label}</button>`).join('')}</div></div></div>`);
        const text = node.querySelector('textarea'), status = value => { node.querySelector('[data-status]').textContent = value; };
        const sync = () => {
            node.querySelector('[data-preview]').innerHTML = state.image ? `<img src="${esc(state.image.dataUrl)}" alt="Questão que será registrada">` : '';
            node.querySelectorAll('[data-cause]').forEach(button => { button.disabled = !(state.image || text.value.trim()); });
        };
        const load = async file => {
            if (!file || state.busy) return;
            state.busy = true; status('Preparando a imagem…');
            try { state.image = await otimizarImagemCadernoErro(file); status('Pronta. Toque na causa.'); } catch (error) { status(error.message || 'Não foi possível ler a imagem.'); }
            state.busy = false; sync();
        };
        const paste = event => { const file = [...(event.clipboardData?.files || [])].find(entry => entry.type.startsWith('image/')); if (file) { event.preventDefault(); load(file); } };
        document.addEventListener('paste', paste);
        node.addEventListener('king-close', () => { document.removeEventListener('paste', paste); state.image = null; });
        node.querySelector('[type=file]').addEventListener('change', event => load(event.target.files[0]));
        text.addEventListener('input', sync);
        node.addEventListener('click', event => {
            const cause = event.target.closest('[data-cause]')?.dataset.cause;
            if (cause && add(cause, { image: state.image, questao: text.value.trim() })) { node.close(); showToast('Erro guardado.'); }
        });
        sync();
        return load;
    }

    /* ---------- quadro ---------- */
    const icon = (item, size) => { const subject = subjectOf(item), topic = topicOf(item, subject); return subject ? topic ? window.KingMaterias.topicIcon(subject, topic, size) : B.icon(subject.subject, size) : B.picture('books', size); };
    const paint = item => { const subject = subjectOf(item); return subject ? window.KingMaterias.color(subject) : 'data-subject-color="outra" style="--c:var(--accent-color)"'; };
    const when = item => Core.won(item) ? 'Superado' : formatarDataCadernoErro(item.proximaRevisao).replace('Revisar em ', '').replace('Revisar ', '');
    const dots = item => `<span class="er-dots" aria-label="Etapa ${Core.dots(item)} de 4">${[0, 1, 2, 3].map(i => `<i class="${i < Core.dots(item) ? 'on' : ''}"></i>`).join('')}</span>`;
    const causePill = item => item.causaOk === false ? '<span class="qg-pill er-ask">Marcar causa</span>' : `<span class="qg-pill">${B.ph(Core.CAUSE_ICON[item.tipo])} ${Core.CAUSE[item.tipo]}</span>`;
    function cardHtml(item) {
        const image = item.imagens.find(entry => entry.context !== 'rule'), name = item.assunto === Core.NO_TOPIC ? item.materia : item.assunto;
        const marked = item.minhaResposta || item.respostaCorreta ? `<span class="er-answers">${item.minhaResposta ? `<span class="no">${B.ph('x-circle')}<span>${esc(item.minhaResposta)}</span></span>` : ''}${item.respostaCorreta ? `<span class="ok">${B.ph('check-circle')}<span>${esc(item.respostaCorreta)}</span></span>` : ''}</span>` : '', picking = state.pick, on = picking?.has(item.id);
        return `<div class="er-item"><button type="button" class="er-card${on ? ' on' : ''}" data-er="${picking ? 'mark' : 'open'}"${picking ? ` aria-pressed="${on}"` : ''} data-id="${item.id}" ${paint(item)}><span class="er-top">${icon(item, 34)}<span><b>${esc(name)}</b><small>${esc(item.origem || (name === item.materia ? '' : item.materia))}</small></span></span>
            ${image ? `<span class="er-thumb"><img data-thumb="${esc(image.id)}" alt=""></span>` : `<span class="er-text">${esc(item.questao || (item.questaoId ? 'Abra para ver a questão' : 'Sem enunciado'))}</span>`}${marked}
            <span class="er-foot">${causePill(item)}${dots(item)}</span><small class="er-when${!Core.won(item) && item.proximaRevisao <= dataLocalISO() ? ' due' : ''}">${when(item)}</small></button>${picking ? '' : `<button type="button" class="er-del" data-er="del" data-id="${item.id}" aria-label="Excluir este erro" title="Excluir">${B.ph('trash')}</button>`}</div>`;
    }
    function weekHtml() {
        const week = Core.causes(items());
        if (!week.total) return '';
        const share = row => Math.round(row.count / week.total * 100);
        return `<section class="er-week"><div class="qg-row"><h2 class="qg-sp">${share(week.top)}% dos erros da semana: ${week.top.label}</h2><button type="button" class="qs-link" data-er="causes">Ver desempenho</button></div><div class="er-causebar">${week.rows.map(row => `<span data-cause="${row.id}" style="flex:${row.count}" data-tip="${row.label}|${row.count} ${row.count === 1 ? 'erro' : 'erros'}, ${share(row)}% da semana">${B.ph(Core.CAUSE_ICON[row.id])}<b>${share(row)}%</b></span>`).join('')}</div></section>`;
    }
    function triggersHtml() {
        const groups = Core.triggers(items());
        return groups.length ? `<details class="er-bank"${state.open ? ' open' : ''}><summary><h2>Banco de gatilhos</h2><span class="qg-pill">${groups.length}</span></summary><div class="er-triggers">${groups.map(group => `<article class="qg-card"><b>${esc(group.label)}</b><small>${group.items.length} ${group.items.length === 1 ? 'erro' : 'erros'}</small>${group.rules.filter(rule => Core.key(rule) !== Core.key(group.label)).map(rule => `<p>${esc(rule)}</p>`).join('')}<button type="button" class="qs-link" data-er="twins" data-id="${group.items[0].id}">Treinar parecidas</button></article>`).join('')}</div></details>` : '';
    }
    function filtersHtml(all) {
        const f = state.filter, subjects = [...new Set(all.map(item => item.materia))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const topics = new Map(all.filter(item => item.topicId && (!f.materia || item.materia === f.materia)).map(item => [String(item.topicId), item.assunto]));
        const select = (name, label, options) => `<select class="qg-input" data-er-filter="${name}" aria-label="${label}">${UI.options([['', label], ...options], f[name] || '')}</select>`;
        return `<div class="er-filters">${select('materia', 'Matéria', subjects.map(name => [name, name]))}${select('causa', 'Causa', Core.CAUSES)}${select('topicId', 'Conteúdo', [...topics].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')))}${f.materia || f.causa || f.topicId ? '<button type="button" class="qs-link" data-er="clear">Limpar</button>' : ''}</div>`;
    }
    function render() {
        if (!document.getElementById('caderno-erros').classList.contains('active')) return;
        const all = items(), shown = Core.filter(all, state.filter), due = Core.due(all, dataLocalISO()).length, open = all.filter(item => !Core.won(item)).length;
        const html = `<div class="qg-row er-head"><div class="qg-sp"><h1>Caderno de Erros</h1><p class="qg-muted">${open} em aberto, ${all.length - open} superados</p></div>${due ? `<button type="button" class="qg-btn light" data-er="review">${B.ph('arrows-clockwise')} Refazer ${due}</button>` : ''}${all.length ? `<button type="button" class="qg-btn light" data-er="pickStart">${B.ph('trash')} Apagar</button>` : ''}<button type="button" class="qg-btn light" data-er="exam"${open ? '' : ' disabled'}>${B.ph('exam')} Simulado dos meus erros</button><button type="button" class="qg-btn" data-er="quick">${B.ph('plus')} Registrar erro</button></div>
            ${weekHtml()}${all.length ? filtersHtml(all) : ''}${state.pick ? `<div class="qg-row er-pick" role="status"><b class="qg-sp">${state.pick.size} ${state.pick.size === 1 ? 'selecionado' : 'selecionados'}</b><button type="button" class="qg-btn light" data-er="pickAll">Selecionar todos</button><button type="button" class="qg-btn" data-er="pickDel"${state.pick.size ? '' : ' disabled'}>${B.ph('trash')} Excluir</button><button type="button" class="qs-link" data-er="pickEnd">Cancelar</button></div>` : ''}<div class="er-board">${COLUMNS.map(([id, label, empty]) => {
                const list = shown.filter(item => Core.column(item) === id).sort((a, b) => id === 'superado' ? (b.dominadoEm || 0) - (a.dominadoEm || 0) : id === 'novo' ? b.criadoEm - a.criadoEm : String(a.proximaRevisao).localeCompare(String(b.proximaRevisao))), max = state.more[id] || PAGE;
                return `<section class="er-col ${id}"><header><h2>${label}</h2><span>${list.length}</span></header>${list.slice(0, max).map(cardHtml).join('') || `<p class="qg-muted">${empty}</p>`}${list.length > max ? `<button type="button" class="qs-link" data-er="more" data-col="${id}">Mostrar mais</button>` : ''}</section>`;
            }).join('')}</div>${triggersHtml()}`;
        if (html === state.signature) return;
        state.signature = html;
        const before = new Map([...root.querySelectorAll('.er-card')].map(node => [node.dataset.id, [node.getBoundingClientRect(), node.closest('.er-col').className]])), focus = document.activeElement?.dataset?.erFilter;
        root.innerHTML = html; B.hydrate(root);
        if (focus) root.querySelector(`[data-er-filter="${focus}"]`)?.focus();
        root.querySelectorAll('[data-thumb]').forEach(img => obterImagemCadernoErro(img.dataset.thumb).then(image => { if (image?.dataUrl) img.src = image.dataUrl; }).catch(() => img.parentNode.replaceChildren('Imagem indisponível')));
        slide(before);
    }
    /* O cartão desliza da coluna antiga para a nova. */
    function slide(before) {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || ['reduced', 'off'].includes(document.documentElement.dataset.a11yMotion)) return;
        root.querySelectorAll('.er-card').forEach(node => {
            const old = before.get(node.dataset.id);
            if (!old || old[1] === node.closest('.er-col').className) return;
            const now = node.getBoundingClientRect();
            node.animate([{ transform: `translate(${old[0].left - now.left}px, ${old[0].top - now.top}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.3,1)' });
        });
    }

    /* ---------- detalhe ---------- */
    function open(id) {
        const item = find(id);
        if (!item) return;
        const subject = subjectOf(item), topic = topicOf(item, subject), hint = item.sugestao || {}, topics = subject?.topicos || [];
        const node = UI.modal('erroDetalhe', item.assunto === Core.NO_TOPIC ? 'Erro' : item.assunto, `<form class="er-form"><div class="er-steps">${['Registrado', ...Core.STEPS, 'Superado'].map((name, i) => `<span class="${i <= Core.step(item) + (Core.won(item) ? 1 : 0) ? 'on' : ''}">${name}</span>`).join('')}</div>
            <section class="er-question" data-question></section>
            <div class="er-images">${htmlMiniaturasCadernoErro(item.imagens, 'card')}<label class="qg-pill">${B.ph('camera')} Anexar imagem<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label></div>
            <label>Anotação da questão<textarea class="qg-input" name="questao" rows="3" maxlength="1200">${esc(item.questao)}</textarea></label>
            <div class="er-grid"><label>Matéria<select class="qg-input" name="materia">${UI.options([...new Set([Core.NO_SUBJECT, ...appData.cycleItems.map(entry => entry.subject), item.materia])].map(name => [name, name]), item.materia)}</select></label>
            <label>Conteúdo<select class="qg-input" name="topicId">${UI.options([['', topic ? 'Sem conteúdo' : item.assunto], ...topics.map(entry => [entry.id, entry.nome])], topic?.id)}</select></label>
            <label>Causa<select class="qg-input" name="tipo">${UI.options(Core.CAUSES, item.tipo)}</select></label><label>Gatilho<input class="qg-input" name="gatilho" maxlength="120" value="${esc(item.gatilho)}" placeholder="Ex.: estacas em contorno fechado"></label>
            <label>Próxima revisão<input class="qg-input" type="date" name="proximaRevisao" value="${esc(item.proximaRevisao || '')}"${Core.won(item) ? ' disabled' : ''}></label>
            <label>Minha resposta<input class="qg-input" name="minhaResposta" maxlength="700" value="${esc(item.minhaResposta)}"></label><label>Resposta certa<input class="qg-input" name="respostaCorreta" maxlength="900" value="${esc(item.respostaCorreta)}" placeholder="${esc(hint.resposta ? `IA sugere: ${hint.resposta}` : '')}"></label></div>
            <label>Regra de uma frase<input class="qg-input" name="regra" maxlength="240" value="${esc(item.regra)}" placeholder="${esc(hint.regra ? `IA sugere: ${hint.regra}` : 'Ex.: contorno fechado: estacas = intervalos')}"></label>
            <div class="qg-row"><button type="button" class="qg-btn light" data-do="redo">${B.ph('play')} Refazer agora</button><button type="button" class="qg-btn light" data-do="card">${B.ph('cards')} Flashcard</button><button type="button" class="qg-btn light" data-do="won">${Core.won(item) ? 'Reabrir' : 'Já superei'}</button><button type="button" class="qg-btn light" data-do="del">${B.ph('trash')} Excluir</button></div></form>`, `${hint.regra || hint.resposta ? '<button type="button" class="qg-btn light" data-do="hint">Usar sugestão da IA</button>' : ''}<button type="button" class="qg-btn" data-do="save">Salvar</button>`, true);
        const form = node.querySelector('form'), fields = form.elements;
        carregarImagensCadernoErro(node);
        showQuestion(node.querySelector('[data-question]'), item);
        fields.materia.addEventListener('change', () => { const next = appData.cycleItems.find(entry => entry.subject === fields.materia.value); fields.topicId.innerHTML = UI.options([['', 'Sem conteúdo'], ...(next?.topicos || []).map(entry => [entry.id, entry.nome])], ''); });
        const read = () => {
            const chosen = appData.cycleItems.find(entry => entry.subject === fields.materia.value)?.topicos?.find(entry => String(entry.id) === fields.topicId.value), same = fields.materia.value === item.materia && !fields.topicId.value && !topic;
            const values = Object.fromEntries(['questao', 'materia', 'tipo', 'gatilho', 'minhaResposta', 'respostaCorreta', 'regra'].map(name => [name, fields[name].value.trim()]));
            const date = fields.proximaRevisao.value, when = !Core.won(item) && /^\d{4}-\d{2}-\d{2}$/.test(date) ? { proximaRevisao: date } : {};
            return { ...values, ...when, causaOk: item.causaOk === false && values.tipo === item.tipo ? false : true, topicId: chosen?.id || '', assunto: chosen?.nome || (same ? item.assunto : Core.NO_TOPIC), pendente: !values.regra || !values.respostaCorreta };
        };
        form.addEventListener('submit', event => { event.preventDefault(); if (patch(id, read())) node.close(); });
        form.querySelector('[type=file]').addEventListener('change', async event => {
            try {
                const image = await otimizarImagemCadernoErro(event.target.files[0]);
                if (item.imagens.length >= 8) return showToast('O limite é de 8 imagens.', true);
                if (patch(id, { ...read(), imagens: [...find(id).imagens, meta(image)] })) { attach(image, id); node.close(); open(id); }
            } catch (error) { showToast(error.message, true); }
        });
        node.addEventListener('click', event => {
            const action = event.target.closest('[data-do]')?.dataset.do;
            if (!action) return;
            if (action === 'save') return form.requestSubmit();
            if (action === 'hint') { if (!fields.respostaCorreta.value && hint.resposta) fields.respostaCorreta.value = hint.resposta; if (!fields.regra.value && hint.regra) fields.regra.value = hint.regra; return; }
            if (action === 'del') { node.close(); return remove([id]); }
            if (!patch(id, read())) return;
            node.close();
            if (action === 'redo') window.KingRevisoes?.startError(id);
            if (action === 'card') window.KingFlashcards?.fromError(id);
            if (action === 'won') toggleWon(id);
        });
    }
    /* A questão inteira, com a alternativa marcada e a certa. Vem do banco ou da foto guardada. */
    async function showQuestion(box, item) {
        if (!box) return;
        const head = text => `<h3>Questão que você errou</h3>${item.origem ? `<small>${esc(item.origem)}</small>` : ''}${text}`, mine = LETTERS.indexOf(String(item.minhaResposta || '').charAt(0)), photos = item.imagens.some(image => image.context !== 'rule');
        const plain = note => {
            box.innerHTML = head(`${item.questao ? `<div class="qs-stem"><p>${esc(item.questao)}</p></div>` : photos ? '<p class="qg-muted">A questão está na foto abaixo.</p>' : `<p class="qg-muted">${note || 'Este erro foi guardado sem a questão. Cole o enunciado ou anexe uma foto.'}</p>`}${item.minhaResposta ? `<p class="er-line no">${B.ph('x-circle')}<span>Você respondeu: ${esc(item.minhaResposta)}</span></p>` : ''}${item.respostaCorreta ? `<p class="er-line ok">${B.ph('check-circle')}<span>Resposta certa: ${esc(item.respostaCorreta)}</span></p>` : ''}`);
        };
        if (!item.questaoId) return plain();
        box.innerHTML = head('<div class="qs-load"><i></i><i></i><i></i></div>');
        try {
            const QB = window.KingQuestoesBanco, entry = (await QB.porIds([item.questaoId], { reportadas: true }))[0], q = entry && await QB.conteudo(entry);
            if (!q) return plain('Esta questão não está mais no banco.');
            if (!box.isConnected) return;
            box.innerHTML = head(`<div class="qs-stem">${QB.corpo(q)}${q.introducao ? `<p>${esc(q.introducao)}</p>` : ''}</div><div class="qs-alts">${q.alternativas.map((alt, k) => `<div class="qs-alt${k === q.correta ? ' ok' : k === mine ? ' no' : ''}"><button type="button" disabled><b>${alt.letra || LETTERS[k]}</b><span>${alt.imagem ? `<img src="${esc(alt.imagem)}" alt="Alternativa ${LETTERS[k]}">` : esc(alt.texto)}${k === q.correta ? '<em>Certa</em>' : k === mine ? '<em>Você marcou</em>' : ''}</span></button></div>`).join('')}</div>${mine < 0 ? '<p class="qg-muted">Você deixou esta em branco.</p>' : ''}`);
        } catch { if (box.isConnected) plain('Não foi possível abrir a questão. Verifique a internet.'); }
    }
    function toggleWon(id) {
        const item = find(id), before = { ...item }, now = Date.now();
        patch(id, Core.won(item) ? { status: 'aprendendo', etapaRevisao: 0, dominadoEm: null, proximaRevisao: dataCadernoErroComDias(Core.DAYS[0]) } : { status: 'dominado', etapaRevisao: 3, dominadoEm: now, proximaRevisao: '', historicoRevisoes: [...item.historicoRevisoes, { em: now, resultado: 'dominado-manual', etapa: item.etapaRevisao }] });
        mostrarDesfazer(Core.won(before) ? 'Erro reaberto.' : 'Erro superado.', () => patch(id, before));
    }
    function remove(ids) {
        const set = new Set(ids.map(Number)), all = items(), gone = all.filter(entry => set.has(Number(entry.id)));
        if (!gone.length) return;
        appData.cadernoErrosItems = all.filter(entry => !set.has(Number(entry.id)));
        try { saveAppData(); } catch { appData.cadernoErrosItems = all; showToast('Não foi possível excluir. Tente de novo.', true); return; }
        redraw();
        let back = false;
        mostrarDesfazer(gone.length === 1 ? 'Erro excluído.' : `${gone.length} erros excluídos.`, () => { back = true; appData.cadernoErrosItems = [...items().filter(entry => !set.has(Number(entry.id))), ...gone]; saveAppData(); redraw(); });
        setTimeout(() => { if (!back) gone.flatMap(entry => entry.imagens).forEach(image => { cadernoErroImagemCache.delete(image.id); window.kingCloud?.deleteErrorImage?.(image.id).catch(() => {}); }); }, 20000);
    }
    /* Questões parecidas com um erro: mesmo conteúdo, dificuldade próxima. */
    async function similar(item, count = 1) {
        const subject = subjectOf(item), topic = topicOf(item, subject);
        if (!subject || !topic) return [];
        let pool = await window.KingTreino.poolFor([{ subject, topic, item: null }]);
        const out = [];
        while (out.length < count) { const entry = Core.similar(pool, item, window.KingQuestoesBanco.banco().respondidas); if (!entry) break; out.push(entry); pool = pool.filter(other => other !== entry); }
        return out;
    }
    async function twins(id) {
        const item = find(id);
        if (!topicOf(item)) { showToast('Escolha a matéria e o conteúdo deste erro.'); return open(id); }
        try {
            const list = await similar(item, 5);
            if (list.length) return window.KingTreino.start(list, { title: `Parecidas: ${item.assunto}` });
            const subject = subjectOf(item);
            window.KingPractice?.open({ subjectId: subject.id, topic: item.assunto, count: 5, autoReview: false, focus: [item.gatilho, item.regra].filter(Boolean) });
        } catch (error) { showToast(error.message || 'Não foi possível buscar agora.', true); }
    }

    root.addEventListener('click', event => {
        const button = event.target.closest('[data-er]');
        if (!button) return;
        const actions = {
            open: () => open(button.dataset.id), del: () => remove([button.dataset.id]),
            pickStart: () => { state.pick = new Set(); render(); }, pickEnd: () => { state.pick = null; render(); }, pickAll: () => { state.pick = new Set(Core.filter(items(), state.filter).map(item => item.id)); render(); },
            mark: () => { const id = Number(button.dataset.id); state.pick.has(id) ? state.pick.delete(id) : state.pick.add(id); render(); }, pickDel: () => { const ids = [...state.pick]; state.pick = null; remove(ids); render(); },
            quick, exam: () => window.KingTreino.mistakesExam(), review: () => window.KingRevisoes?.start({ kinds: ['error'] }), twins: () => twins(button.dataset.id),
            clear: () => { state.filter = {}; render(); }, more: () => { state.more[button.dataset.col] = (state.more[button.dataset.col] || PAGE) + PAGE; render(); }, causes: () => showSection('historico')
        };
        actions[button.dataset.er]?.();
    });
    root.addEventListener('toggle', event => { if (event.target.matches('.er-bank')) state.open = event.target.open; }, true);
    root.addEventListener('change', event => {
        const name = event.target.dataset.erFilter;
        if (!name) return;
        state.filter = { ...state.filter, [name]: event.target.value, ...(name === 'materia' ? { topicId: '' } : {}) };
        render();
    });
    document.addEventListener('paste', event => {
        if (!document.getElementById('caderno-erros').classList.contains('active') || document.querySelector('.modal-overlay.active, dialog[open], .qs-screen')) return;
        const file = [...(event.clipboardData?.files || [])].find(entry => entry.type.startsWith('image/'));
        if (file) { event.preventDefault(); quick()(file); }
    });
    /* Imagem vinda do menu Compartilhar do tablet (guardada pelo service worker). */
    async function takeShared() {
        if (!new URLSearchParams(location.search).has('erro-compartilhado') || document.documentElement.classList.contains('auth-pending')) return false;
        history.replaceState(null, '', location.pathname);
        try {
            const cache = await caches.open(CACHE), response = await cache.match('./__erro-compartilhado');
            if (!response) return true;
            const blob = await response.blob(); await cache.delete('./__erro-compartilhado');
            showSection('caderno-erros');
            await quick()(new File([blob], 'questao', { type: blob.type }));
        } catch { showToast('Não foi possível abrir a imagem compartilhada. Use "Enviar imagem".', true); }
        return true;
    }
    if (new URLSearchParams(location.search).has('erro-compartilhado')) {
        const observer = new MutationObserver(async () => { if (await takeShared()) observer.disconnect(); });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        takeShared().then(done => { if (done) observer.disconnect(); });
    }
    window.addEventListener('online', flush);
    window.addEventListener('king-master-section', event => { if (event.detail === 'caderno-erros') { flush(); render(); } });
    window.addEventListener('king-master-data-changed', () => { if (!document.querySelector('.modal-overlay.active')) render(); });
    setTimeout(flush, 15000);
    window.KingErros = { fromQuestion, setCause, byQuestion, answer, add, patch, find, similar, subjectOf, topicOf, icon, paint, open, render, quick, filter: f => { state.filter = { ...f }; render(); } };
    render();
})();
