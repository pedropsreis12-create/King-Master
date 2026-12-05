/* Matérias: as 10 matérias, a página de cada uma e a página do conteúdo. */
(() => {
    const Core = window.KingChecklistCore, Memory = window.KingMemoriaCore, UI = window.KingUI, B = window.KingBase, box = document.getElementById('materiasRoot');
    if (!Core || !UI || !B || !box) return;
    Core.useSessions(() => ({ history: appData.historyItems, minutes: appData.preferences?.autoMarkMin }));
    const { esc, hm } = UI, FILTERS = [['', 'Todos'], ['pendente', 'Pendentes'], ['estudo', 'Em estudo'], ['concluido', 'Concluídos']];
    const state = { subject: '', topic: '', filter: '', search: '' };
    const makeId = prefix => window.KingTopicCore.makeId(prefix);
    const find = (subjectId, topicId) => { const subject = appData.cycleItems.find(item => String(item.id) === String(subjectId)); return { subject, topic: subject?.topicos?.find(item => String(item.id) === String(topicId)) }; };
    const statusOf = topic => Core.status(topic);
    const pill = status => `<span class="qg-pill ${status}">${Core.STATUS[status]}</span>`;
    const color = subject => `data-subject-color="${B.key(subject.subject) || 'outra'}" style="--c:${corSegura(subject.color)};${B.key(subject.subject) ? `--f:url(#qg-${B.key(subject.subject)})` : ''}"`;
    const topicIcon = (subject, topic, size) => Core.icon(topic) ? B.picture(Core.icon(topic), size) : B.icon(subject.subject, size);
    const memory = topic => Memory.strength(topic, { reviews: appData.revisoesItems, history: appData.historyItems, cards: window.KingFlashcardsCore?.contacts(appData) });
    const errorsOf = topic => (appData.cadernoErrosItems || []).filter(item => String(item.topicId || '') === String(topic.id));
    const time = seconds => seconds >= 60 ? hm(seconds).replace('min', ' min') : '';
    const totals = stat => `<div class="mt-totals">${[['Tempo total', stat.seconds], ['Teoria', stat.types.teoria], ['Questões', stat.types.questoes], ['Revisão', stat.types.revisao]].map(([label, value]) => `<div><span>${label}</span><b class="qg-n">${time(value) || '0 min'}</b></div>`).join('')}</div>`;

    function home() {
        const all = appData.cycleItems, total = Core.progress(all), conferir = all.reduce((n, s) => n + (s.paraConferir?.length || 0), 0);
        return `<div class="qg-row mt-head"><div class="qg-sp"><h1>Matérias</h1><p class="qg-muted">${total.done} de ${total.total} conteúdos concluídos</p></div>${conferir ? `<button type="button" class="qg-btn light mt-conf" data-mt="conferir">${B.ph('check-circle')} Para conferir <b>${conferir}</b></button>` : ''}<button type="button" class="qg-btn light" data-mt="manual">${B.ph('plus')} Estudei sem cronômetro</button></div>
            <label class="mt-search">${B.ph('magnifying-glass')}<input type="search" data-mt-search placeholder="Buscar conteúdo ou assunto" aria-label="Buscar conteúdo ou assunto" value="${esc(state.search)}"></label>
            <div data-mt-results>${state.search ? results() : grid(all)}</div>`;
    }
    const grid = all => `<div class="mt-grid">${all.map(subject => {
        const p = Core.progress([subject]), stat = Core.subjectStats(appData.historyItems, subject);
        return `<button type="button" class="mt-card" data-mt="subject" data-subject="${esc(subject.id)}" ${color(subject)}><span class="mt-top">${B.icon(subject.subject, 62)}${B.ring(p.total ? p.done / p.total * 100 : 0, 54, `<b>${p.done}</b>`)}</span><strong>${esc(subject.subject)}</strong><span class="qg-muted qg-sm">${p.done}/${p.total} conteúdos</span><span class="mt-stats">${stat.seconds >= 60 || stat.questions ? `<span>${B.ph('clock')} <b>${time(stat.seconds) || '0 min'}</b></span>${stat.pct === null ? '' : `<span>${B.ph('check-circle')} <b>${stat.pct}%</b></span>`}` : '<span class="qg-muted">Ainda não começou</span>'}</span></button>`;
    }).join('')}</div>`;
    const results = () => {
        const found = Core.search(appData.cycleItems, state.search, 24);
        return found.length ? `<div class="mt-found">${found.map(({ subject, topic, item }) => `<button type="button" data-mt="topic" data-subject="${esc(subject.id)}" data-topic="${esc(topic.id)}" ${color(subject)}>${topicIcon(subject, topic, 36)}<span><b>${esc(item ? item.nome : topic.nome)}</b><small>${esc(item ? `${subject.subject}, ${topic.nome}` : subject.subject)}</small></span>${pill(Core.status(topic))}</button>`).join('')}</div>` : '<p class="qg-muted">Nada encontrado. Tente outra palavra.</p>';
    };
    function check(topic, item) {
        const stat = Core.itemStats(appData.historyItems, topic, item.id);
        return `<button type="button" class="qg-check" data-mt="item" data-topic="${esc(topic.id)}" data-item="${esc(item.id)}" aria-pressed="${Boolean(item.feito)}"><i>${B.ICONS.check}</i><span>${esc(item.nome)}</span><small>${item.auto ? `<em title="Marcado pelo tempo estudado">${B.ph('clock')}<span class="sr-only">Marcado pelo tempo: </span></em>` : ''}${[item.auto ? `${time(item.tempo)} em ${item.sessoes} ${item.sessoes === 1 ? 'sessão' : 'sessões'}` : time(stat.seconds), stat.pct === null ? '' : `${stat.pct}%`].filter(Boolean).join(' · ')}</small></button>`;
    }
    /* Cartões que o aluno deixou abertos, guardados neste aparelho. */
    const OPEN = 'qg_materias_abertos';
    let openCards; try { openCards = new Set(JSON.parse(localStorage.getItem(OPEN) || '[]')); } catch { openCards = new Set(); }
    function card(subject, topic) {
        const stat = Core.stats(appData.historyItems, subject, topic), items = Core.items(topic), force = memory(topic), on = openCards.has(String(topic.id));
        return `<article class="qg-topic${on ? '' : ' shut'}" data-card="${esc(topic.id)}"><header>${topicIcon(subject, topic, 44)}<h3><button type="button" data-mt="fold" data-topic="${esc(topic.id)}" aria-expanded="${on}">${esc(topic.nome)}</button>${window.KingCadernos?.temCaderno(subject, topic) ? `<i class="cad-tem" title="Tem caderno" aria-label="Tem caderno">${B.ph('note-pencil')}</i>` : ''}</h3><span class="qg-pill">${items.length} ${items.length === 1 ? 'TÓPICO' : 'TÓPICOS'}</span>${pill(statusOf(topic, stat))}<span class="mt-caret">${B.ph('caret-down')}</span></header>
            <div class="qg-checks"${on ? '' : ' hidden'}>${items.map(item => check(topic, item)).join('') || '<p class="qg-muted">Sem assuntos ainda.</p>'}</div>
            <footer><span>Tempo <b>${time(stat.seconds) || '0 min'}</b></span><span>Questões <b>${stat.questions}</b></span><span>Acerto <b>${stat.pct === null ? '–' : `${stat.pct}%`}</b></span><span>Memória <b>${force === null ? '–' : `${force}%`}</b></span><button type="button" class="qs-link" data-mt="topic" data-subject="${esc(subject.id)}" data-topic="${esc(topic.id)}">Abrir conteúdo</button></footer></article>`;
    }
    function subjectPage(subject) {
        const p = Core.progress([subject]), topics = (subject.topicos || []).filter(topic => !state.filter || (status => state.filter === 'concluido' ? ['concluido', 'dominado'].includes(status) : status === state.filter)(statusOf(topic, Core.stats(appData.historyItems, subject, topic))));
        return `<div ${color(subject)}><section class="mt-cover"><button type="button" class="qg-pill mt-back" data-mt="home">${B.ph('caret-left')} Matérias</button>${B.icon(subject.subject, 92)}<h1>${esc(subject.subject)}</h1><p><b>Concluídos: ${p.done}/${p.total}</b></p>${totals(Core.subjectStats(appData.historyItems, subject))}</section>
            <div class="mt-filters" role="group" aria-label="Mostrar">${FILTERS.map(([id, label]) => `<button type="button" class="qg-pill${state.filter === id ? ' on' : ''}" data-mt="filter" data-filter="${id}" aria-pressed="${state.filter === id}">${label}</button>`).join('')}</div>
            <div class="mt-list">${topics.map(topic => card(subject, topic)).join('') || '<p class="qg-muted">Nenhum conteúdo nesta situação.</p>'}</div>
            <form class="qg-row mt-add" data-mt-form="topic"><input name="nome" maxlength="100" placeholder="Acrescentar um conteúdo" aria-label="Acrescentar um conteúdo"><button class="qg-btn light">${B.ph('plus')} Adicionar</button></form></div>`;
    }
    function topicPage(subject, topic) {
        const stat = Core.stats(appData.historyItems, subject, topic), items = Core.items(topic), force = memory(topic), errors = errorsOf(topic), due = Memory.due(topic, appData.revisoesItems.map(item => window.KingRevisoes ? { ...item, dataAlvo: window.KingRevisoes.dueOf(item) } : item));
        const won = errors.filter(item => item.status === 'dominado').length, status = statusOf(topic, stat), weak = topic.fraco;
        const old = [...(topic.contexto ? [['Resumo', topic.contexto]] : []), ...(topic.notas && !topic.cadernoMigrado ? [['Anotação', topic.notas]] : []), ...(topic.caderno?.paginas || []).map(page => [page.titulo || 'Página', page.texto || '']), ...(topic.anteriores || []).flatMap(entry => [['contexto', 'Resumo'], ['notas', 'Anotação']].filter(([field]) => entry[field]).map(([field, label]) => [`${label} de ${entry.nome}`, entry[field]]))].filter(([, text]) => String(text).trim());
        return `<div ${color(subject)} class="mt-topic"><section class="mt-cover small"><button type="button" class="qg-pill mt-back" data-mt="subject" data-subject="${esc(subject.id)}">${B.ph('caret-left')} ${esc(subject.subject)}</button>${topicIcon(subject, topic, 84)}<h1>${esc(topic.nome)}</h1><div class="qg-row mt-center">${pill(status)}${weak ? '<span class="qg-pill mt-weak">Fraco</span>' : ''}${topic.verificacao ? `<span class="qg-pill">Verificação ${topic.verificacao.pct}%</span>` : ''}</div>
            <div class="qg-row mt-center mt-actions"><button type="button" class="qg-btn subject" data-mt="study">${B.ph('play')} Estudar agora</button><button type="button" class="qg-btn light" data-mt="train">${B.ph('lightning')} Treinar este conteúdo</button><button type="button" class="qg-btn light" data-mt="check">${B.ph('target')} Verificação 70%</button>${window.KingCadernos ? `<button type="button" class="qg-btn light" data-mt="caderno">${B.ph('note-pencil')} ${window.KingCadernos.temCaderno(subject, topic) ? 'Abrir caderno' : 'Escrever no caderno'}</button>` : ''}</div></section>
            <section class="mt-block"><h2>Resumo</h2>${totals(stat)}<p class="qg-muted mt-line">${stat.questions ? `${stat.questions} questões, ${stat.pct}% de acerto.` : 'Nenhuma questão registrada.'}</p></section>
            <section class="qg-topic"><header><h3>Assuntos</h3><span class="qg-pill">${items.filter(item => item.feito).length} de ${items.length}</span></header><div class="qg-checks">${items.map(item => check(topic, item)).join('')}</div><form class="qg-row mt-add inside" data-mt-form="item"><input name="nome" maxlength="100" placeholder="Acrescentar um assunto" aria-label="Acrescentar um assunto"><button class="qg-btn light">${B.ph('plus')} Adicionar</button></form></section>
            <div class="mt-two"><section class="mt-block"><h2>Memória</h2>${force === null ? '<p class="qg-muted">Aparece depois do primeiro estudo.</p>' : `<div class="qg-row"><b class="qg-n mt-force ${Memory.band(force)}">${force}%</b><div class="qg-sp qg-bar mem ${Memory.band(force)}"><i style="width:${force}%"></i></div></div><p class="qg-muted mt-line">${due ? `Próxima revisão: ${UI.br(due)}.` : 'Sem revisão marcada.'}</p>`}</section>
            <section class="mt-block"><h2>Erros</h2>${errors.length ? `<div class="qg-row"><span><b class="qg-n">${errors.length - won}</b> abertos</span><span><b class="qg-n">${won}</b> superados</span><span class="qg-sp"></span><button type="button" class="qg-btn light" data-mt="errors">Ver erros</button></div>` : '<p class="qg-muted">Nenhum erro registrado aqui.</p>'}</section></div>
            ${old.length ? `<details class="mt-block"><summary>Anotações guardadas (${old.length})</summary>${old.map(([title, text]) => `<h3>${esc(title)}</h3><p class="mt-note">${esc(text)}</p>`).join('')}</details>` : ''}
            ${topic.base ? '' : `<button type="button" class="qg-btn light mt-del" data-mt="del">${B.ph('trash')} Apagar este conteúdo</button>`}</div>`;
    }
    function render() {
        if (box.contains(document.activeElement) && document.activeElement.matches('input') && document.activeElement.value) return;
        const { subject, topic } = find(state.subject, state.topic);
        box.innerHTML = topic ? topicPage(subject, topic) : subject ? subjectPage(subject) : home();
        B.hydrate(box);
    }
    function go(subject = '', topic = '', keepScroll) {
        Object.assign(state, { subject: String(subject), topic: String(topic) });
        try { sessionStorage.setItem('kingMateria', JSON.stringify([state.subject, state.topic])); } catch { /* só nesta visita */ }
        document.activeElement?.blur?.();
        render();
        if (!keepScroll) window.scrollTo({ top: 0 });
    }
    function open(subject, topic = '') { showSection('planejamento'); go(subject, topic); }
    const save = () => { saveAppData(); window.KingHoje?.render?.(); };

    /* Marca a caixinha. A última de um conteúdo sugere a verificação, em vez de concluir direto. */
    function toggle(button) {
        const { subject, topic } = find(state.subject, button.dataset.topic), before = topic && Core.items(topic).find(item => item.id === button.dataset.item);
        if (!before) return;
        const old = structuredClone(topic.itens);
        Core.mark(topic, before.id, !before.feito);
        try { save(); } catch { topic.itens = old; return showToast('Não foi possível salvar.', true); }
        button.setAttribute('aria-pressed', String(!before.feito));
        button.querySelector('small em')?.remove();
        const card = button.closest('[data-card]'), status = statusOf(topic, Core.stats(appData.historyItems, subject, topic)), node = card?.querySelector('header .qg-pill:nth-of-type(2)');
        if (node) { node.className = `qg-pill ${status}`; node.textContent = Core.STATUS[status]; }
        if (!before.feito && !Core.done(topic) && Core.items(topic).every(item => item.feito)) suggest(subject, topic);
    }
    function suggest(subject, topic) {
        const node = UI.modal('mtSuggest', 'Fechou todos os assuntos!', `<p>Para concluir <b>${esc(topic.nome)}</b>, faça a verificação: 10 a 15 questões, com 70% ou mais.</p>`, '<button type="button" class="qg-btn light" data-close>Depois</button><button type="button" class="qg-btn" data-ok>Fazer agora</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => { node.close(); window.KingTreino?.openTopic(subject.id, topic.id, 'check'); });
    }
    /* Chamada por quem faz a verificação (Treinar). */
    function verifyDone(subject, topic, result) {
        if (!result) return showToast(`A verificação precisa de pelo menos ${Core.MIN_QUESTIONS} questões.`, true);
        const next = Core.next(subject);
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
        // A faixa inteira abre e fecha o cartão.
        const strip = event.target.closest('.mt-list .qg-topic > header'), fold = strip?.querySelector('[data-mt="fold"]');
        if (fold) {
            const card = strip.parentElement, id = card.dataset.card, on = card.classList.contains('shut');
            card.classList.toggle('shut', !on); card.querySelector('.qg-checks').hidden = !on; fold.setAttribute('aria-expanded', String(on));
            on ? openCards.add(id) : openCards.delete(id);
            try { localStorage.setItem(OPEN, JSON.stringify([...openCards].slice(-400))); } catch { /* vale só nesta visita */ }
            return;
        }
        const button = event.target.closest('[data-mt]');
        if (!button) return;
        const action = button.dataset.mt, { subject, topic } = find(state.subject, state.topic);
        if (action === 'home') { state.search = ''; go(); }
        if (action === 'subject') { state.filter = state.subject === button.dataset.subject ? state.filter : ''; state.search = ''; go(button.dataset.subject); }
        if (action === 'topic') go(button.dataset.subject, button.dataset.topic);
        if (action === 'filter') { state.filter = button.dataset.filter; render(); }
        if (action === 'item') toggle(button);
        if (action === 'manual') window.KingEstudo?.manual();
        if (action === 'conferir') window.KingLimpeza?.abrirConferir();
        if (action === 'study') window.KingEstudo?.study(subject.id, topic.id);
        if (action === 'train') window.KingTreino?.openTopic(subject.id, topic.id, 'train');
        if (action === 'check') window.KingTreino?.openTopic(subject.id, topic.id, 'check');
        if (action === 'caderno') window.KingCadernos?.abrirConteudo(subject.id, topic.id);
        if (action === 'errors') { showSection('caderno-erros'); window.KingErros?.filter({ topicId: topic.id }); }
        if (action === 'del') { const before = subject.topicos; subject.topicos = before.filter(item => item !== topic); save(); go(subject.id); mostrarDesfazer('Conteúdo apagado.', () => { subject.topicos = before; save(); render(); }); }
    });
    box.addEventListener('input', event => {
        if (!event.target.matches('[data-mt-search]')) return;
        state.search = event.target.value;
        const target = box.querySelector('[data-mt-results]'); target.innerHTML = state.search.trim() ? results() : grid(appData.cycleItems); B.hydrate(target);
    });
    box.addEventListener('submit', event => {
        event.preventDefault();
        const form = event.target, input = form.elements.nome, name = input.value.trim(), { subject, topic } = find(state.subject, state.topic), isItem = form.dataset.mtForm === 'item';
        if (!name || !subject) return;
        const list = isItem ? Core.items(topic) : subject.topicos;
        if (list.some(entry => Core.key(entry.nome) === Core.key(name))) return showToast('Esse nome já existe aqui.', true);
        if (isItem) topic.itens = [...(topic.itens || []), { id: makeId('topico'), nome: name, feito: false }];
        else subject.topicos.push({ id: makeId('assunto'), nome: name, temaId: '', concluido: false, itens: [], bancos: bankKeys(subject.subject, name) });
        input.value = ''; save(); render();
    });
    window.addEventListener('king-master-data-changed', () => { if (document.getElementById('planejamento').classList.contains('active') && !box.contains(document.activeElement)) render(); });
    try { const [subject, topic] = JSON.parse(sessionStorage.getItem('kingMateria')) || []; Object.assign(state, { subject: subject || '', topic: topic || '' }); } catch { /* começa na grade */ }
    window.KingMaterias = { render, open, find, save, verifyDone, bankKeys, color, topicIcon, pill, home: () => go() };
    render();
})();
