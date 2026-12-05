/* Revisões: Sessão do dia e Mapa da memória. */
(() => {
    const Core = window.KingRevisoesCore, Err = window.KingErrosCore, Memory = window.KingMemoriaCore, Check = window.KingChecklistCore, Cards = window.KingFlashcardsCore, UI = window.KingUI, B = window.KingBase;
    const box = document.getElementById('revisoesRoot'), mapBox = document.getElementById('mapaRoot');
    if (!Core || !UI || !box) return;
    const { esc } = UI, LABEL = { esqueci: 'Esqueci', esforco: 'Lembrei com esforço', facil: 'Lembrei fácil' }, WORDS = ['item', 'itens'];
    const log = () => appData.studyLogging, today = () => dataLocalISO(), plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const key = text => normalizarRevisaoTexto(text);
    function budget() {
        const boost = log().reviewBoost;
        return boost?.until >= today() && boost.minutes ? Core.limit(boost.minutes) : Core.limit(log().reviewMinutes);
    }

    /* ---------- o que vence ---------- */
    const trailOf = item => item.origem === 'trilha' ? encontrarAssuntoDaTrilha(item)?.topic?.trilha : null;
    function intervalOf(item) {
        if (Number(item.intervaloDias) > 0) return Number(item.intervaloDias);
        const planned = Number(trailOf(item)?.intervalos?.[Number(item.trilhaEtapa) - 1]) || (item.dataAlvo && item.dataEstudo ? Core.daysBetween(item.dataEstudo, item.dataAlvo) : 0);
        return Math.max(Core.FIRST_INTERVAL, planned || 0);
    }
    /* A revisão de 24h do formato antigo vira a de 7 dias. */
    function dueOf(item) {
        if (item.status === 'fraco' || item.respostas?.length || !item.dataAlvo) return item.dataAlvo;
        // Data escolhida pelo aluno vale sempre.
        if ((item.historicoRevisoes || []).some(entry => ['adiada', 'reagendada'].includes(entry.acao))) return item.dataAlvo;
        const trail = trailOf(item), first = trail ? Number(item.trilhaEtapa) === 1 && Number(trail.intervalos?.[0]) === 1 : /^sessao/.test(item.origem || '') && Core.daysBetween(item.dataEstudo, item.dataAlvo) === 1;
        return first ? Core.addDays(item.dataEstudo, Core.FIRST_INTERVAL) : item.dataAlvo;
    }
    const subjectOf = item => appData.cycleItems.find(subject => String(subject.id) === String(item.materiaIds?.[0])) || appData.cycleItems.find(subject => key(subject.subject) === key(item.materia)) || null;
    const topicOf = (item, subject = subjectOf(item)) => { const all = subject?.topicos || []; return all.find(topic => String(topic.id) === String(item.topicId || '')) || all.find(topic => key(topic.nome) === key(item.assunto)) || null; };
    const weightOf = (subject, name) => Number(/matem|natureza|f[ií]sica|qu[ií]mica|biologia/i.test(`${subject?.area || ''} ${subject?.subject || name || ''}`));
    const accuracy = topic => Number(topic?.questoes) > 0 ? (Number(topic.acertos) || 0) / Number(topic.questoes) : .5;
    function entries() {
        const list = [], now = today();
        const add = (kind, id, due, subject, name, topic) => list.push({ kind, id, key: `${kind}-${id}`, due, subject, topic, weight: weightOf(subject, name), performance: accuracy(topic), minutes: Core.MINUTES[kind] });
        for (const item of appData.revisoesItems) if (revisaoEstaAtiva(item) && item.dataAlvo) { const subject = subjectOf(item); add('review', item.id, dueOf(item), subject, item.materia, topicOf(item, subject)); }
        for (const item of obterItensCadernoErros()) if (!Err.won(item)) { const subject = subjectOf(item); add('error', item.id, item.proximaRevisao || now, subject, item.materia, topicOf(item, subject)); }
        // Flashcards: vencidos e os novos do dia (limite de novos), 1 min cada.
        if (Cards && Cards.ensure(appData).version >= 2) {
            const fc = Cards.ensure(appData), all = Cards.decks(appData), picked = new Set(Cards.queue(appData).items.map(row => row.card.id));
            for (const card of fc.cards) {
                const deck = Cards.deckOf(appData, card, all), state = fc.states[card.id];
                if (!deck || (Cards.isNew(state) && !picked.has(card.id))) continue;
                const subject = appData.cycleItems.find(item => String(item.id) === String(deck.subjectId || card.subjectId)) || null;
                add('card', card.id, Cards.isNew(state) ? now : dataLocalISO(new Date(Number(state.dueAt))), subject, deck.name, (subject?.topicos || []).find(topic => String(topic.id) === deck.topicId) || null);
            }
        }
        return list;
    }
    function spent() {
        const isToday = at => Number(at) > 0 && dataLocalISO(new Date(Number(at))) === today();
        const reviews = appData.revisoesItems.reduce((n, item) => n + (item.historicoRevisoes || []).filter(entry => Core.ANSWERS.includes(entry.acao) && isToday(entry.em)).length, 0);
        const errors = obterItensCadernoErros().filter(item => (item.historicoRevisoes || []).some(entry => ['again', 'remembered'].includes(entry.resultado) && isToday(entry.em))).length;
        const cards = new Set((appData.flashcards?.reviews || []).filter(entry => isToday(entry.at)).map(entry => entry.cardId)).size;
        return { count: reviews + errors + cards, minutes: reviews * Core.MINUTES.review + errors * Core.MINUTES.error + cards * Core.MINUTES.card };
    }
    function view() {
        const all = entries(), done = spent(), options = { today: today(), budget: budget(), spent: done.minutes };
        return { budget: options.budget, done, doneToday: done.count, ...Core.build(all, options), forecast: Core.forecast(all, options) };
    }

    /* ---------- avaliar ---------- */
    function load(exceptId) {
        const out = {};
        for (const entry of entries()) if (!(entry.kind === 'review' && entry.id === exceptId)) out[entry.due] = (out[entry.due] || 0) + entry.minutes;
        return out;
    }
    const save = () => { try { saveAppData(); return true; } catch { showToast('Não foi possível salvar a revisão. Tente de novo.', true); return false; } };
    function rate(id, answer, { seconds = 0, forgot = [] } = {}) {
        const item = appData.revisoesItems.find(entry => Number(entry.id) === Number(id));
        if (!item || !revisaoEstaAtiva(item) || !Core.ANSWERS.includes(answer)) return null;
        const before = structuredClone({ revisoesItems: appData.revisoesItems, cycleItems: appData.cycleItems });
        const now = Date.now(), current = intervalOf(item), answers = item.respostas || [], result = Core.next(current, answer, answers);
        const date = result.mastered ? '' : Core.level(window.KingReviewTrailCore.dueDate(today(), result.interval, dataProvaParaTrilha()), load(item.id), budget(), today());
        const weak = answer === 'facil' ? [] : [...new Set([...[].concat(forgot || []).filter(Boolean).map(text => String(text).trim().slice(0, 160)), ...(item.topicosFracos || [])])].slice(0, 5);
        const shared = { intervaloDias: result.interval, respostas: [...answers, answer].slice(-20), topicosFracos: weak, tempoGastoSeg: (Number(item.tempoGastoSeg) || 0) + Math.max(0, Math.round(seconds)) };
        item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: answer, em: now, dataAlvo: item.dataAlvo, segundos: Math.round(seconds), intervalo: current, proximo: result.interval }].slice(-20);
        item.atualizadoEm = now;
        const topic = topicOf(item), link = item.origem === 'trilha' ? encontrarAssuntoDaTrilha(item) : null, active = link && window.KingReviewTrailCore.active(link.topic);
        if (active && active.numero === Number(item.trilhaEtapa)) {
            const step = window.KingReviewTrailCore.adapt(link.topic, { weak: result.weak, mastered: result.mastered, date, interval: result.interval, today: today() });
            if (result.weak) Object.assign(item, shared, { status: 'fraco', prioridade: 'alta', dataAlvo: date });
            else {
                Object.assign(item, shared, { status: 'revisado', revisadoEm: now, dominadoEm: result.mastered ? now : null });
                if (step) { const mirror = sincronizarEspelhoTrilha(link.subject, link.topic); if (mirror && mirror !== item) Object.assign(mirror, shared, { tempoGastoSeg: 0 }); }
            }
        } else if (result.mastered) Object.assign(item, shared, { status: 'revisado', revisadoEm: now, dominadoEm: now, dataAlvo: '' });
        else Object.assign(item, shared, { status: result.weak ? 'fraco' : 'pendente', dataAlvo: date, ultimaRevisaoEm: today() });
        if (topic) {
            if (result.weak) topic.fraco = true; else if (answer === 'facil') delete topic.fraco;
            if (result.mastered) { topic.nivelDominio = 3; topic.concluido = true; }
        }
        if (!save()) { Object.assign(appData, before); return null; }
        if (result.mastered) B.celebrate();
        return { ...result, date };
    }
    function rateCard(id, rating) {
        const fc = Cards.ensure(appData), now = Date.now(), before = fc.states[id], card = fc.cards.find(item => item.id === id), deck = card && Cards.deckOf(appData, card);
        const state = Cards.review(before, rating, now, Cards.config(appData));
        fc.states[id] = state;
        fc.reviews.push({ id: UI.uid('review'), cardId: id, rating, at: now, topicId: deck?.topicId || undefined });
        fc.reviews = fc.reviews.slice(-5000);
        if (!save()) { fc.states[id] = before; fc.reviews.pop(); return null; }
        return state;
    }

    /* ---------- sessão em tela cheia ---------- */
    let run = null;
    function start({ kinds = null, all = false, list = null, title = 'Sessão do dia' } = {}) {
        const now = today(), queue = list || (kinds || all ? Core.order(entries().filter(entry => entry.due <= now && (!kinds || kinds.includes(entry.kind)))).slice(0, 60) : view().today);
        if (!queue.length) return showToast('Nada para revisar agora.');
        close();
        const node = document.createElement('div');
        node.className = 'qs-screen rv-screen'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.setAttribute('aria-label', title);
        document.body.append(node);
        document.documentElement.classList.add('tr-open');
        run = { node, queue, index: 0, title, focus: document.activeElement, done: 0, won: 0, weak: 0, mastered: 0 };
        node.addEventListener('click', click);
        document.addEventListener('keydown', escape);
        show();
    }
    const escape = event => { if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('.modal-overlay.active, dialog[open]')) close(); };
    function close() {
        if (!run) return;
        document.removeEventListener('keydown', escape);
        const { node, focus } = run;
        stopVoice(); node.remove(); run = null;
        document.documentElement.classList.remove('tr-open');
        focus?.focus?.();
        refresh();
    }
    const color = subject => subject ? window.KingMaterias.color(subject) : 'data-subject-color="outra" style="--c:var(--accent-color)"';
    const picture = (entry, size) => entry.topic ? window.KingMaterias.topicIcon(entry.subject, entry.topic, size) : entry.subject ? B.icon(entry.subject.subject, size) : B.picture('books', size);
    const exists = entry => entry.kind === 'review' ? reviewItem(entry) : entry.kind === 'error' ? window.KingErros.find(entry.id) : appData.flashcards.cards.some(card => card.id === entry.id);
    function show() {
        const r = run;
        // Item apagado no meio da sessão: pula só ele.
        while (r.queue[r.index] && !exists(r.queue[r.index])) r.index++;
        const entry = r.queue[r.index];
        if (!entry) return finish();
        r.card = { startedAt: Date.now(), checked: false, text: '', forgot: new Set(), flipped: false, rated: false, quick: null, quickAt: 0, right: 0 };
        draw(true);
        if (entry.kind === 'error') loadError(entry);
    }
    function frame(entry, body, foot, enter) {
        const r = run;
        r.node.innerHTML = `<header class="qs-top"><button type="button" class="qg-round" data-rv="quit" aria-label="Sair">${B.ph('x')}</button><div class="qs-progress"><i style="width:${r.index / r.queue.length * 100}%"></i></div><b>${r.index + 1}/${r.queue.length}</b></header>
            <article class="rv-card${enter ? ' enter' : ''}" ${color(entry.subject)}><header>${picture(entry, 64)}<div><small>${esc(entry.subject?.subject || '')}${entry.subject ? ' · ' : ''}${{ review: 'Conteúdo', error: 'Erro', card: 'Flashcard' }[entry.kind]}</small><h1>${esc(titleOf(entry))}</h1></div></header>${body}</article><footer class="qs-foot">${foot}</footer>`;
        B.hydrate(r.node);
        if (enter) r.node.scrollTop = 0;
    }
    function titleOf(entry) {
        if (entry.kind === 'review') return entry.item?.assunto || appData.revisoesItems.find(item => item.id === entry.id)?.assunto || entry.topic?.nome || '';
        if (entry.kind === 'error') { const item = window.KingErros.find(entry.id); return !item || item.assunto === Err.NO_TOPIC ? 'Refazer' : item.assunto; }
        const card = appData.flashcards.cards.find(item => item.id === entry.id), deck = card && Cards.deckOf(appData, card);
        return deck ? (deck.free ? 'Baralho livre' : deck.name) : 'Flashcard';
    }
    const grades = disabled => Core.ANSWERS.map(answer => `<button type="button" class="qg-btn rv-grade ${answer}" data-rv="rate" data-answer="${answer}"${disabled ? ' disabled' : ''}>${LABEL[answer]}</button>`).join('');
    function draw(enter = false) {
        const entry = run.queue[run.index];
        ({ review: drawReview, error: drawError, card: drawCard })[entry.kind](entry, enter);
    }

    /* Conteúdo: lembrar sem olhar, conferir, questões rápidas, avaliar. */
    const reviewItem = entry => entry.item || appData.revisoesItems.find(item => item.id === entry.id);
    function drawReview(entry, enter) {
        const c = run.card, item = reviewItem(entry), points = entry.topic ? Check.items(entry.topic) : [], weak = item?.topicosFracos || [];
        if (!item) return next();
        if (c.quick) return drawQuick(entry);
        const question = points.length > 1 && points.length <= 8 ? `Sem olhar: quais são os ${points.length} pontos deste conteúdo e o que cada um diz?` : 'Sem olhar: o que você lembra deste conteúdo?';
        const notes = [item.observacao, item.questao, entry.topic?.contexto].map(text => String(text || '').trim()).filter(Boolean);
        const caderno = entry.topic && window.KingCadernos ? `<button type="button" class="qg-btn light rv-caderno" data-rv="caderno">${B.ph('note-pencil')} ${window.KingCadernos.temCaderno(entry.subject, entry.topic) ? 'Abrir caderno' : 'Escrever no caderno'}</button>` : '';
        const body = `<p class="rv-ask">${question}</p>${caderno}${weak.length ? `<p class="rv-weak">${B.ph('warning')} Da última vez você esqueceu: ${esc(weak.join(', '))}</p>` : ''}
            ${c.checked ? `${c.text ? `<div class="rv-said">${esc(c.text)}</div>` : ''}<h2>Confira</h2>${points.length ? `<p class="qg-muted">Toque no que você esqueceu.</p><div class="rv-points">${points.map(point => `<button type="button" data-rv="forgot" data-name="${esc(point.nome)}" aria-pressed="${c.forgot.has(point.nome)}">${esc(point.nome)}</button>`).join('')}</div>` : ''}${notes.map(text => `<p class="rv-note">${esc(text)}</p>`).join('')}${item.imagem ? `<img class="rv-photo" data-photo="${esc(item.imagem.id)}" alt="Foto da revisão">` : ''}${points.length || notes.length || item.imagem ? '' : '<p class="qg-muted">Sem anotações. Confira no seu caderno.</p>'}${entry.topic ? `<button type="button" class="qg-btn light" data-rv="quick"${c.loading ? ' disabled' : ''}>${B.ph('lightning')} ${c.loading ? 'Buscando…' : '3 questões rápidas'}</button>` : ''}${c.quickAt ? `<p class="qs-gate${c.right * 2 >= c.quickAt ? '' : ' no'}">${c.right} de ${c.quickAt} certas</p>` : ''}`
            : `<div class="rv-write"><textarea class="qg-input" data-recall rows="6" maxlength="3000" aria-label="O que você lembra" placeholder="Escreva ou fale">${esc(c.text)}</textarea>${voice ? `<button type="button" class="qg-round" data-rv="voice" aria-pressed="${Boolean(listening)}" aria-label="Falar">${B.ph('microphone')}</button>` : ''}</div>`}
            ${entry.item ? '' : `<details class="rv-more"><summary>Mais</summary><div class="qg-row"><button type="button" class="qs-link" data-rv="later">Adiar 1 dia</button><button type="button" class="qs-link" data-rv="stop">Não revisar mais</button></div></details>`}`;
        frame(entry, body, c.checked ? grades() : `<button type="button" class="qg-btn" data-rv="check">Conferir</button>`, enter);
        const area = run.node.querySelector('[data-recall]');
        area?.addEventListener('input', () => { c.text = area.value; });
        if (enter) area?.focus({ preventScroll: true });
        const photo = run.node.querySelector('[data-photo]');
        if (photo) obterImagemRevisao(photo.dataset.photo).then(image => { photo.src = image.dataUrl; }).catch(() => photo.remove());
    }
    async function quick(entry) {
        const c = run.card, r = run;
        c.loading = true; draw();
        try {
            const pool = await window.KingTreino.poolFor([{ subject: entry.subject, topic: entry.topic, item: null }]);
            c.quick = window.KingTrainerCore.pick(pool, { answered: window.KingQuestoesBanco.banco().respondidas, count: 3 });
            if (!c.quick.length) { c.quick = null; showToast('Ainda não há questões deste conteúdo.'); }
        } catch (error) { c.quick = null; showToast(error.message || 'Não foi possível buscar questões agora.', true); }
        c.loading = false;
        if (run === r && r.card === c) draw();
    }
    function drawQuick(entry) {
        const c = run.card, question = c.quick[c.quickAt];
        frame(entry, '<div class="rv-question"></div>', '<button type="button" class="qg-btn" data-rv="quickNext" disabled>Próxima</button>', false);
        window.KingTreino.embed(run.node.querySelector('.rv-question'), question, { onDone: ok => { c.right += Number(ok); run.node.querySelector('[data-rv=quickNext]').disabled = false; } });
    }

    /* Erro: a mesma questão (Refazer) ou uma parecida (Parecida e Confirmação). */
    async function loadError(entry) {
        const r = run, c = r.card, item = window.KingErros.find(entry.id);
        if (!item) return next();
        c.loading = true; draw();
        try {
            const QB = window.KingQuestoesBanco;
            if (Err.step(item) > 0 || !item.questaoId) c.question = Err.step(item) > 0 ? (await window.KingErros.similar(item))[0] || null : null;
            c.similar = Boolean(c.question);
            if (!c.question && item.questaoId) c.question = (await QB.porIds([item.questaoId], { reportadas: true }))[0] || null;
        } catch { c.question = null; }
        c.loading = false;
        if (run === r && r.card === c) draw();
    }
    function drawError(entry, enter) {
        const c = run.card, item = window.KingErros.find(entry.id);
        if (!item) return next();
        const subject = window.KingErros.subjectOf(item), topic = window.KingErros.topicOf(item, subject), canMake = !c.similar && Err.step(item) > 0 && subject && topic && window.kingGemini;
        const stage = `<p class="rv-ask">${c.similar ? `${Err.STEPS[Err.step(item)]}: uma questão parecida com a que você errou.` : 'Refaça a questão que você errou.'}</p>${canMake && !c.rated ? `<button type="button" class="qs-link" data-rv="twin"${c.busy ? ' disabled' : ''}>${B.ph('sparkle')} ${c.busy ? 'Criando…' : 'Criar uma parecida com IA'}</button>` : ''}`;
        if (c.loading) return frame(entry, `${stage}<div class="qs-load"><i></i><i></i><i></i></div>`, '', enter);
        if (c.question) {
            frame(entry, `${stage}<div class="rv-question"></div><div data-after></div>`, `<button type="button" class="qs-link" data-rv="skip">Pular</button><button type="button" class="qg-btn" data-rv="next" disabled>Continuar</button>`, enter);
            window.KingTreino.embed(run.node.querySelector('.rv-question'), c.question, { onAnswer: (_, a) => { if (c.rated) return {}; c.rated = true; settle(item, a.ok); return { errorId: a.ok ? 0 : item.id }; }, onDone: () => { run.node.querySelector('[data-rv=next]').disabled = false; after(entry); } });
            return;
        }
        const images = item.imagens.filter(image => image.context !== 'rule');
        frame(entry, `${stage}${images.length ? `<div class="rv-images">${images.map(image => `<img data-error-image="${esc(image.id)}" alt="Questão">`).join('')}</div>` : ''}${item.questao ? `<div class="qs-stem"><p>${esc(item.questao)}</p></div>` : ''}${c.checked ? `<h2>Resposta certa</h2><p>${esc(item.respostaCorreta || 'Ainda não escrita.')}</p><div data-after></div>` : `<textarea class="qg-input" data-recall rows="4" maxlength="2000" aria-label="Sua resposta" placeholder="Resolva aqui ou no papel">${esc(c.text)}</textarea>`}`, c.rated ? '<button type="button" class="qg-btn" data-rv="next">Continuar</button>' : c.checked ? '<button type="button" class="qg-btn rv-grade esqueci" data-rv="self" data-ok="0">Errei</button><button type="button" class="qg-btn rv-grade facil" data-rv="self" data-ok="1">Acertei</button>' : '<button type="button" class="qs-link" data-rv="skip">Pular</button><button type="button" class="qg-btn" data-rv="check">Conferir</button>', enter);
        const area = run.node.querySelector('[data-recall]');
        area?.addEventListener('input', () => { c.text = area.value; });
        run.node.querySelectorAll('[data-error-image]').forEach(img => obterImagemCadernoErro(img.dataset.errorImage).then(image => { img.src = image.dataUrl; }).catch(() => img.replaceWith('A imagem não abriu. Verifique a internet.')));
        if (c.checked) after(entry);
    }
    function settle(item, ok) {
        const saved = window.KingErros.answer(item.id, ok);
        if (!saved) return;
        run.done++;
        if (Err.won(saved)) run.won++;
        if (!ok) run.weak++;
    }
    /* Depois de responder: a regra de uma frase, pedida se ainda não existe. */
    function after(entry) {
        const c = run.card, node = run.node.querySelector('[data-after]'), item = window.KingErros.find(entry.id);
        if (!node || !item) return;
        const needs = !item.regra || !item.respostaCorreta;
        node.innerHTML = `${item.regra ? `<p class="rv-rule">${B.ph('target')} ${esc(item.regra)}</p>` : ''}${c.rated ? `<p class="qg-muted">${Err.won(item) ? 'Erro superado.' : `Volta em ${Err.DAYS[Err.step(item)]} dias: ${Err.STEPS[Err.step(item)].toLowerCase()}.`}</p>` : ''}${needs ? `<form class="rv-rule-form">${item.respostaCorreta ? '' : `<label>Resposta certa<input class="qg-input" name="respostaCorreta" maxlength="900" value="${esc(item.sugestao?.resposta || '')}"></label>`}${item.regra ? '' : `<label>Regra de uma frase (opcional)<input class="qg-input" name="regra" maxlength="240" value="${esc(item.sugestao?.regra || '')}" placeholder="Ex.: contorno fechado: estacas = intervalos"></label>`}</form>` : ''}`;
    }
    function keepRule(entry) {
        const form = run.node.querySelector('.rv-rule-form');
        if (!form) return;
        const values = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, String(value).trim()]).filter(([, value]) => value));
        if (Object.keys(values).length) { const item = window.KingErros.find(entry.id); window.KingErros.patch(entry.id, { ...values, pendente: !(values.regra || item.regra) || !(values.respostaCorreta || item.respostaCorreta) }); }
    }
    async function twin(entry) {
        const c = run.card, r = run, item = window.KingErros.find(entry.id), subject = window.KingErros.subjectOf(item), topic = window.KingErros.topicOf(item, subject), QB = window.KingQuestoesBanco;
        c.busy = true; draw();
        try {
            const made = await QB.gerar({ subject, topic, count: 1, focus: [item.gatilho, item.regra, item.questao.slice(0, 120)].filter(Boolean) }), found = await QB.porIds(made.map(q => q.id));
            if (!found[0]) throw new Error('A IA não conseguiu criar agora.');
            c.question = found[0]; c.similar = true;
        } catch (error) { showToast(error.message || 'A IA não conseguiu criar agora.', true); }
        c.busy = false;
        if (run === r && r.card === c) draw();
    }

    function drawCard(entry, enter) {
        const c = run.card, card = appData.flashcards.cards.find(item => item.id === entry.id);
        if (!card) return next();
        const stubborn = Cards.stubborn(appData.flashcards.states[card.id]);
        frame(entry, `${stubborn ? `<p class="rv-weak">${B.ph('warning')} Cartão teimoso: você já errou ${appData.flashcards.states[card.id].misses} vezes. Dá para reescrever em Flashcards › Gerenciar.</p>` : ''}<button type="button" class="rv-flip${c.flipped ? ' back' : ''}" data-rv="flip"><small>${c.flipped ? 'Verso' : 'Frente'}</small><span>${esc(c.flipped ? card.back : card.front)}</span></button>`, c.flipped ? [['again', 'Errei', 'esqueci'], ['good', 'Acertei', 'esforco'], ['easy', 'Fácil', 'facil']].map(([g, label, tone]) => `<button type="button" class="qg-btn rv-grade ${tone}" data-rv="card" data-g="${g}">${label}</button>`).join('') : '<button type="button" class="qg-btn" data-rv="flip">Virar</button>', enter);
    }

    function next() { run.index++; show(); }
    function click(event) {
        const button = event.target.closest('[data-rv]'), r = run;
        if (!button || !r) return;
        const entry = r.queue[r.index], c = r.card, action = button.dataset.rv, seconds = () => Math.min(1800, (Date.now() - c.startedAt) / 1000);
        const actions = {
            quit: close, close, skip: next,
            check() { stopVoice(); c.checked = true; draw(); r.node.scrollTop = 0; },
            forgot() { const name = button.dataset.name; c.forgot.has(name) ? c.forgot.delete(name) : c.forgot.add(name); button.setAttribute('aria-pressed', String(c.forgot.has(name))); },
            voice: toggleVoice, quick: () => quick(entry), caderno: () => window.KingCadernos?.abrirSobre(entry.subject?.id, entry.topic?.id), twin: () => twin(entry),
            quickNext() { c.quickAt++; if (c.quickAt >= c.quick.length) c.quick = null; draw(); },
            flip() { c.flipped = true; draw(); },
            card() { const g = button.dataset.g; if (!rateCard(entry.id, g)) return; r.done++; if (g === 'again') r.weak++; next(); },
            self() { c.rated = true; settle(window.KingErros.find(entry.id), button.dataset.ok === '1'); draw(); },
            next() { keepRule(entry); next(); },
            later() { adiarRevisao(entry.id, 1); next(); },
            stop() { const snapshot = structuredClone({ revisoesItems: appData.revisoesItems, cycleItems: appData.cycleItems }); marcarRevisaoDominada(entry.id, true); mostrarDesfazer('Este conteúdo não volta mais.', () => { Object.assign(appData, snapshot); saveAppData(); refresh(); }); next(); },
            rate() {
                const answer = button.dataset.answer;
                {
                    if (entry.item && !appData.revisoesItems.includes(entry.item)) appData.revisoesItems.push(entry.item);
                    const result = rate(entry.item?.id || entry.id, answer, { seconds: seconds(), forgot: [...c.forgot] });
                    if (!result) return;
                    if (result.mastered) r.mastered++;
                }
                r.done++; if (answer === 'esqueci') r.weak++;
                next();
            }
        };
        actions[action]?.();
    }
    function finish() {
        const r = run, tomorrow = view().forecast[1], left = view();
        stopVoice(); r.ended = true;
        if (r.won) B.celebrate();
        if (!left.today.length && left.done.count && !(appData.queueClears || []).some(item => item.id === today())) { appData.queueClears = [...(appData.queueClears || []), { id: today() }].slice(-400); save(); }
        const facts = [[r.done, 'revisado', 'revisados', 'check-circle'], [r.won, 'erro superado', 'erros superados', 'trophy'], [r.mastered, 'conteúdo dominado', 'conteúdos dominados', 'star'], [r.weak, 'ficou fraco', 'ficaram fracos', 'warning']].filter(([n], i) => n || !i);
        r.node.innerHTML = `<header class="qs-top"><button type="button" class="qg-round" data-rv="close" aria-label="Fechar">${B.ph('x')}</button><div class="qs-progress"><i style="width:100%"></i></div></header><div class="rv-end"><h1>${r.done ? 'Sessão feita' : 'Nada revisado desta vez'}</h1><div class="rv-facts">${facts.map(([n, one, many, icon]) => `<div>${B.ph(icon)}<b class="qg-n">${n}</b><span>${n === 1 ? one : many}</span></div>`).join('')}</div><p>Amanhã: ${tomorrow.count ? `${plural(tomorrow.count, ...WORDS)}, cerca de ${tomorrow.minutes} min` : 'nada marcado'}</p><div class="qg-row">${left.today.length ? '<button type="button" class="qg-btn light" data-rv="again">Continuar</button>' : ''}<button type="button" class="qg-btn" data-rv="close">Concluir</button></div></div>`;
        B.hydrate(r.node);
        r.node.querySelector('[data-rv=again]')?.addEventListener('click', () => start());
    }

    /* Falar em vez de escrever. */
    const voice = window.SpeechRecognition || window.webkitSpeechRecognition;
    let listening = null;
    function stopVoice() { try { listening?.stop(); } catch { /* já parou */ } listening = null; }
    function toggleVoice() {
        const c = run.card, r = run;
        if (listening) { stopVoice(); return draw(); }
        listening = new voice(); listening.lang = 'pt-BR'; listening.continuous = true;
        const mine = listening;
        mine.onresult = event => { if (run !== r || r.card !== c) return; for (let i = event.resultIndex; i < event.results.length; i++) if (event.results[i].isFinal) c.text = `${c.text} ${event.results[i][0].transcript}`.trim().slice(0, 3000); const area = r.node.querySelector('[data-recall]'); if (area) area.value = c.text; };
        mine.onerror = () => showToast('O microfone não respondeu. Você pode escrever.', true);
        mine.onend = () => { if (listening === mine) listening = null; r.node.querySelector('[data-rv=voice]')?.setAttribute('aria-pressed', 'false'); };
        try { mine.start(); draw(); } catch { listening = null; }
    }

    /* ---------- tela Sessão do dia ---------- */
    function forecastHtml(data) {
        const max = Math.max(data.budget, ...data.forecast.map(day => day.minutes));
        return `<section class="rv-forecast"><h2>Próximos 7 dias</h2><div class="rv-days">${data.forecast.map((day, i) => `<div class="${day.over ? 'over' : ''}" title="${plural(day.count, ...WORDS)}, ${day.minutes} min"><b>${day.count}</b><span><i style="height:${day.minutes / max * 100}%"${day.count ? '' : ' hidden'}></i></span><small>${i ? new Date(`${day.date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') : 'hoje'}</small></div>`).join('')}</div>${data.forecast.some(day => day.over) ? `<p class="qg-muted">Em âmbar: mais de ${data.budget} min.</p>` : ''}</section>`;
    }
    /* Conteúdos marcados: adiar ou tirar sem precisar abrir a sessão. */
    const marked = () => appData.revisoesItems.filter(item => revisaoEstaAtiva(item) && item.dataAlvo).map(item => { const subject = subjectOf(item); return { item, subject, topic: topicOf(item, subject), due: dueOf(item) }; }).sort((a, b) => a.due.localeCompare(b.due));
    const when = due => { const days = Core.daysBetween(today(), due); return days < 0 ? `${plural(-days, 'dia', 'dias')} de atraso` : days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`; };
    let allMarked = false;
    function planHtml() {
        const list = marked(), shown = allMarked ? list : list.slice(0, 6);
        return list.length ? `<section class="rv-plan"><h2>Conteúdos marcados <span>${list.length}</span></h2>${shown.map(({ item, subject, topic, due }) => `<article ${color(subject)}>${picture({ subject, topic }, 36)}<span><b>${esc(item.assunto)}</b><small class="${due < today() ? 'late' : ''}">${esc(item.materia)} · ${when(due)}</small></span><button type="button" class="qg-round" data-rv-home="now" data-id="${item.id}" aria-label="Revisar ${esc(item.assunto)} agora" title="Revisar agora">${B.ph('play')}</button><button type="button" class="qg-round" data-rv-home="later" data-id="${item.id}" aria-label="Adiar ${esc(item.assunto)} 1 dia" title="Adiar 1 dia">${B.ph('clock')}</button><button type="button" class="qg-round" data-rv-home="out" data-id="${item.id}" aria-label="Tirar a revisão de ${esc(item.assunto)}" title="Tirar">${B.ph('trash')}</button></article>`).join('')}${list.length > 6 ? `<button type="button" class="qs-link" data-rv-home="all">${allMarked ? 'Mostrar menos' : `Ver os ${list.length}`}</button>` : ''}</section>` : '';
    }
    function removeReview(id) {
        const item = appData.revisoesItems.find(entry => Number(entry.id) === Number(id));
        if (!item) return;
        const topic = item.origem === 'trilha' ? encontrarAssuntoDaTrilha(item)?.topic : null, trail = topic?.trilha;
        const gone = appData.revisoesItems.filter(entry => entry === item || (topic && entry.origem === 'trilha' && revisaoEstaAtiva(entry) && String(entry.topicId) === String(topic.id))), ids = gone.map(entry => entry.id);
        if (topic) topic.trilha = null;
        appData.revisoesItems = appData.revisoesItems.filter(entry => !ids.includes(entry.id));
        save(); refresh();
        mostrarDesfazer('Revisão tirada.', () => {
            const now = topic && window.KingTopicCore.findById(appData, topic.id)?.topic, have = new Set(appData.revisoesItems.map(entry => entry.id));
            if (now && !now.trilha) now.trilha = trail;
            appData.revisoesItems.push(...gone.filter(entry => !have.has(entry.id)));
            save(); refresh();
        });
    }
    function render() {
        if (!document.getElementById('revisoes').classList.contains('active')) return;
        const data = view(), backlog = Core.backlog(log().reviewBacklogDays, today(), data.overdueMinutes, data.budget), counts = { review: 0, error: 0, card: 0 };
        log().reviewBacklogDays = backlog.days;
        data.today.forEach(entry => { counts[entry.kind]++; });
        const late = data.today.filter(entry => entry.due < today()).length;
        const clean = backlog.alert && !(log().reviewBoost?.until >= today()), friday = Core.friday(today());
        box.innerHTML = `<div class="rv-hero">${data.today.length ? `<div class="rv-stack">${data.today.slice(0, 4).map(entry => `<span ${color(entry.subject)}>${picture(entry, 46)}</span>`).join('')}</div><h1>${plural(data.today.length, 'cartão', 'cartões')}, cerca de ${data.minutes} min</h1><div class="qg-row rv-kinds">${[['review', 'brain', 'conteúdo', 'conteúdos'], ['error', 'arrow-counter-clockwise', 'erro', 'erros'], ['card', 'cards', 'flashcard', 'flashcards']].filter(([kind]) => counts[kind]).map(([kind, icon, one, many]) => `<span class="qg-pill">${B.ph(icon)} ${plural(counts[kind], one, many)}</span>`).join('')}${late ? `<span class="qg-pill bad">${plural(late, 'atrasado', 'atrasados')}</span>${data.overflow.length ? `<span class="qg-pill">${plural(data.overflow.length, 'fica', 'ficam')} para amanhã</span>` : ''}` : ''}</div><button type="button" class="qg-btn qs-go" data-rv-home="start">${B.ph('play')} Começar sessão</button>` : `<span class="rv-ok">${B.ph('check-circle')}</span><h1>${data.overflow.length ? 'Limite de hoje cumprido' : data.done.count ? 'Sessão de hoje feita' : 'Nada para revisar hoje'}</h1>${data.overflow.length ? `<p class="qg-muted">${plural(data.overflow.length, 'item fica', 'itens ficam')} para amanhã.</p><button type="button" class="qg-btn light" data-rv-home="more">Fazer mais ${data.budget} min</button>` : ''}`}</div>
            ${data.done.count ? `<p class="rv-done qg-muted">Hoje você já revisou ${plural(data.done.count, ...WORDS)}.</p>` : ''}
            ${clean ? `<section class="qs-resume"><div class="qg-sp"><b>As revisões acumularam por 3 dias</b><br><small>Sessão de limpeza: ${friday === today() ? 'hoje à tarde' : 'sexta à tarde'}, cerca de ${data.overdueMinutes} min.</small></div>${friday === today() ? '<button type="button" class="qg-btn" data-rv-home="clean">Começar limpeza</button>' : '<button type="button" class="qg-btn light" data-rv-home="schedule">Marcar na agenda</button>'}</section>` : ''}
            <div class="rv-cols"><div>${forecastHtml(data)}<div class="qg-row"><label class="rv-limit">Limite por dia <select class="qg-input" data-rv-limit>${UI.options([10, 15, 20, 25, 30, 40, 60].map(n => [n, `${n} min`]), Core.limit(log().reviewMinutes))}</select></label><button type="button" class="qs-link" data-rv-home="add">${B.ph('plus')} Revisar um conteúdo depois</button></div></div>${planHtml()}</div>`;
        B.hydrate(box);
    }
    function cleanEvent() {
        const date = Core.friday(today());
        if ((appData.agendamentoItems || []).some(item => item.date === date && /limpeza das revisões/i.test(item.title || ''))) return showToast('A sessão de limpeza já está na agenda.');
        const item = { id: Date.now(), title: 'Limpeza das revisões', date, time: '14:00', type: 'Estudo', description: '', duration: 60, completed: false };
        appData.agendamentoItems = [...(appData.agendamentoItems || []), item];
        saveAppData(); renderizarAgendamento(); atualizarIndicadoresNavegacao();
        mostrarDesfazer('Marcado para sexta às 14:00.', () => { appData.agendamentoItems = appData.agendamentoItems.filter(entry => entry.id !== item.id); saveAppData(); renderizarAgendamento(); });
    }
    box.addEventListener('click', event => {
        const button = event.target.closest('[data-rv-home]'), action = button?.dataset.rvHome, id = Number(button?.dataset.id);
        if (action === 'all') { allMarked = !allMarked; render(); }
        if (action === 'now') { const row = marked().find(entry => Number(entry.item.id) === id); if (row) start({ list: [{ kind: 'review', id, key: `review-${id}`, due: row.due, subject: row.subject, topic: row.topic, minutes: Core.MINUTES.review }], title: row.item.assunto }); }
        if (action === 'later') { adiarRevisao(id, 1); refresh(); }
        if (action === 'out') removeReview(id);
        if (action === 'start') start();
        if (action === 'clean') start({ all: true, title: 'Sessão de limpeza' });
        if (action === 'more') start({ list: Core.build(entries(), { today: today(), budget: budget() }).today, title: 'Mais revisões' });
        if (action === 'schedule') cleanEvent();
        if (action === 'add') abrirModalRevisao();
    });
    box.addEventListener('change', event => { if (event.target.matches('[data-rv-limit]')) { log().reviewMinutes = Core.limit(event.target.value); saveAppData(); render(); } });

    /* ---------- mapa da memória ---------- */
    const state = { filter: '' };
    const strength = topic => Memory.strength(topic, { reviews: appData.revisoesItems, history: appData.historyItems, cards: Cards?.contacts(appData) });
    /* Conteúdos com o mesmo nome na matéria viram um só: vale o de contato mais recente. */
    function mapRows() {
        return appData.cycleItems.map(subject => {
            const byName = new Map();
            for (const topic of subject.topicos || []) {
                const value = strength(topic);
                if (value === null) continue;
                const moment = Memory.last(topic, appData.revisoesItems, appData.historyItems, Cards?.contacts(appData)).moment, name = key(topic.nome);
                if (!(byName.get(name)?.moment >= moment)) byName.set(name, { topic, value, moment });
            }
            return { subject, topics: [...byName.values()].sort((a, b) => a.value - b.value) };
        }).filter(row => row.topics.length);
    }
    const ago = moment => { const days = Math.max(0, Math.floor((Date.now() - moment) / 86400000)); return days === 0 ? 'hoje' : days === 1 ? 'há 1 dia' : `há ${days} dias`; };
    function renderMap() {
        if (!mapBox || !document.getElementById('mapa-memoria').classList.contains('active')) return;
        const rows = mapRows(), all = rows.flatMap(row => row.topics), count = band => all.filter(row => Memory.band(row.value) === band).length;
        mapBox.innerHTML = `<h1>Mapa da memória</h1>${all.length ? `<p class="qg-muted rv-about">Quanto você ainda deve lembrar de cada conteúdo que já estudou. Cai com os dias e sobe quando você revisa. Toque para revisar agora.</p>` : ''}${all.length ? `<div class="qg-row rv-bands">${[['', 'Todos', all.length], ['esquecendo', 'Esquecendo', count('esquecendo')], ['esfriando', 'Esfriando', count('esfriando')], ['forte', 'Forte', count('forte')]].map(([id, label, n]) => `<button type="button" class="qg-pill${state.filter === id ? ' on' : ''}" data-band="${id}" aria-pressed="${state.filter === id}">${id ? `<i class="rv-dot ${id}"></i>` : ''}${label} ${n}</button>`).join('')}</div>
            ${rows.map(({ subject, topics }) => { const list = topics.filter(row => !state.filter || Memory.band(row.value) === state.filter); return list.length ? `<section class="rv-group" ${window.KingMaterias.color(subject)}><h2>${B.icon(subject.subject, 34)} ${esc(subject.subject)}</h2><div class="rv-map">${list.map(({ topic, value, moment }) => `<div class="rv-item"><button type="button" data-topic="${esc(topic.id)}" data-subject="${esc(subject.id)}">${window.KingMaterias.topicIcon(subject, topic, 40)}<span><b>${esc(topic.nome)}${window.KingCadernos?.temCaderno(subject, topic) ? `<i class="cad-tem" title="Tem caderno" aria-label="Tem caderno">${B.ph('note-pencil')}</i>` : ''}</b><span class="rv-force ${Memory.band(value)}" data-tip="${esc(topic.nome)}|${value}% lembrado, último estudo ${ago(moment)}"><i style="width:${value}%"></i></span><small>Último estudo ${ago(moment)}</small></span><strong>${value}%</strong></button>${window.KingCadernos ? `<button type="button" class="rv-cad" data-cad-sub="${esc(subject.id)}" data-cad-top="${esc(topic.id)}" aria-label="Abrir caderno de ${esc(topic.nome)}" title="Abrir caderno">${B.ph('note-pencil')}</button>` : ''}<button type="button" class="rv-out" data-out="${esc(topic.id)}" data-subject="${esc(subject.id)}" aria-label="Tirar ${esc(topic.nome)} do mapa" title="Tirar do mapa">${B.ph('x')}</button></div>`).join('')}</div></section>` : ''; }).join('')}` : '<p class="qg-muted">Nenhum conteúdo estudado ainda. Cada um aparece aqui depois da primeira sessão ou revisão.</p>'}${forecastHtml(view())}`;
        B.hydrate(mapBox);
    }
    /* Minissessão de um conteúdo: usa a revisão marcada ou cria uma na hora. */
    function mini(subjectId, topicId) {
        const { subject, topic } = window.KingMaterias.find(subjectId, topicId);
        if (!topic) return;
        const active = appData.revisoesItems.find(item => revisaoEstaAtiva(item) && String(item.topicId || '') === String(topic.id)) || appData.revisoesItems.find(item => revisaoEstaAtiva(item) && key(item.assunto) === key(topic.nome) && subjectOf(item) === subject);
        const item = active || normalizarItemRevisao({ id: Date.now(), materia: subject.subject, materiaIds: [subject.id], assunto: topic.nome, topicId: topic.id, motivos: ['reforcar'], origem: 'mapa', dataEstudo: today(), dataAlvo: today(), status: 'pendente', criadoEm: Date.now() });
        start({ list: [{ kind: 'review', id: item.id, key: `review-${item.id}`, due: today(), subject, topic, minutes: Core.MINUTES.review, ...(active ? {} : { item }) }], title: topic.nome });
    }
    /* "Revisei" no Caderno de Revisão: conta como revisão do conteúdo (usa a marcada ou cria uma). */
    function rateTopic(subjectId, topicId, answer) {
        const { subject, topic } = window.KingMaterias.find(subjectId, topicId);
        if (!topic) return null;
        let item = appData.revisoesItems.find(entry => revisaoEstaAtiva(entry) && String(entry.topicId || '') === String(topic.id)) || appData.revisoesItems.find(entry => revisaoEstaAtiva(entry) && key(entry.assunto) === key(topic.nome) && subjectOf(entry) === subject);
        const created = !item;
        if (created) { item = normalizarItemRevisao({ id: Date.now(), materia: subject.subject, materiaIds: [subject.id], assunto: topic.nome, topicId: topic.id, motivos: ['reforcar'], origem: 'caderno', dataEstudo: today(), dataAlvo: today(), status: 'pendente', criadoEm: Date.now() }); appData.revisoesItems.push(item); }
        const result = rate(item.id, answer);
        if (!result && created) appData.revisoesItems = appData.revisoesItems.filter(entry => entry !== item);
        if (result) refresh();
        return result;
    }
    function startError(id) {
        const item = window.KingErros.find(id);
        if (!item) return;
        if (Err.won(item)) return showToast('Este erro já foi superado. Toque em Reabrir para voltar ao ciclo.');
        const subject = window.KingErros.subjectOf(item);
        start({ list: [{ kind: 'error', id: item.id, key: `error-${item.id}`, due: today(), subject, topic: window.KingErros.topicOf(item, subject), minutes: Core.MINUTES.error }], title: 'Refazer erro' });
    }
    function leaveMap(subjectId, topicId) {
        const { subject, topic } = window.KingMaterias.find(subjectId, topicId);
        if (!topic) return;
        // Os de mesmo nome saem juntos, para um repetido não ocupar o lugar.
        const same = subject.topicos.filter(other => key(other.nome) === key(topic.nome)), before = same.map(other => other.foraDoMapa), now = Date.now();
        same.forEach(other => { other.foraDoMapa = now; });
        saveAppData(); refresh();
        mostrarDesfazer('Tirado do mapa. Volta quando você estudar de novo.', () => { same.forEach((other, i) => { if (before[i]) other.foraDoMapa = before[i]; else delete other.foraDoMapa; }); saveAppData(); refresh(); });
    }
    mapBox?.addEventListener('click', event => {
        const cad = event.target.closest('[data-cad-top]');
        if (cad) return window.KingCadernos?.abrirConteudo(cad.dataset.cadSub, cad.dataset.cadTop);
        const out = event.target.closest('[data-out]');
        if (out) return leaveMap(out.dataset.subject, out.dataset.out);
        const band = event.target.closest('[data-band]'), row = event.target.closest('[data-topic]');
        if (band) { state.filter = band.dataset.band; renderMap(); }
        if (row) mini(row.dataset.subject, row.dataset.topic);
    });
    function refresh() { render(); renderMap(); window.KingErros?.render(); window.KingMaterias?.render(); window.KingHoje?.render?.(); atualizarIndicadoresNavegacao(); }
    window.addEventListener('king-master-section', event => { if (event.detail === 'revisoes') render(); if (event.detail === 'mapa-memoria') renderMap(); });
    window.addEventListener('king-master-data-changed', () => { if (!run) { render(); renderMap(); } });
    window.KingRevisoes = { dueOf, render, renderMap, view, rate, rateTopic, start, startError, mini, strength, mapRows };
    render(); renderMap();
})();
