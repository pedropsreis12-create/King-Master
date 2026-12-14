/* Matérias: Tela 1 (lista com resumo, áreas e busca) e Tela 2 (matéria aberta, com os conteúdos numerados).
   Endereço #materias, #materias/<matéria>, #materias/<matéria>/<conteúdo> (conteúdo aberto) e .../detalhes (página do conteúdo).
   O botão voltar do navegador/Android volta para a lista. As regras ficam em materias-core.js. */
(() => {
    const Core = window.KingChecklistCore, Memory = window.KingMemoriaCore, MC = window.KingMateriasCore, UI = window.KingUI, B = window.KingBase, box = document.getElementById('materiasRoot');
    if (!Core || !UI || !B || !MC || !box) return;
    Core.useSessions(() => ({ history: appData.historyItems, minutes: appData.preferences?.autoMarkMin }));
    const { esc, hm } = UI;
    const state = { subject: '', topic: '', detail: false, area: '', search: '', item: '' };
    const makeId = prefix => window.KingTopicCore.makeId(prefix);
    const find = (subjectId, topicId) => { const subject = appData.cycleItems.find(item => String(item.id) === String(subjectId)); return { subject, topic: subject?.topicos?.find(item => String(item.id) === String(topicId)) }; };
    const statusOf = topic => Core.status(topic);
    const readyOf = subject => (subject.topicos || []).filter(topic => topic.pronto?.em).length;
    const readyTag = topic => topic.pronto?.em ? `<span class="mt-tag ready" title="75% ou mais em questões novas, em 2 revisões seguidas">${B.ph('check-circle')} Pronto</span>` : '';
    const pill = status => `<span class="qg-pill ${status}">${Core.STATUS[status]}</span>`;
    const color = subject => `data-subject-color="${B.key(subject.subject) || 'outra'}" style="--c:${corSegura(subject.color)};${B.key(subject.subject) ? `--f:url(#qg-${B.key(subject.subject)})` : ''}"`;
    const topicIcon = (subject, topic, size) => Core.icon(topic) ? B.picture(Core.icon(topic), size) : B.icon(subject.subject, size);
    const memory = topic => Memory.strength(topic, { reviews: appData.revisoesItems, history: appData.historyItems, cards: window.KingFlashcardsCore?.contacts(appData) });
    const average = list => { const v = list.filter(n => n !== null && n !== undefined); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    const errorsOf = topic => (appData.cadernoErrosItems || []).filter(item => String(item.topicId || '') === String(topic.id));
    const time = seconds => seconds >= 60 ? hm(seconds).replace('min', ' min') : '';
    const totals = stat => `<div class="mt-totals">${[['Tempo total', stat.seconds], ['Teoria', stat.types.teoria], ['Questões', stat.types.questoes], ['Revisão', stat.types.revisao]].map(([label, value]) => `<div><span>${label}</span><b class="qg-n">${time(value) || '0 min'}</b></div>`).join('')}</div>`;
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const segment = () => window.KingEstudo?.segment?.() || {};

    /* Escolhas lembradas neste aparelho: Extras ENEM, barra lateral e conteúdos abertos. */
    const EXTRAS = 'qg_materias_extras', SIDE = 'qg_materias_barra', OPEN = 'qg_materias_abertos';
    const stored = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
    const keep = (key, value) => { try { localStorage.setItem(key, value); } catch { /* vale só nesta visita */ } };
    let showExtras = stored(EXTRAS, '1') !== '0';
    let openRows; try { openRows = new Set(JSON.parse(stored(OPEN, '[]'))); } catch { openRows = new Set(); }
    const saveOpen = () => keep(OPEN, JSON.stringify([...openRows].slice(-400)));
    const opts = () => ({ extras: showExtras });
    const hasExtras = () => appData.cycleItems.some(s => (s.topicos || []).some(MC.isExtra));
    const sideOff = () => document.documentElement.classList.contains('mt-side-off');
    document.documentElement.classList.toggle('mt-side-off', stored(SIDE, '') === 'off');

    /* ---------- Tela 1: lista ---------- */
    function summaryHtml(all) {
        const count = all.reduce((t, s) => { const c = MC.count(s, opts()); return { done: t.done + c.done, total: t.total + c.total }; }, { done: 0, total: 0 });
        const stat = Core.sum((appData.historyItems || []).filter(h => all.some(s => Core.ofSubject(h, s))));
        const late = window.KingRevisoes?.view?.().today.length || 0, mem = average(all.flatMap(s => MC.topicsOf(s, opts()).map(memory)));
        // Conteúdo em andamento: o em estudo mais recente de todas as matérias.
        let now = null;
        for (const entry of [...(appData.historyItems || [])].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))) {
            const { subject, topic } = find(entry.subjectId, entry.topicId);
            if (topic && statusOf(topic) === 'estudo' && (showExtras || !MC.isExtra(topic))) { now = { subject, topic }; break; }
        }
        if (!now) for (const s of all) { const t = MC.inProgress(s, opts())[0]; if (t) { now = { subject: s, topic: t }; break; } }
        const busy = all.reduce((n, s) => n + MC.inProgress(s, opts()).length, 0), pct = MC.pct(count);
        return `<section class="mt-sum" aria-label="Resumo">
            <div class="mt-sumcard">${B.ring(pct, 66, `<b>${pct}%</b>`)}<span><small>Conteúdos concluídos</small><b class="qg-n">${count.done} de ${count.total}</b></span></div>
            <div class="mt-sumcard mt-time"><span><small>Tempo estudado</small><b class="qg-n">${time(stat.seconds) || '0 min'}</b></span><ul>${Object.entries(Core.TYPES).map(([id, label]) => `<li><span>${label}</span><b>${time(stat.types[id]) || '0 min'}</b></li>`).join('')}</ul></div>
            ${now ? `<button type="button" class="mt-sumcard mt-now" data-mt="hit" data-hash="${esc(MC.hashOf(now.subject, now.topic))}" ${color(now.subject)}>${topicIcon(now.subject, now.topic, 44)}<span><small>Em andamento${busy > 1 ? ` (${busy})` : ''}</small><b>${esc(now.topic.nome)}</b><em>${esc(now.subject.subject)}</em></span></button>`
                : '<div class="mt-sumcard mt-now"><span><small>Em andamento</small><b>Nenhum conteúdo</b><em>Comece pelo cartão de uma matéria</em></span></div>'}
            <button type="button" class="mt-sumcard mt-mem" data-mt="reviews"><span><small>Revisões vencidas</small><b class="qg-n">${late}</b></span><span><small>Memória média</small><b class="qg-n">${mem === null ? '–' : `${mem}%`}</b></span></button></section>`;
    }
    function cardHtml(subject) {
        const c = MC.count(subject, opts()), stat = Core.subjectStats(appData.historyItems, subject), busy = MC.inProgress(subject, opts()).length, next = MC.next(subject, opts());
        const started = stat.seconds >= 60 || busy || c.done;
        return `<button type="button" class="mt-card" data-mt="subject" data-subject="${esc(subject.id)}" ${color(subject)}>
            <span class="mt-top">${B.icon(subject.subject, 72)}${B.ring(MC.pct(c), 58, `<b>${c.done}</b>`)}</span>
            <strong>${esc(subject.subject)}</strong>
            <span class="mt-count">${c.done}/${c.total} conteúdos${c.extra ? `<span class="mt-extra">+${c.extra} extra</span>` : ''}${readyOf(subject) ? `<span class="mt-tag ready">${B.ph('check-circle')} ${readyOf(subject)} ${readyOf(subject) === 1 ? 'pronto' : 'prontos'}</span>` : ''}</span>
            <span class="mt-status">${started ? `${B.ph('clock')} ${time(stat.seconds) || '0 min'}${busy ? ` · ${busy} em andamento` : ''}` : 'Ainda não começou'}</span>
            <span class="mt-next">${next ? `Próximo: <b>${esc(next.nome)}</b>` : '<b>Tudo concluído!</b>'}</span></button>`;
    }
    const areaCount = area => appData.cycleItems.filter(s => !area || MC.areaOf(s) === area).length;
    const gridHtml = () => { const list = appData.cycleItems.filter(s => !state.area || MC.areaOf(s) === state.area); return list.length ? `<div class="mt-grid">${list.map(cardHtml).join('')}</div>` : '<p class="qg-muted">Nenhuma matéria nesta área.</p>'; };
    function resultsHtml() {
        const found = MC.search(appData.cycleItems, state.search, opts());
        return found.length ? `<div class="mt-found">${found.map(({ subject, topic, item, hash, itemId }) => `<button type="button" data-mt="hit" data-hash="${esc(hash)}" data-item="${esc(itemId)}" ${color(subject)}>${topicIcon(subject, topic, 38)}<span><b>${esc(item ? item.nome : topic.nome)}</b><small>${esc(item ? `${subject.subject} › ${topic.nome}` : subject.subject)}</small></span>${pill(statusOf(topic))}</button>`).join('')}</div>` : '<p class="qg-muted">Nada encontrado. Tente outra palavra.</p>';
    }
    function homeHtml() {
        const all = appData.cycleItems, conferir = all.reduce((n, s) => n + (s.paraConferir?.length || 0), 0), off = sideOff();
        return `<div class="mt-v2 mt-home">
            <header class="mt-bar"><button type="button" class="mt-side" data-mt="side" aria-pressed="${off}" aria-label="${off ? 'Abrir a barra lateral' : 'Recolher a barra lateral'}" title="${off ? 'Abrir a barra lateral' : 'Recolher a barra lateral'}">${B.ph('sidebar-simple')}</button><h1 tabindex="-1">Matérias</h1>
                <label class="mt-search">${B.ph('magnifying-glass')}<input type="search" data-mt-search placeholder="Buscar conteúdo ou assunto" aria-label="Buscar conteúdo ou assunto em todas as matérias" value="${esc(state.search)}"></label>
                ${hasExtras() ? `<button type="button" class="qg-btn light mt-xbtn" data-mt="extras" aria-pressed="${showExtras}">${B.ph(showExtras ? 'eye' : 'eye-slash')} Extras ENEM: ${showExtras ? 'visíveis' : 'ocultos'}</button>` : ''}</header>
            <div class="mt-tools">${conferir ? `<button type="button" class="qg-btn light mt-conf" data-mt="conferir">${B.ph('check-circle')} Para conferir <b>${conferir}</b></button>` : ''}<button type="button" class="qg-btn light" data-mt="manual">${B.ph('plus')} Estudei sem cronômetro</button></div>
            ${summaryHtml(all)}
            <div class="mt-areas" role="group" aria-label="Área">${MC.AREAS.map(([id, label]) => `<button type="button" class="${state.area === id ? 'on' : ''}" data-mt="area" data-area="${id}" aria-pressed="${state.area === id}">${label} <small>${areaCount(id)}</small></button>`).join('')}</div>
            <div data-mt-results>${state.search.trim() ? resultsHtml() : gridHtml()}</div></div>`;
    }

    /* ---------- Tela 2: matéria aberta ---------- */
    function chip(topic, item, focus) {
        const stat = Core.itemStats(appData.historyItems, topic, item.id), on = String(item.id) === String(focus);
        const info = [item.auto ? `${time(item.tempo)} em ${plural(item.sessoes, 'sessão', 'sessões')}` : time(stat.seconds), stat.pct === null ? '' : `${stat.pct}%`].filter(Boolean).join(' · ');
        return `<button type="button" class="mt-chip${on ? ' now' : ''}" data-mt="item" data-topic="${esc(topic.id)}" data-item="${esc(item.id)}" aria-pressed="${Boolean(item.feito)}"${on ? ' aria-current="true"' : ''}><i>${B.ICONS.check}</i><span>${esc(item.nome)}${info ? `<small>${item.auto ? `${B.ph('clock')}<span class="sr-only">Marcado pelo tempo: </span>` : ''}${esc(info)}</small>` : ''}</span></button>`;
    }
    function rowHtml(subject, topic, n, current) {
        const items = Core.items(topic), d = MC.itemsDone(topic), stat = Core.stats(appData.historyItems, subject, topic), force = memory(topic), status = statusOf(topic);
        const done = Core.done(topic), busy = status === 'estudo', open = openRows.has(String(topic.id)), extra = MC.isExtra(topic), now = current && String(current.id) === String(topic.id);
        const focus = MC.focusItem(topic, { segment: segment(), history: appData.historyItems });
        const hl = String(state.topic) === String(topic.id) && state.item ? state.item : focus;
        return `<li class="mt-row${open ? ' open' : ''}${done ? ' done' : ''}${busy ? ' busy' : ''}${now ? ' now' : ''}" data-row="${esc(topic.id)}">
            <button type="button" class="mt-rowhead" data-mt="fold" data-topic="${esc(topic.id)}" aria-expanded="${open}">
                <span class="mt-num" aria-hidden="true">${done ? B.ph('check') : n}</span>
                <span class="mt-rowmain"><span class="mt-rowname"><b>${esc(topic.nome)}</b>${extra ? '<span class="mt-tag x">Extra ENEM</span>' : ''}${readyTag(topic)}${now ? '<span class="mt-tag">Em andamento</span>' : ''}${done ? `<span class="sr-only">, ${Core.STATUS[status]}</span>` : ''}</span>
                <span class="qg-bar"><i style="width:${d.total ? d.done / d.total * 100 : 0}%"></i></span>
                <small>${d.done}/${d.total} assuntos${stat.seconds >= 60 ? ` · ${time(stat.seconds)}` : ''}${force === null ? '' : ` · memória ${force}%`}</small></span>
                <span class="mt-caret">${B.ph('caret-down')}</span></button>
            <div class="mt-rowbody"${open ? '' : ' hidden'}>
                <div class="mt-chips">${items.map(item => chip(topic, item, hl)).join('') || '<p class="qg-muted">Sem assuntos ainda.</p>'}</div>
                <div class="mt-acts"><button type="button" class="qg-btn subject" data-mt="study" data-topic="${esc(topic.id)}" data-item="${esc(focus)}">${B.ph('play')} Estudar agora</button>${window.KingCadernos ? `<button type="button" class="qg-btn light" data-mt="caderno" data-topic="${esc(topic.id)}" data-item="${esc(focus)}">${B.ph('note-pencil')} Abrir caderno</button>` : ''}<button type="button" class="qg-btn light" data-mt="train" data-topic="${esc(topic.id)}">${B.ph('lightning')} Treinar questões</button>${d.total && d.done < d.total ? `<button type="button" class="qg-btn light" data-mt="allDone" data-topic="${esc(topic.id)}">${B.ph('check')} Já fiz</button>` : ''}<button type="button" class="qs-link" data-mt="detail" data-topic="${esc(topic.id)}">Mais detalhes</button></div></div></li>`;
    }
    function subjectHtml(subject) {
        const c = MC.count(subject, opts()), list = MC.topicsOf(subject, opts()), stat = Core.subjectStats(appData.historyItems, subject), next = MC.next(subject, opts()), current = MC.current(subject, appData.historyItems, opts());
        const assuntos = list.reduce((n, t) => n + Core.items(t).length, 0), mem = average(list.map(memory)), area = MC.AREA_NAMES[MC.areaOf(subject)] || '';
        return `<div class="mt-v2 mt-subject" ${color(subject)}>
            <nav class="mt-crumb" aria-label="Caminho"><button type="button" class="qg-btn light mt-back" data-mt="back">${B.ph('arrow-left')} Matérias</button><span aria-current="page">/ ${esc(subject.subject)}</span></nav>
            <section class="mt-hero">${B.icon(subject.subject, 96)}<div class="mt-heroinfo"><h1 tabindex="-1">${esc(subject.subject)}</h1>${area ? `<p class="mt-area">${esc(area)}</p>` : ''}<p>${c.done} de ${c.total} conteúdos${c.extra ? ` (+${c.extra} extra)` : ''} · ${assuntos} assuntos</p>
                <div class="mt-herochips"><span>${B.ph('clock')} ${time(stat.seconds) || '0 min'}</span><span>${B.ph('brain')} Memória ${mem === null ? '–' : `${mem}%`}</span><span>${B.ph('check-circle')} ${plural(stat.questions, 'questão', 'questões')}${stat.pct === null ? '' : ` · ${stat.pct}% de acerto`}</span></div></div>
                ${B.ring(MC.pct(c), 124, `<b>${MC.pct(c)}%</b><small>${c.done}/${c.total}</small>`)}</section>
            ${next ? `<button type="button" class="qg-btn subject mt-go" data-mt="continue" data-topic="${esc(next.id)}">${B.ph('play')} Continuar: ${esc(next.nome)}</button>` : '<p class="mt-alldone">Todos os conteúdos concluídos!</p>'}
            <section class="mt-contents"><h2>Conteúdos</h2><ol class="mt-rows">${list.map((t, i) => rowHtml(subject, t, i + 1, current)).join('')}</ol></section>
            <form class="qg-row mt-add" data-mt-form="topic"><input name="nome" maxlength="100" placeholder="Acrescentar um conteúdo" aria-label="Acrescentar um conteúdo"><button class="qg-btn light">${B.ph('plus')} Adicionar</button></form></div>`;
    }
    /* Página completa do conteúdo (resumo, memória, erros, anotações guardadas). */
    function topicPage(subject, topic) {
        const stat = Core.stats(appData.historyItems, subject, topic), items = Core.items(topic), force = memory(topic), errors = errorsOf(topic), due = Memory.due(topic, appData.revisoesItems.map(item => window.KingRevisoes ? { ...item, dataAlvo: window.KingRevisoes.dueOf(item) } : item));
        const won = errors.filter(item => item.status === 'dominado').length, status = statusOf(topic), weak = topic.fraco, focus = MC.focusItem(topic, { segment: segment(), history: appData.historyItems });
        const old = [...(topic.contexto ? [['Resumo', topic.contexto]] : []), ...(topic.notas && !topic.cadernoMigrado ? [['Anotação', topic.notas]] : []), ...(topic.caderno?.paginas || []).map(page => [page.titulo || 'Página', page.texto || '']), ...(topic.anteriores || []).flatMap(entry => [['contexto', 'Resumo'], ['notas', 'Anotação']].filter(([field]) => entry[field]).map(([field, label]) => [`${label} de ${entry.nome}`, entry[field]]))].filter(([, text]) => String(text).trim());
        return `<div ${color(subject)} class="mt-v2 mt-topic"><nav class="mt-crumb" aria-label="Caminho"><button type="button" class="qg-btn light mt-back" data-mt="back">${B.ph('arrow-left')} ${esc(subject.subject)}</button><span aria-current="page">/ ${esc(topic.nome)}</span></nav>
            <section class="mt-cover small">${topicIcon(subject, topic, 84)}<h1 tabindex="-1">${esc(topic.nome)}</h1><div class="qg-row mt-center">${pill(status)}${readyTag(topic)}${MC.isExtra(topic) ? '<span class="qg-pill">Extra ENEM</span>' : ''}${weak ? '<span class="qg-pill mt-weak">Fraco</span>' : ''}${topic.verificacao ? `<span class="qg-pill">Verificação ${topic.verificacao.pct}%</span>` : ''}</div>
            <div class="qg-row mt-center mt-actions"><button type="button" class="qg-btn subject" data-mt="study" data-topic="${esc(topic.id)}" data-item="${esc(focus)}">${B.ph('play')} Estudar agora</button><button type="button" class="qg-btn light" data-mt="train" data-topic="${esc(topic.id)}">${B.ph('lightning')} Treinar este conteúdo</button><button type="button" class="qg-btn light" data-mt="check" data-topic="${esc(topic.id)}">${B.ph('target')} Verificação 70%</button>${window.KingRevisoes ? `<button type="button" class="qg-btn light" data-mt="dates" data-topic="${esc(topic.id)}">${B.ph('calendar-blank')} Datas de revisão</button>` : ''}${window.KingCadernos ? `<button type="button" class="qg-btn light" data-mt="caderno" data-topic="${esc(topic.id)}">${B.ph('note-pencil')} ${window.KingCadernos.temCaderno(subject, topic) ? 'Abrir caderno' : 'Escrever no caderno'}</button>` : ''}</div></section>
            <section class="mt-block"><h2>Resumo</h2>${totals(stat)}<p class="qg-muted mt-line">${stat.questions ? `${stat.questions} questões, ${stat.pct}% de acerto.` : 'Nenhuma questão registrada.'}</p></section>
            <section class="mt-block"><h2>Assuntos <small class="qg-muted">${items.filter(item => item.feito).length} de ${items.length}</small></h2><div class="mt-chips">${items.map(item => chip(topic, item, focus)).join('')}</div><form class="qg-row mt-add inside" data-mt-form="item"><input name="nome" maxlength="100" placeholder="Acrescentar um assunto" aria-label="Acrescentar um assunto"><button class="qg-btn light">${B.ph('plus')} Adicionar</button></form></section>
            <div class="mt-two"><section class="mt-block"><h2>Memória</h2>${force === null ? '<p class="qg-muted">Aparece depois do primeiro estudo.</p>' : `<div class="qg-row"><b class="qg-n mt-force ${Memory.band(force)}">${force}%</b><div class="qg-sp qg-bar mem ${Memory.band(force)}"><i style="width:${force}%"></i></div></div><p class="qg-muted mt-line">${due ? `Próxima revisão: ${UI.br(due)}.` : 'Sem revisão marcada.'}</p>`}</section>
            <section class="mt-block"><h2>Erros</h2>${errors.length ? `<div class="qg-row"><span><b class="qg-n">${errors.length - won}</b> abertos</span><span><b class="qg-n">${won}</b> superados</span><span class="qg-sp"></span><button type="button" class="qg-btn light" data-mt="errors" data-topic="${esc(topic.id)}">Ver erros</button></div>` : '<p class="qg-muted">Nenhum erro registrado aqui.</p>'}</section></div>
            ${old.length ? `<details class="mt-block"><summary>Anotações guardadas (${old.length})</summary>${old.map(([title, text]) => `<h3>${esc(title)}</h3><p class="mt-note">${esc(text)}</p>`).join('')}</details>` : ''}
            ${topic.base ? '' : `<button type="button" class="qg-btn light mt-del" data-mt="del" data-topic="${esc(topic.id)}">${B.ph('trash')} Apagar este conteúdo</button>`}</div>`;
    }

    /* ---------- desenhar e navegar ---------- */
    let homeScroll = 0;
    const view = () => { const { subject, topic } = find(state.subject, state.topic); return topic && state.detail ? 'detail' : subject ? 'subject' : 'home'; };
    function render({ animate = false, keepScroll = true } = {}) {
        if (box.contains(document.activeElement) && document.activeElement.matches('input') && document.activeElement.value) return;
        const { subject, topic } = find(state.subject, state.topic), v = view(), y = window.scrollY;
        box.innerHTML = v === 'detail' ? topicPage(subject, topic) : v === 'subject' ? subjectHtml(subject) : homeHtml();
        B.hydrate(box);
        if (animate) box.firstElementChild?.classList.add('mt-enter');
        if (keepScroll) window.scrollTo({ top: y });
    }
    /* Aplica o endereço (#materias/...) na tela. Chamado ao tocar e pelo botão voltar do navegador. */
    function apply(route) {
        const before = view();
        if (before === 'home' && box.querySelector('.mt-home')) homeScroll = window.scrollY;
        const subject = route.subject ? MC.findBySlug(appData.cycleItems, route.subject) : null;
        const topic = subject && route.topic ? subject.topicos?.find(t => String(t.id) === route.topic) : null;
        Object.assign(state, { subject: subject ? String(subject.id) : '', topic: topic ? String(topic.id) : '', detail: Boolean(route.detail && topic) });
        if (!topic) state.item = '';
        if (topic && !state.detail) { openRows.add(String(topic.id)); saveOpen(); }
        try { sessionStorage.setItem('kingMateria', JSON.stringify([state.subject, state.topic])); } catch { /* só nesta visita */ }
        const after = view();
        render({ animate: before !== after, keepScroll: false });
        if (after === 'home') window.scrollTo({ top: homeScroll });
        else if (topic && !state.detail) requestAnimationFrame(() => box.querySelector(`[data-row="${CSS.escape(String(topic.id))}"]`)?.scrollIntoView({ block: 'center' }));
        else window.scrollTo({ top: 0 });
        if (before !== after) box.querySelector('h1')?.focus({ preventScroll: true });
    }
    // Andar para outra tela entra no histórico: o voltar do navegador/Android funciona.
    let depth = 0;
    function navigate(hash) {
        if (location.hash === hash) return apply(MC.parseHash(hash));
        depth++; location.hash = hash;
    }
    function back() {
        const { subject } = find(state.subject, state.topic);
        // Chegou aqui pelo próprio site: volta no histórico (mantém rolagem e filtros); senão, vai direto.
        if (depth > 0) { depth--; history.back(); return; }
        const target = state.detail && subject ? MC.hashOf(subject) : '#materias';
        history.replaceState(null, '', target); apply(MC.parseHash(target));
    }
    window.addEventListener('hashchange', () => {
        const route = MC.parseHash(location.hash);
        if (!route) return;
        if (!document.getElementById('planejamento')?.classList.contains('active')) showSection('planejamento');
        apply(route);
    });
    // Abriu Matérias pelo menu: o endereço passa a mostrar onde está, sem criar volta extra.
    window.addEventListener('king-master-section', event => {
        if (event.detail !== 'planejamento' || MC.parseHash(location.hash)) return;
        const { subject, topic } = find(state.subject, state.topic);
        history.replaceState(null, '', MC.hashOf(subject, topic, state.detail)); depth = 0;
    });
    function open(subjectId, topicId = '') {
        const { subject, topic } = find(subjectId, topicId);
        if (!document.getElementById('planejamento')?.classList.contains('active')) showSection('planejamento');
        navigate(MC.hashOf(subject, topic));
    }
    const save = () => { saveAppData(); window.KingHoje?.render?.(); };

    /* Marca a caixinha (regra de sempre: a escolha manual vence; sem ela, ≥15 min marca sozinho). Anel, barras e resumo mudam na hora. */
    function toggle(button) {
        const { subject } = find(state.subject), topic = subject?.topicos?.find(t => String(t.id) === button.dataset.topic), before = topic && Core.items(topic).find(item => String(item.id) === button.dataset.item);
        if (!before) return;
        const old = structuredClone(topic.itens);
        Core.mark(topic, before.id, !before.feito);
        try { save(); } catch { topic.itens = old; return showToast('Não foi possível salvar.', true); }
        render();
        box.querySelector(`[data-mt="item"][data-topic="${CSS.escape(String(topic.id))}"][data-item="${CSS.escape(String(before.id))}"]`)?.focus({ preventScroll: true });
        if (!before.feito && !Core.done(topic) && Core.items(topic).every(item => item.feito)) suggest(subject, topic);
    }
    // "Já fiz": marca todos os assuntos que faltam; Desfazer volta como estava.
    function allDone(subject, topic) {
        const old = JSON.stringify(topic.itens ?? null), missing = Core.items(topic).filter(item => !item.feito);
        missing.forEach(item => Core.mark(topic, item.id, true));
        save(); render();
        mostrarDesfazer(`${plural(missing.length, 'assunto marcado', 'assuntos marcados')} em ${topic.nome}.`, () => { const o = JSON.parse(old); if (o === null) delete topic.itens; else topic.itens = o; save(); render(); });
        if (!Core.done(topic)) suggest(subject, topic);
    }
    function suggest(subject, topic) {
        const node = UI.modal('mtSuggest', 'Fechou todos os assuntos!', `<p>Para concluir <b>${esc(topic.nome)}</b>, faça a verificação: 10 a 15 questões, com 70% ou mais.</p>`, '<button type="button" class="qg-btn light" data-close>Depois</button><button type="button" class="qg-btn" data-ok>Fazer agora</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => { node.close(); window.KingTreino?.openTopic(subject.id, topic.id, 'check'); });
    }
    /* Chamada por quem faz a verificação (Treinar). */
    function verifyDone(subject, topic, result) {
        if (!result) return showToast(`A verificação precisa de pelo menos ${Core.MIN_QUESTIONS} questões.`, true);
        const next = MC.next(subject, opts());
        if (result.approved && result.first) B.celebrate();
        showToast(result.approved ? `${topic.nome}: concluído com ${result.pct}%.${next ? ` Próximo: ${next.nome}.` : ''}` : `${result.pct}%. Faltou chegar em ${Core.GATE}%: reestude o que errou e tente de novo.`, !result.approved);
        render();
    }
    /* Chaves do banco de um conteúdo criado pelo aluno, pelo nome. */
    function bankKeys(subjectName, topicName) {
        const A = window.KingQuestoesAssuntos, discs = A && window.KingQuestoesBanco?.discDaMateria({ subject: subjectName }) || [], out = [];
        for (const disc of discs) for (const [theme, data] of Object.entries(A.DISCIPLINAS[disc]?.temas || {})) for (const [sub, label] of Object.entries(data.subs || {})) if ([label?.nome || label, data.nome].some(name => Core.key(name) === Core.key(topicName))) out.push(`${disc}.${theme}.${sub}`);
        if (out.length) return out;
        const guess = discs.map(disc => [disc, A.subtema(disc, topicName)]).find(([, sub]) => sub);
        return guess ? [`${guess[0]}.${guess[1]}`] : [];
    }

    box.addEventListener('click', event => {
        const button = event.target.closest('[data-mt]');
        if (!button) return;
        const action = button.dataset.mt, { subject } = find(state.subject), topic = button.dataset.topic ? subject?.topicos?.find(t => String(t.id) === button.dataset.topic) : null;
        if (action === 'subject') { const s = find(button.dataset.subject).subject; if (s) navigate(MC.hashOf(s)); }
        if (action === 'hit') { state.item = button.dataset.item || ''; navigate(button.dataset.hash); }
        if (action === 'back') back();
        if (action === 'area') { state.area = button.dataset.area; render(); }
        if (action === 'extras') { showExtras = !showExtras; keep(EXTRAS, showExtras ? '1' : '0'); render(); }
        if (action === 'side') { const off = !sideOff(); document.documentElement.classList.toggle('mt-side-off', off); keep(SIDE, off ? 'off' : ''); render(); }
        if (action === 'reviews') showSection('revisoes');
        if (action === 'fold') {
            const row = button.closest('.mt-row'), id = row.dataset.row, on = !row.classList.contains('open');
            row.classList.toggle('open', on); row.querySelector('.mt-rowbody').hidden = !on; button.setAttribute('aria-expanded', String(on));
            if (on) openRows.add(id); else openRows.delete(id);
            saveOpen();
        }
        if (action === 'item') toggle(button);
        if (action === 'manual') window.KingEstudo?.manual();
        if (action === 'conferir') window.KingLimpeza?.abrirConferir();
        if (!subject) return;
        if (action === 'continue' || action === 'study') { const t = topic || MC.next(subject, opts()); if (t) window.KingEstudo?.study(subject.id, t.id, button.dataset.item || MC.focusItem(t, { segment: segment(), history: appData.historyItems })); }
        if (!topic) return;
        if (action === 'detail') navigate(MC.hashOf(subject, topic, true));
        if (action === 'train') window.KingTreino?.openTopic(subject.id, topic.id, 'train');
        if (action === 'check') window.KingTreino?.openTopic(subject.id, topic.id, 'check');
        if (action === 'dates') window.KingRevisoes?.openTopicDates(subject.id, topic.id);
        if (action === 'caderno') window.KingCadernos?.abrirConteudo(subject.id, topic.id, button.dataset.item || '');
        if (action === 'allDone') allDone(subject, topic);
        if (action === 'errors') { showSection('caderno-erros'); window.KingErros?.filter({ topicId: topic.id }); }
        if (action === 'del') { const before = subject.topicos; subject.topicos = before.filter(item => item !== topic); save(); back(); mostrarDesfazer('Conteúdo apagado.', () => { subject.topicos = before; save(); render(); }); }
    });
    box.addEventListener('input', event => {
        if (!event.target.matches('[data-mt-search]')) return;
        state.search = event.target.value;
        const target = box.querySelector('[data-mt-results]'); target.innerHTML = state.search.trim() ? resultsHtml() : gridHtml(); B.hydrate(target);
    });
    box.addEventListener('submit', event => {
        event.preventDefault();
        const form = event.target, input = form.elements.nome, name = input.value.trim(), { subject, topic } = find(state.subject, state.topic), isItem = form.dataset.mtForm === 'item';
        if (!name || !subject || (isItem && !topic)) return;
        const list = isItem ? Core.items(topic) : subject.topicos;
        if (list.some(entry => Core.key(entry.nome) === Core.key(name))) return showToast('Esse nome já existe aqui.', true);
        if (isItem) topic.itens = [...(topic.itens || []), { id: makeId('topico'), nome: name, feito: false }];
        else subject.topicos.push({ id: makeId('assunto'), nome: name, temaId: '', concluido: false, itens: [], bancos: bankKeys(subject.subject, name) });
        input.value = ''; save(); render();
    });
    window.addEventListener('king-master-data-changed', () => { if (document.getElementById('planejamento').classList.contains('active') && !box.contains(document.activeElement)) render(); });

    // Começo: o endereço manda; sem ele, volta para onde estava nesta visita.
    const first = MC.parseHash(location.hash);
    if (first) { const s = first.subject ? MC.findBySlug(appData.cycleItems, first.subject) : null; Object.assign(state, { subject: s ? String(s.id) : '', topic: s && first.topic ? first.topic : '', detail: Boolean(first.detail) }); }
    else try { const [subject, topic] = JSON.parse(sessionStorage.getItem('kingMateria')) || []; Object.assign(state, { subject: subject || '', topic: topic || '' }); } catch { /* começa na lista */ }
    window.KingMaterias = { render: () => render(), open, find, save, verifyDone, bankKeys, color, topicIcon, pill, home: () => navigate('#materias') };
    render({ keepScroll: false });
    if (first && !document.getElementById('planejamento')?.classList.contains('active')) setTimeout(() => showSection('planejamento'), 0);
})();
