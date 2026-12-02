/* Aba Revisões: Fila de hoje. A lista completa fica em "Todas". */
(() => {
    const Core = window.KingReviewQueueCore;
    const panel = document.getElementById('reviewQueuePanel');
    if (!Core || !panel) return;
    const safe = value => escaparRevisaoHtml(value);
    const LABEL = { esqueci: 'Esqueci', esforco: 'Lembrei com esforço', facil: 'Lembrei fácil' };
    const state = { key: '', startedAt: 0, checked: false, draft: '', forgot: '', warned: false, signature: '' };
    let clock = null;

    const log = () => appData.studyLogging;
    function dayLimit() {
        const boost = log().reviewBoost;
        return boost?.until >= dataLocalISO() ? Core.limit(boost.limit) : Core.limit(log().reviewDailyLimit);
    }
    function trailOf(item) { return item.origem === 'trilha' ? encontrarAssuntoDaTrilha(item)?.topic?.trilha : null; }
    function intervalOf(item) {
        if (Number(item.intervaloDias) > 0) return Number(item.intervaloDias);
        const fromTrail = Number(trailOf(item)?.intervalos?.[Number(item.trilhaEtapa) - 1]);
        const planned = fromTrail || (item.dataAlvo && item.dataEstudo ? Core.daysBetween(item.dataEstudo, item.dataAlvo) : 0);
        return Math.max(Core.FIRST_INTERVAL, planned || 0);
    }
    // Revisão de 24h: abertura do próximo bloco. Só entra na fila se passar de 7 dias sem ser feita.
    function isOpening(item) {
        if (!revisaoEstaAtiva(item) || item.status === 'fraco' || item.respostas?.length || !item.dataAlvo) return false;
        const trail = trailOf(item);
        const first = trail ? Number(item.trilhaEtapa) === 1 && Number(trail.intervalos?.[0]) === 1
            : /^sessao/.test(item.origem || '') && Core.daysBetween(item.dataEstudo, item.dataAlvo) === 1;
        return first && Core.addDays(item.dataEstudo, Core.FIRST_INTERVAL) > dataLocalISO();
    }
    function subjectOf(item) {
        return appData.cycleItems.find(subject => String(subject.id) === String(item.materiaIds?.[0]))
            || appData.cycleItems.find(subject => normalizarRevisaoTexto(subject.subject) === normalizarRevisaoTexto(item.materia)) || null;
    }
    function weightOf(subject, name) {
        return /matem|natureza|f[ií]sica|qu[ií]mica|biologia/i.test(`${subject?.area || ''} ${subject?.subject || name || ''}`) ? 1 : 0;
    }
    function performanceOf(subject, topicName) {
        const topic = subject?.topicos?.find(entry => normalizarRevisaoTexto(entry.nome) === normalizarRevisaoTexto(topicName));
        return Number(topic?.questoes) > 0 ? (Number(topic.acertos) || 0) / Number(topic.questoes) : .5;
    }
    function errorsOf(item) {
        return obterItensCadernoErros().filter(error => error.status !== 'dominado'
            && normalizarRevisaoTexto(error.materia) === normalizarRevisaoTexto(item.materia)
            && normalizarRevisaoTexto(error.assunto) === normalizarRevisaoTexto(item.assunto));
    }
    function entries() {
        const today = dataLocalISO();
        const list = [];
        const add = (kind, key, id, due, subject, name, topic) => list.push({ kind, key, id, due, subject, weight: weightOf(subject, name), performance: performanceOf(subject, topic) });
        for (const item of appData.revisoesItems) {
            if (revisaoEstaAtiva(item) && item.dataAlvo && !isOpening(item)) add('review', `r-${item.id}`, item.id, item.dataAlvo, subjectOf(item), item.materia, item.assunto);
        }
        for (const error of obterItensCadernoErros()) {
            if (error.status !== 'dominado') add('error', `e-${error.id}`, error.id, error.proximaRevisao || today, subjectOf(error), error.materia, error.assunto);
        }
        for (const deck of appData.flashcards?.decks || []) {
            const cards = window.KingFlashcardsCore?.dueCards(appData, deck.id) || [];
            if (!cards.length) continue;
            const dueAt = Math.min(...cards.map(card => Number(appData.flashcards.states?.[card.id]?.dueAt) || Date.now()));
            const subject = appData.cycleItems.find(entry => String(entry.id) === String(deck.subjectId)) || null;
            add('deck', `d-${deck.id}`, deck.id, dataLocalISO(new Date(dueAt)), subject, deck.name, deck.topic);
        }
        return list;
    }
    function doneToday() {
        const today = dataLocalISO();
        const isToday = at => Number(at) > 0 && dataLocalISO(new Date(Number(at))) === today;
        const reviews = appData.revisoesItems.reduce((sum, item) => sum + (item.historicoRevisoes || []).filter(entry => Core.ANSWERS.includes(entry.acao) && isToday(entry.em)).length, 0);
        const errors = obterItensCadernoErros().filter(item => (item.historicoRevisoes || []).some(entry => ['again', 'almost', 'remembered'].includes(entry.resultado) && isToday(entry.em))).length;
        const cards = new Map((appData.flashcards?.cards || []).map(card => [card.id, card.deckId]));
        const decks = new Set((appData.flashcards?.reviews || []).filter(entry => isToday(entry.at)).map(entry => cards.get(entry.cardId)).filter(Boolean));
        return reviews + errors + [...decks].filter(id => !window.KingFlashcardsCore.dueCards(appData, id).length).length;
    }
    function view() {
        const all = entries(), options = { today: dataLocalISO(), dayLimit: dayLimit(), doneToday: doneToday() };
        return { dayLimit: options.dayLimit, doneToday: options.doneToday, ...Core.build(all, options), forecast: Core.forecast(all, options) };
    }
    function scheduledCounts(exceptId) {
        const counts = {};
        for (const item of appData.revisoesItems) if (item.id !== exceptId && revisaoEstaAtiva(item) && item.dataAlvo && !isOpening(item)) counts[item.dataAlvo] = (counts[item.dataAlvo] || 0) + 1;
        return counts;
    }

    function rate(id, answer, { seconds = 0, forgot = '' } = {}) {
        const item = appData.revisoesItems.find(entry => Number(entry.id) === Number(id));
        if (!item || !revisaoEstaAtiva(item) || !Core.ANSWERS.includes(answer)) return false;
        const before = structuredClone({ revisoesItems: appData.revisoesItems, cycleItems: appData.cycleItems });
        const today = dataLocalISO(), now = Date.now(), opening = isOpening(item);
        const current = intervalOf(item), answers = item.respostas || [];
        // Feita a abertura de 24h, a primeira revisão da fila é a de 7 dias.
        const result = opening && answer !== 'esqueci' ? { interval: Core.FIRST_INTERVAL, mastered: false, weak: false } : Core.next(current, answer, answers);
        const planned = window.KingReviewTrailCore.dueDate(today, result.interval, dataProvaParaTrilha());
        const date = result.mastered ? '' : Core.level(planned, scheduledCounts(item.id), dayLimit(), today);
        const note = String(forgot || '').trim().slice(0, 160);
        const weakTopics = note ? [...new Set([note, ...(item.topicosFracos || [])])].slice(0, 5) : (answer === 'facil' ? [] : item.topicosFracos || []);
        const shared = { intervaloDias: result.interval, respostas: [...answers, opening ? 'abertura' : answer].slice(-20), topicosFracos: weakTopics,
            reestudoCurto: result.weak, tempoGastoSeg: (Number(item.tempoGastoSeg) || 0) + Math.max(0, Math.round(seconds)) };
        item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: opening ? 'abertura' : answer, em: now, dataAlvo: item.dataAlvo, segundos: Math.round(seconds), intervalo: current }].slice(-20);
        item.atualizadoEm = now;
        const link = item.origem === 'trilha' ? encontrarAssuntoDaTrilha(item) : null;
        const active = link && window.KingReviewTrailCore.active(link.topic);
        if (active && active.numero === Number(item.trilhaEtapa)) {
            const step = window.KingReviewTrailCore.adapt(link.topic, { weak: result.weak, mastered: result.mastered, date, interval: result.interval, today });
            if (result.weak) Object.assign(item, shared, { status: 'fraco', prioridade: 'alta', dataAlvo: date });
            else {
                Object.assign(item, shared, { status: 'revisado', revisadoEm: now, dominadoEm: result.mastered ? now : null });
                if (step) { const mirror = sincronizarEspelhoTrilha(link.subject, link.topic); if (mirror) Object.assign(mirror, shared, { tempoGastoSeg: 0 }); }
            }
        } else if (result.mastered) Object.assign(item, shared, { status: 'revisado', revisadoEm: now, dominadoEm: now, dataAlvo: '' });
        else Object.assign(item, shared, { status: result.weak ? 'fraco' : 'pendente', dataAlvo: date, ultimaRevisaoEm: today });
        try { saveAppData(); } catch { Object.assign(appData, before); showToast('Não foi possível salvar a revisão. Tente de novo.', true); return true; }
        resetState();
        renderizarRevisoes();
        if (document.getElementById('topic-workspace')?.classList.contains('active')) renderizarEspacoTopico();
        showToast(result.mastered ? `Dominado: ${item.assunto} saiu da fila.` : `Próxima revisão: ${new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR')}.`);
        return true;
    }

    function resetState() { Object.assign(state, { key: '', startedAt: 0, checked: false, draft: '', forgot: '', warned: false, signature: '' }); clearInterval(clock); clock = null; }
    const elapsed = () => state.startedAt ? Math.floor((Date.now() - state.startedAt) / 1000) : 0;
    function tick() {
        const node = panel.querySelector('[data-rq-clock]');
        if (!node) return;
        const left = Math.max(0, Core.MAX_MINUTES * 60 - elapsed());
        node.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
        if (!left && state.startedAt && !state.warned) {
            state.warned = true;
            const warning = panel.querySelector('[data-rq-warning]');
            if (warning) warning.hidden = false;
            panel.querySelector('.rq-ratings')?.scrollIntoView({ block: 'center' });
            showToast('15 minutos: avalie para encerrar esta revisão.');
        }
    }

    function headHtml(data) {
        return `<div class="rq-top"><h2>Hoje: ${data.doneToday} de ${data.dayLimit} revisões</h2><p>${data.today.length ? `Cerca de ${data.today.length * Core.MINUTES} min restantes` : 'Nada mais para hoje'}</p>
            <div class="rq-bar" role="progressbar" aria-label="Revisões feitas hoje" aria-valuemin="0" aria-valuemax="${Math.max(data.dayLimit, data.doneToday)}" aria-valuenow="${data.doneToday}"><i style="width:${Math.min(100, data.doneToday / data.dayLimit * 100)}%"></i></div>
            ${data.overdue ? `<small class="rq-overdue">${data.overdue} ${data.overdue === 1 ? 'atrasada' : 'atrasadas'}</small>` : ''}</div>`;
    }
    function simpleCard(entry, subject, stage, title, reason, action, label) {
        return `<article class="rq-card" style="--rq-color:${corSegura(entry.subject?.color)}"><header><span class="rq-subject">${safe(subject)}</span><span class="rq-stage">${stage}</span></header><h3>${safe(title)}</h3><p class="rq-reason">${safe(reason)}</p><button type="button" class="cycle-btn primary" data-rq="${action}" data-id="${safe(entry.id)}">${label}</button></article>`;
    }
    function cardHtml(entry) {
        if (entry.kind === 'error') {
            const error = obterItensCadernoErros().find(item => item.id === entry.id);
            return simpleCard(entry, error.materia, 'Caderno de Erros', error.assunto, `O que você errou: ${error.regra || error.causa || error.questao.slice(0, 160) || 'refaça a questão e relembre a regra.'}`, 'error', 'Refazer o erro');
        }
        if (entry.kind === 'deck') {
            const deck = appData.flashcards.decks.find(item => item.id === entry.id), count = window.KingFlashcardsCore.dueCards(appData, deck.id).length;
            return simpleCard(entry, entry.subject?.subject || 'Flashcards', 'Flashcards', deck.name, `${count} ${count === 1 ? 'cartão vencido' : 'cartões vencidos'}.`, 'deck', 'Revisar cartões');
        }
        const item = appData.revisoesItems.find(review => review.id === entry.id), errors = errorsOf(item), link = localizarCadernoDaRevisao(item);
        const weak = [...(item.topicosFracos || []), ...errors.map(error => error.regra || error.causa || error.questao.slice(0, 120))].filter(Boolean);
        const reasons = weak.length ? weak : [item.observacao, ...(item.motivos || []).map(reason => REVISAO_MOTIVOS[reason])].filter(Boolean);
        const stage = item.origem === 'trilha' ? Number(item.trilhaEtapa) || 1 : (item.respostas?.length || 0) + 1;
        const pages = (link?.topico?.caderno?.paginas || []).map(page => page.titulo);
        const notes = [...new Set([item.observacao, item.questao, link?.topico?.contexto, ...weak, ...pages].map(value => String(value || '').trim()).filter(Boolean))];
        const bullets = list => `<ul>${list.map(value => `<li>${safe(value)}</li>`).join('')}</ul>`;
        const steps = () => `<p class="rq-alert" data-rq-warning ${state.warned ? '' : 'hidden'}><strong>Deu 15 minutos.</strong> Avalie para encerrar.</p>
            <section class="rq-step"><h4>1. Lembrar sem olhar</h4><textarea id="rqRecall" class="cycle-input" rows="4" maxlength="2000" aria-label="O que você lembra deste tópico" placeholder="Escreva o que lembra (2 a 3 min)">${safe(state.draft)}</textarea>
            ${state.checked ? `<div class="rq-notes"><b>Confira</b>${notes.length ? bullets(notes) : '<p>Ainda não há anotações deste assunto.</p>'}${link ? `<button type="button" class="cycle-btn" data-rq="notebook" data-id="${item.id}">Abrir caderno</button>` : ''}</div>` : '<button type="button" class="cycle-btn" data-rq="check">Conferir</button>'}</section>
            <section class="rq-step"><h4>2. Questões (3 a 5)</h4><div class="rq-actions">${link ? `<button type="button" class="cycle-btn" data-rq="practice" data-id="${item.id}">Gerar 5 questões${errors.length ? ' dos meus erros' : ''}</button>` : ''}<button type="button" class="cycle-btn" data-rq="bank">Banco de questões</button></div></section>
            <section class="rq-step"><h4>3. Avaliar</h4><label class="rq-forgot">O que você esqueceu? (opcional)<input id="rqForgot" class="cycle-input" maxlength="160" value="${safe(state.forgot)}"></label>
            <div class="rq-ratings">${Core.ANSWERS.map(answer => `<button type="button" class="rq-rate ${answer}" data-rq="rate" data-answer="${answer}" data-id="${item.id}">${LABEL[answer]}</button>`).join('')}</div></section>`;
        return `<article class="rq-card" style="--rq-color:${corSegura(entry.subject?.color)}"><header><span class="rq-subject">${safe(item.materia)}</span><span class="rq-stage">${stage}ª revisão</span>${item.reestudoCurto ? '<span class="rq-stage warn">Reestudo curto</span>' : ''}<time class="rq-clock" data-rq-clock></time></header>
            <h3>${safe(item.assunto)}</h3><div class="rq-reason"><b>Foque só nisto:</b>${bullets(reasons.length ? reasons.slice(0, 5) : ['O que você não conseguir lembrar.'])}</div>
            ${state.startedAt ? steps() : '<button type="button" class="cycle-btn primary" data-rq="start">Começar revisão</button>'}</article>`;
    }
    function openingsHtml() {
        const today = dataLocalISO(), list = appData.revisoesItems.filter(item => isOpening(item) && item.dataAlvo <= today);
        return list.length ? `<details class="rq-openings"><summary>Abertura do próximo bloco (24h): ${list.length}</summary><p>Faça no início do próximo bloco da matéria. Não conta no limite.</p>${list.map(item => `<div><span><b>${safe(item.materia)}</b> ${safe(item.assunto)}</span><button type="button" class="cycle-btn" data-rq="opening" data-id="${item.id}">Feita</button></div>`).join('')}</details>` : '';
    }
    function forecastHtml(data) {
        const max = Math.max(data.dayLimit, ...data.forecast.map(day => day.count));
        return `<section class="rq-forecast"><h3>Próximos 7 dias</h3><div class="rq-days">${data.forecast.map((day, index) => {
            const label = index === 0 ? 'Hoje' : new Date(`${day.date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
            return `<div class="${day.over ? 'over' : ''}"><b>${day.count}</b><i style="height:${Math.max(4, day.count / max * 80)}px"></i><small>${label}</small></div>`;
        }).join('')}</div>${data.forecast.some(day => day.over) ? `<p>Em amarelo: acima do limite de ${data.dayLimit}.</p>` : ''}</section>`;
    }
    function render() {
        const data = view();
        // A revisão já começada continua na tela mesmo que a ordem da fila mude.
        const entry = data.today.find(item => item.key === state.key) || data.today[0];
        if (!entry || state.key !== entry.key) { resetState(); state.key = entry?.key || ''; }
        const backlog = Core.backlog(log().reviewBacklogDays, dataLocalISO(), data.overdue, data.dayLimit);
        log().reviewBacklogDays = backlog.days;
        const boosted = log().reviewBoost?.until >= dataLocalISO();
        const html = headHtml(data)
            + (backlog.alert && !boosted ? '<div class="rq-alert" role="status"><strong>As atrasadas estão acumulando há 3 dias.</strong><p>Use o bloco de sexta à tarde para zerar a fila ou aumente o limite por uma semana.</p><button type="button" class="cycle-btn" data-rq="boost">Aumentar o limite por 7 dias</button></div>' : '')
            + (entry ? cardHtml(entry) : `<div class="workspace-empty"><b aria-hidden="true">✓</b><strong>${data.overflow.length ? 'Limite de hoje cumprido' : 'Fila em dia'}</strong><p>${data.overflow.length ? `Ficam para amanhã: ${data.overflow.length}, com a mais atrasada na frente.` : 'Nenhuma revisão esperando por você hoje.'}</p></div>`)
            + openingsHtml() + forecastHtml(data);
        if (html === state.signature) return;
        state.signature = html;
        panel.innerHTML = html;
        tick();
    }
    function tab(name) {
        const all = name === 'todas';
        panel.hidden = all;
        document.getElementById('reviewAllPanel').hidden = !all;
        document.querySelectorAll('[data-review-tab]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.reviewTab === name)));
        if (!all) render();
    }

    panel.addEventListener('input', event => {
        if (event.target.id === 'rqRecall') state.draft = event.target.value;
        if (event.target.id === 'rqForgot') state.forgot = event.target.value;
    });
    panel.addEventListener('click', event => {
        const button = event.target.closest('[data-rq]');
        if (!button) return;
        const id = button.dataset.id;
        const actions = {
            start() { state.startedAt = Date.now(); clearInterval(clock); clock = setInterval(tick, 1000); render(); document.getElementById('rqRecall')?.focus(); },
            check() { state.checked = true; render(); },
            rate() { rate(id, button.dataset.answer, { seconds: elapsed(), forgot: state.forgot }); },
            opening() { rate(id, 'facil'); },
            error() { iniciarRevisaoCadernoErros(Number(id)); },
            deck() { showSection('flashcards'); [...document.querySelectorAll('[data-flash-deck]')].find(item => item.dataset.flashDeck === id)?.click(); window.KingFlashcards?.openReview?.(); },
            notebook() { abrirCadernoDaRevisao(Number(id)); },
            bank() { showSection('question-timer'); },
            practice() {
                const item = appData.revisoesItems.find(review => review.id === Number(id)), link = localizarCadernoDaRevisao(item);
                if (link) window.KingPractice?.open({ subjectId: link.materia.id, topic: link.topico.nome, count: 5, autoReview: false,
                    focus: [...(item.topicosFracos || []), ...errorsOf(item).map(error => error.regra || error.causa)].filter(Boolean).slice(0, 4) });
            },
            boost() { log().reviewBoost = { until: Core.addDays(dataLocalISO(), 6), limit: Core.limit(dayLimit() + 3) }; saveAppData(); renderizarRevisoes(); showToast('Limite aumentado por 7 dias.'); }
        };
        actions[button.dataset.rq]?.();
    });
    document.getElementById('reviewTabs')?.addEventListener('click', event => { const button = event.target.closest('[data-review-tab]'); if (button) tab(button.dataset.reviewTab); });
    const limitSelect = document.getElementById('reviewDailyLimitSelect');
    if (limitSelect) {
        limitSelect.innerHTML = Array.from({ length: 10 }, (_, index) => `<option value="${index + 3}">${index + 3} por dia</option>`).join('');
        const sync = () => { limitSelect.value = String(Core.limit(log().reviewDailyLimit)); };
        sync();
        document.getElementById('settingsToggleBtn')?.addEventListener('click', sync);
        limitSelect.addEventListener('change', () => { log().reviewDailyLimit = Core.limit(limitSelect.value); saveAppData(); renderizarRevisoes(); });
    }
    window.KingReviewQueue = { render, rate, view, tab, limitReached: () => doneToday() >= dayLimit() };
    renderizarRevisoes();
})();
