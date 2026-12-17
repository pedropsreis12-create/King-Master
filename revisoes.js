/* Revisões: a fila "Revisões de hoje" (só conteúdos) e o Mapa da memória. Erros e flashcards ficam nas abas deles. */
(() => {
    const Core = window.KingRevisoesCore, Err = window.KingErrosCore, Memory = window.KingMemoriaCore, Check = window.KingChecklistCore, Cards = window.KingFlashcardsCore, UI = window.KingUI, B = window.KingBase;
    const box = document.getElementById('revisoesRoot'), mapBox = document.getElementById('mapaRoot');
    if (!Core || !UI || !box) return;
    const { esc } = UI, LABEL = { esqueci: 'Esqueci', esforco: 'Lembrei com esforço', facil: 'Lembrei fácil' }, WORDS = ['item', 'itens'];
    const log = () => appData.studyLogging, today = () => dataLocalISO(), plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const key = text => normalizarRevisaoTexto(text);
    /* Agenda de revisão: dias da semana e minutos de cada um. Sem agenda salva, todo dia com o limite (como antes). */
    const agendaOn = () => Boolean(log().reviewAgenda?.dias);
    const week = () => Core.agenda(log().reviewAgenda, log().reviewMinutes);
    const extra = () => { const value = log().reviewAgenda?.extra; return value && typeof value === 'object' ? value : {}; };
    function budget() {
        const boost = log().reviewBoost;
        if (boost?.until >= today() && boost.minutes) return Core.limit(boost.minutes);
        return agendaOn() ? Core.dayLimit(today(), week(), extra()) : Core.limit(log().reviewMinutes);
    }

    /* ---------- o que vence ---------- */
    const trailOf = item => item.origem === 'trilha' ? encontrarAssuntoDaTrilha(item)?.topic?.trilha : null;
    function intervalOf(item) {
        if (Number(item.intervaloDias) > 0) return Number(item.intervaloDias);
        const planned = Number(trailOf(item)?.intervalos?.[Number(item.trilhaEtapa) - 1]) || (item.dataAlvo && item.dataEstudo ? Core.daysBetween(item.dataEstudo, item.dataAlvo) : 0);
        return Math.max(Core.legacy(item) ? Core.LEGACY_FIRST : Core.FIRST_INTERVAL, planned || 0);
    }
    /* A revisão de 24h do formato antigo (criada antes de dez/2026) continua em 7 dias; as novas vêm em 1 dia. */
    function dueOf(item) {
        if (item.dataManual) return item.dataAlvo;
        if (item.status === 'fraco' || item.respostas?.length || !item.dataAlvo) return item.dataAlvo;
        // Data escolhida pelo aluno vale sempre.
        if ((item.historicoRevisoes || []).some(entry => ['adiada', 'reagendada'].includes(entry.acao))) return item.dataAlvo;
        const trail = trailOf(item), first = trail ? Number(item.trilhaEtapa) === 1 && Number(trail.intervalos?.[0]) === 1 : /^sessao/.test(item.origem || '') && Core.daysBetween(item.dataEstudo, item.dataAlvo) === 1;
        return first && Core.legacy(item) ? Core.addDays(item.dataEstudo, Core.LEGACY_FIRST) : item.dataAlvo;
    }
    const subjectOf = item => appData.cycleItems.find(subject => String(subject.id) === String(item.materiaIds?.[0])) || appData.cycleItems.find(subject => key(subject.subject) === key(item.materia)) || null;
    const topicOf = (item, subject = subjectOf(item)) => { const all = subject?.topicos || []; return all.find(topic => String(topic.id) === String(item.topicId || '')) || all.find(topic => key(topic.nome) === key(item.assunto)) || null; };
    const weightOf = (subject, name) => Number(/matem|natureza|f[ií]sica|qu[ií]mica|biologia/i.test(`${subject?.area || ''} ${subject?.subject || name || ''}`));
    /* Conteúdo com questões no banco leva as 3 etapas: mais minutos por conteúdo, menos conteúdos por dia. */
    const noBank = new Set();
    const quizSize = () => Core.questionCount(budget());
    const quizMinutes = topic => topic && Check?.banks(topic).length && !noBank.has(String(topic.id)) ? Core.quizMinutes(quizSize()) : 0;
    const accuracy = topic => Number(topic?.questoes) > 0 ? (Number(topic.acertos) || 0) / Number(topic.questoes) : .5;
    /* A fila de hoje tem só conteúdos. Erros e flashcards (all) entram só quando pedidos pelas abas deles. */
    function entries({ all = false } = {}) {
        const list = [], now = today();
        const add = (kind, id, due, subject, name, topic) => list.push({ kind, id, key: `${kind}-${id}`, due, subject, topic, weight: weightOf(subject, name), performance: accuracy(topic), minutes: Core.MINUTES[kind] });
        for (const item of appData.revisoesItems) if (revisaoEstaAtiva(item) && item.dataAlvo) { const subject = subjectOf(item); add('review', item.id, dueOf(item), subject, item.materia, topicOf(item, subject)); if (!item.respostas?.length && intervalOf(item) === 1) list.at(-1).minutes = Core.FLASH_MINUTES; list.at(-1).minutes = quizMinutes(list.at(-1).topic) || list.at(-1).minutes; if (item.dataManual) list.at(-1).manual = true; }
        if (!all) return list;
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
        // Só conteúdos contam no limite do dia. "Revisei por fora" não gasta minutos do limite.
        const graded = appData.revisoesItems.flatMap(item => (item.historicoRevisoes || []).filter(entry => Core.ANSWERS.includes(entry.acao) && isToday(entry.em)));
        return { count: graded.length, minutes: graded.filter(entry => !entry.via).reduce((n, entry) => n + (Number(entry.minutos) || Core.MINUTES.review), 0) };
    }
    /* Atrasada há mais de 3 dias: vai sozinha para o próximo dia com vaga, com um aviso só. */
    const capOf = date => agendaOn() ? Core.dayLimit(date, week(), extra()) : Core.limit(log().reviewMinutes);
    let catching = false;
    function autoCatchUp() {
        if (catching || document.documentElement.classList.contains('auth-pending') || window.KingAbertura?.aguardandoNuvem) return;
        catching = true;
        try {
            const now = today(), changes = Core.catchUp(entries(), { today: now, capOf, spent: spent().minutes });
            let moved = 0;
            for (const change of changes) {
                const item = appData.revisoesItems.find(entry => Number(entry.id) === Number(change.id));
                if (!item || item.dataManual || !revisaoEstaAtiva(item)) continue;
                item.dataAlvo = change.to; item.atualizadoEm = Date.now(); moved++;
                item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: 'reagendada', via: 'atraso', em: Date.now(), dataAlvo: change.to }].slice(-20);
                if (item.origem === 'trilha') window.KingReviewTrailCore?.reschedule(encontrarAssuntoDaTrilha(item)?.topic, change.to);
            }
            if (!moved) return;
            const last = log().reviewCatchUp, again = last?.dia === now;
            log().reviewCatchUp = { dia: now, n: (again ? Number(last.n) || 0 : 0) + moved };
            save();
            // Um aviso só por dia.
            if (!again) showToast(`${plural(moved, 'revisão atrasada foi', 'revisões atrasadas foram')} para os próximos dias com vaga.`);
        } finally { catching = false; }
    }
    function view() {
        autoCatchUp();
        const all = entries(), done = spent(), options = { today: today(), budget: budget(), spent: done.minutes };
        if (!agendaOn()) return { budget: options.budget, done, doneToday: done.count, ...Core.build(all, options), forecast: Core.forecast(all, options) };
        // Com agenda: o que cai num dia sem revisão (ou passa dos minutos dele) vai para o próximo dia marcado.
        const plan = { today: options.today, week: week(), extra: extra(), spent: done.minutes }, placed = Core.place(all, { ...plan, fit: true }).dates;
        const moved = all.map(entry => { const date = placed.get(entry.key); return date && date > (entry.due < options.today ? options.today : entry.due) ? { ...entry, due: date } : entry; });
        return { budget: options.budget, agenda: true, done, doneToday: done.count, next: Core.nextDay(options.today, plan.week, plan.extra, false), ...Core.build(moved, options), forecast: Core.week7(all, plan) };
    }

    /* ---------- avaliar ---------- */
    function load(exceptId) {
        const out = {};
        for (const entry of entries()) if (!(entry.kind === 'review' && entry.id === exceptId)) out[entry.due] = (out[entry.due] || 0) + entry.minutes;
        return out;
    }
    const save = () => { try { saveAppData(); return true; } catch { showToast('Não foi possível salvar a revisão. Tente de novo.', true); return false; } };
    /* Datas suas criadas só no calendário e ainda sem revisão feita. */
    const placeholder = item => Boolean(item.dataManual) && item.origem === 'agenda-manual' && !item.respostas?.length && !Core.lastGrade(item);
    const sameTopic = (item, base) => base.topicId && item.topicId ? String(item.topicId) === String(base.topicId) : key(item.assunto) === key(base.assunto) && String(item.materiaIds?.[0] || item.materia) === String(base.materiaIds?.[0] || base.materia);
    const nextPlanned = item => appData.revisoesItems.filter(other => other !== item && revisaoEstaAtiva(other) && placeholder(other) && sameTopic(other, item) && other.dataAlvo > today()).sort((a, b) => a.dataAlvo.localeCompare(b.dataAlvo))[0] || null;
    /* Quem trava esta revisão: ela mesma ou, numa data sua que ainda não chegou, a revisão do conteúdo que já tem nota. */
    function lockedBy(item) {
        if (Core.locked(item, dueOf(item), today())) return item;
        if (!placeholder(item) || dueOf(item) <= today()) return null;
        return appData.revisoesItems.find(other => other !== item && revisaoEstaAtiva(other) && sameTopic(other, item) && Core.locked(other, dueOf(other), today())) || null;
    }
    /* A revisão a fazer de um conteúdo: a de data mais próxima. */
    const activeOf = (subject, topic) => {
        const list = appData.revisoesItems.filter(item => revisaoEstaAtiva(item) && String(item.topicId || '') === String(topic.id)), pick = list.length ? list : appData.revisoesItems.filter(item => revisaoEstaAtiva(item) && key(item.assunto) === key(topic.nome) && subjectOf(item) === subject);
        return [...pick].sort((a, b) => String(dueOf(a) || '9').localeCompare(String(dueOf(b) || '9')))[0] || null;
    };
    function rate(id, answer, { seconds = 0, forgot = [], quiz = [], minutes = 0, via = '' } = {}) {
        const item = appData.revisoesItems.find(entry => Number(entry.id) === Number(id));
        if (!item || !revisaoEstaAtiva(item) || !Core.ANSWERS.includes(answer)) return null;
        // Nota dada não se troca: até a próxima data a revisão é só leitura.
        if (lockedBy(item)) return null;
        const before = structuredClone({ revisoesItems: appData.revisoesItems, cycleItems: appData.cycleItems });
        const now = Date.now(), current = intervalOf(item), answers = item.respostas || [], result = Core.next(current, answer, answers);
        let date = result.mastered ? '' : Core.level(window.KingReviewTrailCore.dueDate(today(), result.interval, dataProvaParaTrilha()), load(item.id), budget(), today());
        if (date && agendaOn()) date = Core.nextDay(date, week(), extra()) || date;
        // O ajuste manual vence: havendo uma data sua mais à frente, é nela que o conteúdo volta.
        const planned = nextPlanned(item), automatic = { dataAutomatica: date || Core.addDays(today(), result.interval), intervaloAutomatico: result.interval };
        if (planned) { date = planned.dataAlvo; Object.assign(result, { interval: Core.daysBetween(today(), date), mastered: false }); }
        const weak = answer === 'facil' ? [] : [...new Set([...[].concat(forgot || []).filter(Boolean).map(text => String(text).trim().slice(0, 160)), ...(item.topicosFracos || [])])].slice(0, 5);
        const shared = { intervaloDias: result.interval, respostas: [...answers, answer].slice(-20), topicosFracos: weak, tempoGastoSeg: (Number(item.tempoGastoSeg) || 0) + Math.max(0, Math.round(seconds)) };
        item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: answer, em: now, dataAlvo: item.dataAlvo, segundos: Math.round(seconds), intervalo: current, proximo: result.interval, ...(via ? { via } : {}), ...(minutes ? { minutos: minutes } : {}), ...(quiz.length ? { questoes: quiz.length, acertos: quiz.filter(entry => entry.ok).length } : {}) }].slice(-20);
        item.atualizadoEm = now;
        delete item.dataManual; delete item.dataAutomatica; delete item.intervaloAutomatico;
        let nextItem = item;
        const topic = topicOf(item), link = item.origem === 'trilha' ? encontrarAssuntoDaTrilha(item) : null, active = link && window.KingReviewTrailCore.active(link.topic);
        if (active && active.numero === Number(item.trilhaEtapa)) {
            const step = window.KingReviewTrailCore.adapt(link.topic, { weak: result.weak, mastered: result.mastered, date, interval: result.interval, today: today() });
            if (result.weak) Object.assign(item, shared, { status: 'fraco', prioridade: 'alta', dataAlvo: date });
            else {
                Object.assign(item, shared, { status: 'revisado', revisadoEm: now, dominadoEm: result.mastered ? now : null });
                if (step) { const mirror = sincronizarEspelhoTrilha(link.subject, link.topic); if (mirror && mirror !== item) { Object.assign(mirror, shared, { tempoGastoSeg: 0 }); nextItem = mirror; } }
            }
        } else if (result.mastered) Object.assign(item, shared, { status: 'revisado', revisadoEm: now, dominadoEm: now, dataAlvo: '' });
        else Object.assign(item, shared, { status: result.weak ? 'fraco' : 'pendente', dataAlvo: date, ultimaRevisaoEm: today() });
        if (planned && revisaoEstaAtiva(nextItem)) {
            Object.assign(nextItem, automatic, { dataManual: true });
            appData.revisoesItems = appData.revisoesItems.filter(entry => entry !== planned);
        }
        const ready = Core.registerQuiz(topic, quiz, now);
        if (topic) {
            if (result.weak) topic.fraco = true; else if (answer === 'facil') delete topic.fraco;
            if (result.mastered) { topic.nivelDominio = 3; topic.concluido = true; }
        }
        if (!save()) { Object.assign(appData, before); return null; }
        if (result.mastered || ready === 'ganhou') B.celebrate();
        return { ...result, date, ready, manual: Boolean(planned) };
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
    function start({ kinds = null, all = false, list = null, title = 'Revisões de hoje' } = {}) {
        const now = today(), queue = list || (kinds || all ? Core.order(entries({ all: true }).filter(entry => entry.due <= now && (!kinds || kinds.includes(entry.kind)))).slice(0, 60) : view().today);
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
        clearInterval(run.clock);
        stopVoice(); node.remove(); run = null;
        document.documentElement.classList.remove('tr-open');
        focus?.focus?.();
        refresh();
    }
    const manualTag = `<span class="rv-tag-manual" title="Data escolhida por você: o site não muda">${B.ph('hand-palm')} manual</span>`;
    const color = subject => subject ? window.KingMaterias.color(subject) : 'data-subject-color="outra" style="--c:var(--accent-color)"';
    const picture = (entry, size) => entry.topic ? window.KingMaterias.topicIcon(entry.subject, entry.topic, size) : entry.subject ? B.icon(entry.subject.subject, size) : B.picture('books', size);
    const exists = entry => entry.kind === 'review' ? reviewItem(entry) : entry.kind === 'error' ? window.KingErros.find(entry.id) : appData.flashcards.cards.some(card => card.id === entry.id);
    function show() {
        const r = run;
        // Item apagado no meio da sessão: pula só ele.
        while (r.queue[r.index] && !exists(r.queue[r.index])) r.index++;
        const entry = r.queue[r.index];
        if (!entry) return finish();
        r.card = { startedAt: Date.now(), checked: false, text: '', forgot: new Set(), flipped: false, rated: false, quick: null, quickAt: 0, right: 0, source: '', graded: '' };
        if (entry.kind === 'review') {
            const item = reviewItem(entry);
            r.card.lockedBy = item ? lockedBy(item) : null;
            r.card.locked = Boolean(r.card.lockedBy);
            return prepare(entry);
        }
        draw(true);
        if (entry.kind === 'error') loadError(entry);
    }
    function frame(entry, body, foot, enter) {
        const r = run;
        r.node.innerHTML = `<header class="qs-top"><button type="button" class="qg-round" data-rv="quit" aria-label="Sair">${B.ph('x')}</button><div class="qs-progress"><i style="width:${r.index / r.queue.length * 100}%"></i></div><b>${r.index + 1}/${r.queue.length}</b></header>
            <article class="rv-card${enter ? ' enter' : ''}" ${color(entry.subject)}><header>${picture(entry, 64)}<div><small>${esc(entry.subject?.subject || '')}${entry.subject ? ' · ' : ''}${{ review: 'Conteúdo', error: 'Erro', card: 'Flashcard' }[entry.kind]}${entry.kind === 'review' && reviewItem(entry)?.dataManual ? ` ${manualTag}` : ''}</small><h1>${esc(titleOf(entry))}</h1></div></header>${body}</article><footer class="qs-foot">${foot}</footer>`;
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

    /* Conteúdo em 3 etapas: De cabeça (2 min), Questões (5 a 8 do banco, ENEM primeiro; depois as perguntas do caderno) e Conferir.
       Sem questões no banco: perguntas do caderno; sem caderno, 3 perguntas curtas da IA (guardadas para não gerar de novo). */
    const reviewItem = entry => entry.item || appData.revisoesItems.find(item => item.id === entry.id);
    const Cad = () => window.KingCadernosCore;
    const isEnem = q => q.fonte === 'enem' || q.fonte === 'enemp' || /^ENEM\b/.test(String(q.prova || ''));
    function iaStore() {
        if (!appData.revisaoPerguntasIa || typeof appData.revisaoPerguntasIa !== 'object' || Array.isArray(appData.revisaoPerguntasIa)) appData.revisaoPerguntasIa = {};
        return appData.revisaoPerguntasIa;
    }
    function cadernoQuestions(topic, textos = null) {
        if (!topic || !Cad()) return null;
        const notas = textos || Cad().ensure(appData).notas.filter(nota => String(nota.topicId) === String(topic.id)), perguntas = [], respostas = [];
        for (const nota of notas) {
            const lido = Cad().perguntasRevisao(nota.texto);
            for (const p of lido.perguntas) if (!perguntas.includes(p)) perguntas.push(p);
            if (lido.resposta) respostas.push(notas.length > 1 && nota.titulo ? `## ${nota.titulo}\n\n${lido.resposta}` : lido.resposta);
        }
        return perguntas.length ? { source: 'caderno', perguntas: perguntas.slice(0, 8).map(p => ({ p })), resposta: respostas.join('\n\n') } : null;
    }
    function savedIa(topic) { const saved = topic && iaStore()[topic.id]; return saved?.itens?.length ? { source: 'ia', perguntas: saved.itens } : null; }
    /* ENEM, vestibulares, as outras provas e, por último, as criadas pela IA. */
    const rankOf = q => isEnem(q) ? 0 : { vest: 1, militar: 2, imp: 2, ia: 3 }[window.KingQuestoesBanco?.origemDe?.(q)] ?? 1;
    async function bankQuestions(entry) {
        if (!entry.topic || !window.KingTreino?.poolFor) return [];
        const pool = await window.KingTreino.poolFor([{ subject: entry.subject, topic: entry.topic, item: null }]), answered = window.KingQuestoesBanco?.banco().respondidas || {};
        noBank[pool.length ? 'delete' : 'add'](String(entry.topic.id));
        return Core.pickQuestions(pool, { count: quizSize(), answered, log: entry.topic.revisoesQuestoes || [], rankOf }).map(q => ({ q, nova: !answered[q.id] }));
    }
    async function prepare(entry) {
        const r = run, c = r.card, item = reviewItem(entry);
        if (!item) return;
        if (c.locked) { Object.assign(c, cadernoQuestions(entry.topic) || savedIa(entry.topic) || { source: 'nada' }); return draw(true); }
        Object.assign(c, { stage: 'recall', quick: [], answers: [], textos: [], extra: '', ready: false });
        draw(true);
        // Enquanto você escreve de cabeça, as questões vão chegando.
        try { c.quick = await bankQuestions(entry); } catch { /* sem banco agora: caderno e IA */ }
        try { c.textos = entry.topic && await window.KingCadernos?.textosDoConteudo?.(entry.subject?.id, entry.topic.id) || []; } catch { /* sem caderno agora */ }
        const own = cadernoQuestions(entry.topic, c.textos.length ? c.textos : null);
        if (own) Object.assign(c, own);
        else if (c.quick.length) c.source = 'banco';
        else if (entry.topic) {
            const saved = savedIa(entry.topic);
            if (saved) Object.assign(c, saved);
            else try {
                await window.kingGeminiReady;
                if (!window.kingGemini?.perguntasRevisao) throw new Error('A IA não está disponível agora.');
                const itens = await window.kingGemini.perguntasRevisao({ subject: entry.subject?.subject || item.materia, topic: entry.topic.nome, itens: (Check?.items(entry.topic) || []).map(point => point.nome) });
                iaStore()[entry.topic.id] = { em: Date.now(), itens };
                save();
                Object.assign(c, { source: 'ia', perguntas: itens });
            } catch (error) { c.iaError = error.message || 'A IA não respondeu agora.'; }
        }
        if (!c.source) c.source = 'nada';
        c.ready = true;
        if (run === r && r.card === c && c.stage !== 'recall') draw();
    }
    const questionsHtml = (list, open) => `<ol class="rv-qs">${list.map(({ p, r }) => `<li><b>${esc(p)}</b>${open && r ? `<p>${esc(r)}</p>` : ''}</li>`).join('')}</ol>`;
    const answerHtml = md => md && Cad() ? `<div class="rv-answer markdown-cad">${Cad().render(md).html}</div>` : '';
    const STAGES = [['recall', 'De cabeça'], ['questions', 'Questões'], ['check', 'Conferir']];
    const stepper = stage => { const at = STAGES.findIndex(([id]) => id === stage); return `<ol class="rv-steps" aria-label="Etapas da revisão">${STAGES.map(([, label], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}><i>${i < at ? B.ph('check') : i + 1}</i><span>${label}</span></li>`).join('')}</ol>`; };
    const quizOf = c => { const right = c.answers?.filter(answer => answer.ok).length || 0, total = c.answers?.length || 0; return { right, total, pct: total ? Math.round(right / total * 100) : 0 }; };
    const writeHtml = (value, label, placeholder) => `<div class="rv-write"><textarea class="qg-input" data-recall rows="6" maxlength="3000" aria-label="${label}" placeholder="${placeholder}">${esc(value)}</textarea>${voice ? `<button type="button" class="qg-round" data-rv="voice" aria-pressed="${Boolean(listening)}" aria-label="Falar">${B.ph('microphone')}</button>` : ''}</div>`;
    // Onde o texto escrito (ou falado) é guardado em cada etapa.
    const fieldOf = c => c.stage === 'questions' ? 'extra' : 'text';
    function wireWrite(enter) {
        const c = run.card, area = run.node.querySelector('[data-recall]');
        area?.addEventListener('input', () => { c[fieldOf(c)] = area.value; });
        if (enter) area?.focus({ preventScroll: true });
    }
    function drawReview(entry, enter) {
        const c = run.card, item = reviewItem(entry), weak = item?.topicosFracos || [];
        if (!item) return next();
        clearInterval(run.clock);
        const caderno = entry.topic && window.KingCadernos ? `<button type="button" class="qg-btn light rv-caderno" data-rv="caderno">${B.ph('note-pencil')} ${window.KingCadernos.temCaderno(entry.subject, entry.topic) ? 'Abrir caderno' : 'Escrever no caderno'}</button>` : '';
        const notes = [item.observacao, item.questao, entry.topic?.contexto].map(text => String(text || '').trim()).filter(Boolean);
        const extras = `${notes.map(text => `<p class="rv-note">${esc(text)}</p>`).join('')}${item.imagem ? `<img class="rv-photo" data-photo="${esc(item.imagem.id)}" alt="Foto da revisão">` : ''}`;
        const graded = c.graded ? { answer: c.graded, date: c.result?.date } : c.locked ? { answer: Core.lastGrade(c.lockedBy).answer, date: dueOf(item) } : null;
        if (graded) {
            const quiz = quizOf(c), streak = Core.readyStreak(entry.topic?.revisoesQuestoes), seal = c.result?.ready;
            const head = `${seal === 'ganhou' ? `<p class="rv-seal win">${B.ph('trophy')} <span><b>Pronto!</b> Você acertou ${Core.READY.WIN}% ou mais em questões novas em 2 revisões seguidas. O conteúdo ganhou o selo.</span></p>` : seal === 'perdeu' ? `<p class="rv-seal lose">${B.ph('warning')} <span>O selo <b>Pronto</b> saiu: o acerto ficou abaixo de ${Core.READY.LOSE}%. Ele volta com 2 revisões boas seguidas.</span></p>` : ''}<p class="rv-graded ${graded.answer}">${B.ph('check-circle')} <span>${c.locked ? 'Você já revisou este conteúdo. ' : ''}Nota gravada: <b>${LABEL[graded.answer]}</b>${quiz.total && c.graded ? ` (${quiz.right} de ${quiz.total} certas)` : ''}.</span></p><p class="qg-muted">${graded.date ? `Próxima revisão: ${UI.br(graded.date)}${c.result?.manual || (c.locked && item.dataManual) ? ' (data sua)' : ''}. Até lá, esta revisão fica só para leitura.` : 'Conteúdo dominado.'}</p>${c.graded && !seal && !Core.isReady(entry.topic) && streak === 1 ? `<p class="qg-muted">Falta 1 revisão com ${Core.READY.WIN}% em questões novas para o selo Pronto.</p>` : ''}`;
            const read = c.source === 'caderno' ? `${questionsHtml(c.perguntas, false)}${answerHtml(c.resposta)}` : c.source === 'ia' ? questionsHtml(c.perguntas, true) : '';
            frame(entry, `${head}${quiz.total ? missesHtml(c) : read}${extras}${caderno}`, `<button type="button" class="qg-btn" data-rv="skip">${run.index + 1 < run.queue.length ? 'Próxima' : 'Concluir'}</button>`, enter);
            return photos();
        }
        if (c.stage === 'recall') return drawRecall(entry, enter, weak);
        if (c.stage === 'questions') {
            if (!c.ready) return frame(entry, `${stepper('questions')}<p class="rv-ask">Buscando questões…</p><div class="qs-load"><i></i><i></i><i></i></div>`, '', enter);
            if (c.quickAt < c.quick.length) return drawQuick(entry, enter);
            if (c.perguntas?.length) return drawExtra(entry, enter);
            c.stage = 'check';
        }
        drawCheck(entry, enter, { extras, caderno });
    }
    /* Etapa 1: caderno fechado, 2 minutos. Dá para pular. */
    function drawRecall(entry, enter, weak) {
        const c = run.card, clock = () => { const left = Math.max(0, Core.QUIZ.RECALL_SECONDS - Math.floor((Date.now() - c.startedAt) / 1000)); return left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Tempo! Continue quando quiser'; };
        frame(entry, `${stepper('recall')}<p class="rv-ask rv-clocked"><span>Escreva tudo o que lembra deste assunto</span><span class="qg-pill rv-clock" data-clock>${B.ph('timer')} <b>${clock()}</b></span></p><p class="qg-muted rv-hint">Caderno fechado. Vale palavra solta, fórmula ou exemplo.</p>${weak.length ? `<p class="rv-weak">${B.ph('warning')} Da última vez você esqueceu: ${esc(weak.join(', '))}</p>` : ''}${writeHtml(c.text, 'O que você lembra deste assunto', 'Escreva tudo o que lembra deste assunto')}
            ${entry.item ? '' : `<details class="rv-more"><summary>Mais</summary><div class="qg-row"><button type="button" class="qs-link" data-rv="later">Adiar 1 dia</button><button type="button" class="qs-link" data-rv="stop">Não revisar mais</button></div></details>`}`, '<button type="button" class="qg-btn light" data-rv="toQuestions">Pular</button><button type="button" class="qg-btn" data-rv="toQuestions">Ir para as questões</button>', enter);
        wireWrite(enter);
        const node = run.node.querySelector('[data-clock] b');
        run.clock = setInterval(() => { if (node?.isConnected) node.textContent = clock(); }, 1000);
    }
    /* Perguntas do caderno (ou da IA): complemento das questões, ou a etapa inteira quando o banco não tem o assunto. */
    function drawExtra(entry, enter) {
        const c = run.card, after = c.quick.length > 0;
        frame(entry, `${stepper('questions')}<p class="rv-ask">${after ? 'Complemento: perguntas do seu caderno' : c.source === 'ia' ? 'Sem olhar: responda às perguntas' : 'Sem olhar: responda às perguntas do seu caderno'}</p>${c.source === 'ia' ? `<p class="qg-muted rv-from">${B.ph('sparkle')} Perguntas feitas pela IA para este assunto.</p>` : ''}${after ? '<p class="qg-muted rv-hint">Não muda a nota. A resposta aparece em Conferir.</p>' : ''}${questionsHtml(c.perguntas, false)}${writeHtml(c.extra, 'Sua resposta', 'Sua resposta (escreva ou fale)')}`, `${after ? '<button type="button" class="qg-btn light" data-rv="check">Pular</button>' : ''}<button type="button" class="qg-btn" data-rv="check">Ver resposta</button>`, enter);
        wireWrite(enter);
    }
    /* Errou: a questão, a resposta certa e só o pedaço do caderno que explica aquilo. */
    function missesHtml(c) {
        const misses = c.answers.filter(answer => !answer.ok);
        if (!misses.length) return `<p class="rv-allok">${B.ph('check-circle')} Você acertou todas.</p>`;
        return `<h2>${misses.length === 1 ? 'O que você errou' : `As ${misses.length} que você errou`}</h2><div class="rv-misses">${misses.map(answer => {
            const q = answer.q, point = answer.point, text = String(q?.contexto || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[IMAGE \d+\]/g, '').replace(/[*_#>]/g, '').replace(/\s+/g, ' ').trim(), ask = String(q?.introducao || '').trim() || text.slice(-220), right = q?.alternativas?.[q.correta];
            return `<article class="rv-miss"><header>${B.ph('x-circle')}<b>${esc(q?.rotulo || `${answer.entry.prova || 'Questão'} ${answer.entry.ano || ''}`)}</b>${answer.skipped ? '<span class="qg-pill">não respondida</span>' : ''}</header>${ask ? `<p>${ask === text.slice(-220) && text.length > 220 ? '…' : ''}${esc(ask)}</p>` : ''}${right ? `<p class="rv-right">Certa: <b>${esc(right.letra)}</b> ${right.imagem ? '(figura)' : esc(right.texto)}</p>` : ''}${point ? `<details open><summary>${B.ph('book-open')} No seu caderno: <b>${esc(point.titulo || point.caderno)}</b></summary><div class="rv-answer markdown-cad">${Cad().render(point.texto).html}</div></details>` : `<p class="qg-muted">${c.textos.length ? 'Seu caderno ainda não fala deste ponto.' : 'Este conteúdo ainda não tem caderno.'}</p>`}</article>`;
        }).join('')}</div>`;
    }
    /* Etapa 3: resultado, o que errei com o ponto do caderno, e a nota (já marcada pelo acerto). */
    function drawCheck(entry, enter, { extras, caderno }) {
        const c = run.card, quiz = quizOf(c), points = entry.topic ? Check.items(entry.topic) : [];
        if (quiz.total && !c.pick) c.pick = Core.gradeOf(quiz.right, quiz.total);
        const said = [c.text, c.extra].map(text => String(text || '').trim()).filter(Boolean).map(text => `<div class="rv-said">${esc(text)}</div>`).join('');
        const answer = c.source === 'caderno' ? answerHtml(c.resposta) || '<p class="qg-muted">O caderno ainda não tem anotações com a resposta.</p>' : c.source === 'ia' ? questionsHtml(c.perguntas, true) : '';
        const forgot = points.length ? `<p class="qg-muted">Toque no que você esqueceu.</p><div class="rv-points">${points.map(point => `<button type="button" data-rv="forgot" data-name="${esc(point.nome)}" aria-pressed="${c.forgot.has(point.nome)}">${esc(point.nome)}</button>`).join('')}</div>` : '';
        const fresh = c.answers.filter(entry => entry.nova).length, result = `<section class="rv-result ${c.pick || ''}"><b class="qg-n">${quiz.pct}%</b><div><strong>${quiz.right} de ${quiz.total} certas</strong><small>${plural(fresh, 'questão nova', 'questões novas')} para você</small></div><span class="rv-dots" aria-hidden="true">${c.answers.map(answer => `<i class="${answer.ok ? 'ok' : 'no'}"></i>`).join('')}</span></section>`;
        const none = `<p class="rv-ask">Este conteúdo ainda não tem perguntas.</p><p class="qg-muted">${c.iaError ? `${esc(c.iaError)} ` : ''}Escreva Perguntas de revisão no caderno do assunto para a próxima vez.</p>`;
        const body = quiz.total ? `${result}${missesHtml(c)}${said ? `<details class="rv-more"><summary>O que você escreveu</summary>${said}</details>` : ''}${answer ? `<details class="rv-more"><summary>Respostas das perguntas do caderno</summary>${questionsHtml(c.perguntas, false)}${answer}</details>` : ''}${forgot}`
            : `${answer ? '' : none}${said}${answer ? `<h2>Resposta</h2>${c.source === 'caderno' ? questionsHtml(c.perguntas, false) : ''}${answer}` : ''}${forgot}`;
        const note = quiz.total ? `<p class="rv-pickhint">Nota pelo seu acerto: <b>${LABEL[Core.gradeOf(quiz.right, quiz.total)]}</b>. Dá para trocar antes de confirmar.</p><div class="rv-picks" role="group" aria-label="Nota">${Core.ANSWERS.map(answer => `<button type="button" class="rv-pick ${answer}" data-rv="pick" data-answer="${answer}" aria-pressed="${c.pick === answer}">${c.pick === answer ? B.ph('check') : ''}${LABEL[answer]}</button>`).join('')}</div>` : '';
        frame(entry, `${stepper('check')}${body}${extras}${caderno}${note}`, quiz.total ? '<button type="button" class="qg-btn" data-rv="confirm">Confirmar nota</button>' : grades(), enter);
        photos();
    }
    /* Questões respondidas: busca o texto das puladas e o ponto do caderno de cada erro, e abre o Conferir. */
    async function toCheck() {
        const r = run, c = r.card;
        stopVoice();
        for (const answer of c.answers) if (!answer.ok && answer.point === undefined) {
            if (!answer.q) try { answer.q = await window.KingQuestoesBanco.conteudo(answer.entry); } catch { answer.q = null; }
            const q = answer.q, right = q?.alternativas?.[q.correta]?.texto || '';
            answer.point = q && Cad()?.pontoDoErro ? Cad().pontoDoErro(c.textos, { busca: `${q.contexto} ${q.introducao || ''}`, certa: `${right} ${q.explicacao || ''}` }) : null;
        }
        if (run !== r || r.card !== c) return;
        c.stage = 'check'; draw(); r.node.scrollTop = 0;
    }
    function photos() {
        const photo = run.node.querySelector('[data-photo]'), item = reviewItem(run.queue[run.index]);
        if (photo && item?.imagem) obterImagemRevisao(photo.dataset.photo).then(image => { photo.src = image.dataUrl; }).catch(() => photo.remove());
    }
    function drawQuick(entry, enter) {
        const c = run.card, { q: question, nova } = c.quick[c.quickAt], last = c.quickAt + 1 >= c.quick.length;
        frame(entry, `${stepper('questions')}<p class="rv-ask">Questão ${c.quickAt + 1} de ${c.quick.length}${isEnem(question) ? ' · ENEM' : ''}${nova ? '' : ' · já feita antes'}</p><p class="qg-muted rv-hint">A nota sai do seu acerto. Questão fora do assunto? Toque na bandeira para reportar: ela não conta.</p><div class="rv-question"></div>`, `<button type="button" class="qs-link" data-rv="quickSkip">Não sei</button><button type="button" class="qg-btn" data-rv="quickNext" disabled>${!last ? 'Próxima questão' : c.perguntas?.length ? 'Continuar' : 'Conferir'}</button>`, enter);
        let content = null;
        window.KingTreino.embed(run.node.querySelector('.rv-question'), question, { onAnswer: (_, answer) => { content = answer.q; }, onDone: ok => { c.answers.push({ id: question.id, entry: question, q: content, ok, nova }); const foot = run.node; foot.querySelector('[data-rv=quickNext]').disabled = false; foot.querySelector('[data-rv=quickSkip]')?.remove(); } });
    }
    // Questão reportada (gabarito errado, fora do assunto...) não entra na nota nem no selo.
    const reported = id => Boolean(window.KingQuestoesBanco?.banco().reportadas?.[id]);
    function afterQuick() {
        const c = run.card;
        c.answers = c.answers.filter(answer => !reported(answer.id));
        c.quickAt++; run.node.scrollTop = 0;
        if (c.quickAt >= c.quick.length && !c.perguntas?.length) toCheck(); else draw(c.quickAt >= c.quick.length);
    }
    /* A nota fica gravada; só dá para desfazer nos primeiros segundos (clique errado). */
    function grade(entry, answer, { stay = false } = {}) {
        const r = run, c = r.card, snapshot = structuredClone({ revisoesItems: appData.revisoesItems, cycleItems: appData.cycleItems });
        if (entry.item && !appData.revisoesItems.includes(entry.item)) appData.revisoesItems.push(entry.item);
        const result = rate(entry.item?.id || entry.id, answer, { seconds: Math.min(3600, (Date.now() - c.startedAt) / 1000), forgot: [...c.forgot], quiz: (c.answers || []).map(({ id, ok, nova }) => ({ id, ok, nova })), minutes: c.answers?.length ? Core.quizMinutes(c.answers.length) : 0 });
        if (!result) return null;
        const counts = { done: 1, weak: Number(answer === 'esqueci'), mastered: Number(Boolean(result.mastered)) };
        r.done += counts.done; r.weak += counts.weak; r.mastered += counts.mastered;
        const at = Date.now();
        mostrarDesfazer(`Nota gravada: ${LABEL[answer]}.`, () => {
            if (Date.now() - at > Core.UNDO_MS + 500) return showToast('Passou o tempo de desfazer: a nota ficou gravada.');
            Object.assign(appData, snapshot); save();
            if (run === r) {
                // Volta para o mesmo conteúdo, sem nota, para escolher de novo.
                r.done -= counts.done; r.weak -= counts.weak; r.mastered -= counts.mastered; r.ended = false;
                const back = r.queue.lastIndexOf(entry);
                if (back >= 0) r.index = back;
                show();
            } else refresh();
        }, Core.UNDO_MS);
        if (stay) { c.graded = answer; c.result = result; draw(); r.node.scrollTop = 0; } else next();
        return result;
    }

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
        const entry = r.queue[r.index], c = r.card, action = button.dataset.rv;
        const actions = {
            quit: close, close, skip: next,
            check() { if (entry.kind === 'review') return toCheck(); stopVoice(); c.checked = true; draw(); r.node.scrollTop = 0; },
            toQuestions() { stopVoice(); clearInterval(r.clock); c.stage = 'questions'; draw(); r.node.scrollTop = 0; },
            forgot() { const name = button.dataset.name; c.forgot.has(name) ? c.forgot.delete(name) : c.forgot.add(name); button.setAttribute('aria-pressed', String(c.forgot.has(name))); },
            voice: toggleVoice, caderno: () => window.KingCadernos?.abrirSobre(entry.subject?.id, entry.topic?.id), twin: () => twin(entry),
            quickNext: afterQuick,
            quickSkip() {
                const { q, nova } = c.quick[c.quickAt];
                // Questão que não abriu (internet) sai da conta; "Não sei" vale como erro.
                if (r.node.querySelector('.rv-question .qs-fail') || reported(q.id)) { c.quick.splice(c.quickAt, 1); c.quickAt--; } else c.answers.push({ id: q.id, entry: q, q: null, ok: false, nova, skipped: true });
                afterQuick();
            },
            pick() { const top = r.node.scrollTop; c.pick = button.dataset.answer; draw(); r.node.scrollTop = top; r.node.querySelector(`[data-rv=pick][data-answer=${c.pick}]`)?.focus({ preventScroll: true }); },
            confirm() { if (!c.locked && !c.graded && c.pick) grade(entry, c.pick, { stay: true }); },
            flip() { c.flipped = true; draw(); },
            card() { const g = button.dataset.g; if (!rateCard(entry.id, g)) return; r.done++; if (g === 'again') r.weak++; next(); },
            self() { c.rated = true; settle(window.KingErros.find(entry.id), button.dataset.ok === '1'); draw(); },
            next() { keepRule(entry); next(); },
            later() { adiarRevisao(entry.id, 1); next(); },
            stop() { const snapshot = structuredClone({ revisoesItems: appData.revisoesItems, cycleItems: appData.cycleItems }); marcarRevisaoDominada(entry.id, true); mostrarDesfazer('Este conteúdo não volta mais.', () => { Object.assign(appData, snapshot); saveAppData(); refresh(); }); next(); },
            rate() { if (!c.locked && !c.graded) grade(entry, button.dataset.answer); }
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
        mine.onresult = event => { if (run !== r || r.card !== c) return; for (let i = event.resultIndex; i < event.results.length; i++) if (event.results[i].isFinal) c[fieldOf(c)] = `${c[fieldOf(c)]} ${event.results[i][0].transcript}`.trim().slice(0, 3000); const area = r.node.querySelector('[data-recall]'); if (area) area.value = c[fieldOf(c)]; };
        mine.onerror = () => showToast('O microfone não respondeu. Você pode escrever.', true);
        mine.onend = () => { if (listening === mine) listening = null; r.node.querySelector('[data-rv=voice]')?.setAttribute('aria-pressed', 'false'); };
        try { mine.start(); draw(); } catch { listening = null; }
    }

    /* ---------- tela Revisões de hoje ---------- */
    /* Quanto leva cada conteúdo com as 3 etapas. */
    const costNote = () => `<p class="qg-muted rv-cost">Cada conteúdo leva cerca de ${Core.quizMinutes(quizSize())} min (de cabeça, ${quizSize()} questões e conferir).</p>`;
    function forecastHtml(data) {
        if (data.agenda) return weekHtml(data);
        const max = Math.max(data.budget, ...data.forecast.map(day => day.minutes));
        return `<section class="rv-forecast"><h2>Próximos 7 dias</h2><div class="rv-days">${data.forecast.map((day, i) => `<div class="${day.over ? 'over' : ''}" title="${plural(day.count, ...WORDS)}, ${day.minutes} min"><b>${day.count}</b><span><i style="height:${day.minutes / max * 100}%"${day.count ? '' : ' hidden'}></i></span><small>${i ? new Date(`${day.date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') : 'hoje'}</small></div>`).join('')}</div>${data.forecast.some(day => day.over) ? `<p class="qg-muted">Em âmbar: mais de ${data.budget} min.</p>` : ''}</section>`;
    }
    /* ---------- agenda de revisão ---------- */
    const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const dayName = iso => { const days = Core.daysBetween(today(), iso); return days === 0 ? 'hoje' : days === 1 ? 'amanhã' : new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }); };
    const short = iso => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
    function weekHtml(data) {
        const max = Math.max(1, ...data.forecast.map(day => Math.max(day.minutes, day.limit)));
        return `<div class="rv-forecast rv-week"><h2>Próximos 7 dias</h2><div class="rv-days">${data.forecast.map((day, i) => `<div class="${day.over ? 'over' : ''}${day.off ? ' off' : ''}" title="${day.off ? 'Sem revisão' : `${plural(day.count, ...WORDS)}, ${day.minutes} de ${day.limit} min`}"><b>${day.off ? '–' : day.count}</b><span><i style="height:${Math.min(100, day.minutes / max * 100)}%"${day.minutes ? '' : ' hidden'}></i>${day.off ? '' : `<em style="bottom:${day.limit / max * 100}%"></em>`}</span><small>${i ? short(day.date) : 'hoje'}</small><small class="rv-cap">${day.off ? 'folga' : `${day.limit} min`}</small></div>`).join('')}</div>${data.forecast.some(day => day.over) ? '<p class="qg-muted rv-week-note">Em âmbar: passou dos minutos do dia por causa de datas suas.</p>' : ''}</div>`;
    }
    function saveAgenda(dias, keepExtra = true) {
        const now = today(), old = extra(), kept = keepExtra ? Object.fromEntries(Object.entries(old).filter(([date]) => date >= now)) : {};
        log().reviewAgenda = { dias: Object.fromEntries(Array.from({ length: 7 }, (_, d) => [d, Math.max(0, Math.round(Number(dias[d]) || 0))])), extra: kept };
        return save();
    }
    function openAgenda() {
        const current = week(), mins = [0, 10, 15, 20, 25, 30, 40, 45, 60, 90, 120];
        const node = UI.modal('rvAgenda', 'Dias de revisão', `<p class="qg-muted">Marque os dias em que você quer revisar e quantos minutos cabem em cada um. O que não couber vai para o próximo dia marcado.</p><div class="rv-agenda">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="rv-agenda-row"><input type="checkbox" data-ag-on="${d}"${current[d] ? ' checked' : ''}><span>${DAY_NAMES[d]}</span><select class="qg-input" data-ag-min="${d}" aria-label="Minutos de ${DAY_NAMES[d]}"${current[d] ? '' : ' disabled'}>${UI.options(mins.filter(Boolean).map(n => [n, `${n} min`]), current[d] || Core.limit(log().reviewMinutes))}</select></label>`).join('')}</div>${agendaOn() ? '<button type="button" class="qs-link" data-ag="reset">Voltar ao normal (todo dia, mesmo limite)</button>' : ''}`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-ag="save">Salvar</button>');
        node.addEventListener('change', event => { const d = event.target.dataset.agOn; if (d !== undefined) node.querySelector(`[data-ag-min="${d}"]`).disabled = !event.target.checked; });
        node.addEventListener('click', event => {
            const action = event.target.closest('[data-ag]')?.dataset.ag;
            if (action === 'reset') { delete log().reviewAgenda; save(); node.close(); refresh(); showToast('Revisão em todos os dias de novo.'); }
            if (action === 'save') {
                const dias = {};
                for (let d = 0; d < 7; d++) dias[d] = node.querySelector(`[data-ag-on="${d}"]`).checked ? Number(node.querySelector(`[data-ag-min="${d}"]`).value) : 0;
                if (!Object.values(dias).some(Boolean)) return showToast('Marque pelo menos um dia.', true);
                if (!saveAgenda(dias)) return;
                node.close(); refresh(); showToast('Dias de revisão salvos.');
            }
        });
    }
    /* Remarca revisões (nunca apaga). Dá para desfazer. */
    function applyMoves(changes, { message, extraDays = null } = {}) {
        const list = changes.filter(change => change.to && change.to >= today()), before = structuredClone({ items: appData.revisoesItems, agenda: log().reviewAgenda ?? null });
        const count = appData.revisoesItems.length;
        let moved = 0;
        for (const change of list) {
            const item = appData.revisoesItems.find(entry => Number(entry.id) === Number(change.id));
            if (!item || item.dataManual || !revisaoEstaAtiva(item)) continue;
            item.dataAlvo = change.to; item.atualizadoEm = Date.now(); moved++;
            item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: 'reagendada', via: 'agenda', em: Date.now(), dataAlvo: change.to }].slice(-20);
            if (item.origem === 'trilha') window.KingReviewTrailCore?.reschedule(encontrarAssuntoDaTrilha(item)?.topic, change.to);
        }
        if (extraDays && Object.keys(extraDays).length) { if (!agendaOn()) saveAgenda(week(), false); log().reviewAgenda.extra = { ...extra(), ...extraDays }; }
        if (appData.revisoesItems.length !== count) { appData.revisoesItems = before.items; throw new Error('Nenhuma revisão pode sumir.'); }
        if (!save()) { appData.revisoesItems = before.items; if (before.agenda) log().reviewAgenda = before.agenda; else delete log().reviewAgenda; return 0; }
        refresh();
        mostrarDesfazer(message || `${plural(moved, 'revisão remarcada', 'revisões remarcadas')}.`, () => { appData.revisoesItems = before.items; if (before.agenda) log().reviewAgenda = before.agenda; else delete log().reviewAgenda; save(); refresh(); });
        return moved;
    }
    function spread() {
        const changes = Core.redistribute(entries(), { today: today(), week: week(), extra: extra(), spent: spent().minutes });
        if (!changes.length) return showToast('Tudo já cabe nos minutos de cada dia.');
        applyMoves(changes, { message: `${plural(changes.length, 'revisão espalhada', 'revisões espalhadas')} pelos dias marcados.` });
    }
    /* ---------- datas de revisão de um conteúdo (calendário) ---------- */
    function datesOf(base) {
        const list = appData.revisoesItems.filter(item => revisaoEstaAtiva(item) && item.dataAlvo && sameTopic(item, base)), out = new Map();
        for (const item of list) { const date = dueOf(item); if (!out.has(date) || item.dataManual) out.set(date, { item, manual: Boolean(item.dataManual) }); }
        return out;
    }
    let datesMonth = 0, picked = '', typed = '';
    const myIntervals = () => Core.parseIntervals(log().reviewIntervals);
    const isMine = base => [...datesOf(base).values()].some(mark => mark.manual);
    const longDate = date => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
    function calendarHtml(base) {
        const marks = datesOf(base), now = today(), [y, m] = now.split('-').map(Number), first = new Date(y, m - 1 + datesMonth, 1, 12), days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        const iso = d => `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const cells = [...Array(first.getDay()).fill('<span></span>'), ...Array.from({ length: days }, (_, i) => { const date = iso(i + 1), mark = marks.get(date), past = date < now; return `<button type="button" class="rv-cal-day${mark ? mark.manual ? ' manual' : ' auto' : ''}${date === now ? ' today' : ''}${picked === date ? ' picked' : ''}" data-cal="${date}"${past ? ' disabled' : ''} aria-pressed="${picked === date}" aria-label="${longDate(date)}${mark ? mark.manual ? ', você escolheu' : ', o site marcou' : ''}">${i + 1}${mark?.manual ? B.ph('hand-palm') : ''}</button>`; })];
        const hint = picked ? `<div class="rv-cal-pick" role="status"><span class="qg-sp">Data de <b>${longDate(picked)}</b> selecionada: toque em outro dia para mover.</span><button type="button" class="qg-btn light" data-cal-do="remove">${B.ph('trash')} Apagar</button><button type="button" class="qs-link" data-cal-do="keep">Deixar</button></div>` : '<p class="qg-muted">Toque num dia livre para marcar uma revisão sua. Toque numa data sua para mover ou apagar. Toque numa data do site para ela virar sua. As datas que você escolhe nunca são remarcadas.</p>';
        return `<div class="qg-row rv-cal-head"><button type="button" class="qg-round" data-cal-move="-1" aria-label="Mês anterior"${datesMonth <= 0 ? ' disabled' : ''}>${B.ph('caret-left')}</button><b class="qg-sp">${first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</b><button type="button" class="qg-round" data-cal-move="1" aria-label="Próximo mês"${datesMonth >= 5 ? ' disabled' : ''}>${B.ph('caret-right')}</button></div><div class="rv-cal">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<small>${d}</small>`).join('')}${cells.join('')}</div><p class="rv-cal-legend"><span><i class="auto"></i> o site marcou</span><span><i class="manual"></i> ${B.ph('hand-palm')} você escolheu (manual)</span></p>${hint}${intervalsHtml(base)}`;
    }
    /* Atalhos: meus intervalos, contados a partir de hoje, e a volta para o automático. */
    function intervalsHtml(base) {
        const mine = myIntervals(), presets = [...new Map([...(mine.length ? [mine] : []), ...Core.INTERVAL_PRESETS].map(list => [list.join(', '), list])).values()].slice(0, 4);
        return `<section class="rv-int"><h3>Aplicar meus intervalos</h3><p class="qg-muted">Dias contados a partir de hoje. As datas viram suas (manual).</p><div class="qg-row">${presets.map(list => `<button type="button" class="qg-pill" data-int="${list.join(',')}">${list.join(', ')}</button>`).join('')}</div><form class="qg-row" data-int-form><input class="qg-input qg-sp" name="dias" inputmode="numeric" maxlength="60" aria-label="Meus intervalos em dias" placeholder="Outros: 1, 4, 10, 25" value="${esc(typed)}"><button class="qg-btn light">Aplicar</button></form>${isMine(base) ? `<button type="button" class="qg-btn light rv-auto" data-int-auto>${B.ph('arrow-counter-clockwise')} Voltar para o automático</button>` : ''}</section>`;
    }
    /* A data passa a ser sua; a que o site tinha marcado fica guardada para a volta. */
    function toManual(item, date, via) {
        if (!item.dataManual) { item.dataAutomatica = dueOf(item); if (Number(item.intervaloDias) > 0) item.intervaloAutomatico = Number(item.intervaloDias); }
        const moved = item.dataAlvo !== date;
        item.dataManual = true; item.dataAlvo = date; item.atualizadoEm = Date.now();
        if (!moved) return;
        item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: 'reagendada', via, em: Date.now(), dataAlvo: date }].slice(-20);
        if (item.origem === 'trilha') window.KingReviewTrailCore?.reschedule(encontrarAssuntoDaTrilha(item)?.topic, date);
    }
    function toAutomatic(item) {
        const date = item.dataAutomatica || item.dataAlvo, interval = Number(item.intervaloAutomatico) || 0, moved = item.dataAlvo !== date;
        delete item.dataManual; delete item.dataAutomatica; delete item.intervaloAutomatico;
        item.dataAlvo = date; item.atualizadoEm = Date.now();
        if (interval) item.intervaloDias = interval;
        if (!moved) return;
        item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: 'reagendada', via: 'automatico', em: Date.now(), dataAlvo: date }].slice(-20);
        if (item.origem === 'trilha') window.KingReviewTrailCore?.reschedule(encontrarAssuntoDaTrilha(item)?.topic, date);
    }
    const activeFor = base => appData.revisoesItems.filter(item => revisaoEstaAtiva(item) && item.dataAlvo && sameTopic(item, base));
    const newDate = (base, date) => normalizarItemRevisao({ id: Date.now() + Math.floor(Math.random() * 1e6), materia: base.materia, materiaIds: base.materiaIds, assunto: base.assunto, topicId: base.topicId, motivos: ['reforcar'], origem: 'agenda-manual', dataEstudo: today(), dataAlvo: date, dataManual: true, status: 'pendente', criadoEm: Date.now() });
    /* Meus intervalos: as revisões que já existem (com o histórico) ocupam as primeiras datas; as outras datas são criadas. */
    function applyIntervals(base, value) {
        const days = Core.parseIntervals(value);
        if (!days.length) return null;
        const dates = days.map(day => Core.addDays(today(), day)), all = activeFor(base), real = all.filter(item => !placeholder(item)).sort((a, b) => dueOf(a).localeCompare(dueOf(b))), gone = new Set(all.filter(placeholder));
        appData.revisoesItems = appData.revisoesItems.filter(item => !gone.has(item));
        real.slice(0, dates.length).forEach((item, i) => toManual(item, dates[i], 'intervalos'));
        for (const date of dates.slice(real.length)) appData.revisoesItems.push(newDate(base, date));
        log().reviewIntervals = days;
        return save() ? dates : null;
    }
    /* Volta para o automático: somem só as datas criadas por você e ainda não feitas; o resto volta à data do site. */
    function backToAutomatic(base) {
        const gone = new Set(activeFor(base).filter(placeholder));
        appData.revisoesItems = appData.revisoesItems.filter(item => !gone.has(item));
        const kept = activeFor(base);
        kept.filter(item => item.dataManual).forEach(toAutomatic);
        save();
        return kept.length;
    }
    /* Datas escolhidas à mão: adicionar, mover e apagar. Nunca some uma revisão já feita. */
    function addDate(base, date) {
        if (!date || date < today()) return null;
        const mark = datesOf(base).get(date);
        if (mark) { toManual(mark.item, date, 'calendario'); save(); return 'mine'; }
        appData.revisoesItems.push(newDate(base, date));
        save(); return 'in';
    }
    function moveDate(base, from, to) {
        const mark = datesOf(base).get(from);
        if (!mark?.manual || !to || to < today() || from === to) return null;
        toManual(mark.item, to, 'calendario');
        save(); return 'moved';
    }
    /* Apagar uma data sua: a criada só pela data some; a que já existia volta a ser do site. */
    function removeDate(base, date) {
        const mark = datesOf(base).get(date);
        if (!mark?.manual) return null;
        const item = mark.item;
        if (placeholder(item)) appData.revisoesItems = appData.revisoesItems.filter(entry => entry !== item);
        else toAutomatic(item);
        save(); return 'out';
    }
    function openDatesFor(base) {
        if (!base?.assunto) return;
        datesMonth = 0; picked = ''; typed = '';
        const node = UI.modal('rvDates', `Datas de revisão: ${base.assunto}`, `<div data-cal-box>${calendarHtml(base)}</div>`, '<button type="button" class="qg-btn" data-close>Pronto</button>');
        B.hydrate(node);
        const redraw = focus => { node.querySelector('[data-cal-box]').innerHTML = calendarHtml(base); B.hydrate(node); node.querySelector(focus)?.focus(); };
        const apply = value => {
            const dates = applyIntervals(base, value);
            if (!dates) return showToast('Escreva os dias separados por vírgula. Ex.: 1, 3, 7, 15, 30.', true);
            picked = ''; datesMonth = 0; typed = '';
            redraw('[data-int-auto]'); showToast(`${plural(dates.length, 'data marcada', 'datas marcadas')}, até ${longDate(dates.at(-1))}.`);
        };
        node.addEventListener('input', event => { if (event.target.name === 'dias') typed = event.target.value; });
        node.addEventListener('submit', event => { if (!event.target.matches('[data-int-form]')) return; event.preventDefault(); apply(event.target.elements.dias.value); });
        node.addEventListener('click', event => {
            const preset = event.target.closest('[data-int]');
            if (preset) return apply(preset.dataset.int);
            if (event.target.closest('[data-int-auto]')) { const kept = backToAutomatic(base); picked = ''; redraw('[data-int]'); return showToast(kept ? 'De volta ao automático: o site escolhe as datas.' : 'Suas datas saíram. O site marca a próxima depois que você estudar.'); }
            const day = event.target.closest('[data-cal]'), move = event.target.closest('[data-cal-move]'), act = event.target.closest('[data-cal-do]')?.dataset.calDo;
            let focus = '';
            if (move) { datesMonth = Math.max(0, Math.min(5, datesMonth + Number(move.dataset.calMove))); focus = `[data-cal-move="${move.dataset.calMove}"]`; }
            else if (act === 'remove') { const date = picked; picked = ''; removeDate(base, date); focus = `[data-cal="${date}"]`; }
            else if (act === 'keep') { focus = `[data-cal="${picked}"]`; picked = ''; }
            else if (day) {
                const date = day.dataset.cal, mark = datesOf(base).get(date);
                if (picked && picked !== date) { moveDate(base, picked, date); picked = ''; }
                else if (picked === date) picked = '';
                else if (mark?.manual) picked = date;
                else addDate(base, date);
                focus = `[data-cal="${date}"]`;
            } else return;
            redraw(focus);
        });
        node.addEventListener('king-close', refresh);
    }
    function openDates(id) {
        const item = appData.revisoesItems.find(entry => Number(entry.id) === Number(id));
        if (item) openDatesFor({ assunto: item.assunto, materia: item.materia, materiaIds: item.materiaIds, topicId: item.topicId });
    }
    /* No caderno e na tela da matéria. */
    function openTopicDates(subjectId, topicId) {
        const { subject, topic } = window.KingMaterias?.find(subjectId, topicId) || {};
        if (subject && topic) openDatesFor({ assunto: topic.nome, materia: subject.subject, materiaIds: [String(subject.id)], topicId: topic.id });
    }
    /* ---------- Organizar minhas revisões (IA, 2 semanas) ---------- */
    function organizeInput(request = '') {
        const now = today(), last = Core.addDays(now, 13), wk = week(), ex = extra();
        const list = entries().filter(entry => entry.kind === 'review' && entry.due && entry.due <= last).map(entry => { const item = appData.revisoesItems.find(row => Number(row.id) === Number(entry.id)), memory = entry.topic ? strength(entry.topic) : null; return { id: String(entry.id), assunto: item?.assunto || '', materia: item?.materia || '', data: entry.due < now ? now : entry.due, atrasada: entry.due < now, minutos: entry.minutes, manual: Boolean(entry.manual), memoria: memory ?? null }; });
        const dias = Array.from({ length: 14 }, (_, i) => { const date = Core.addDays(now, i), blocks = scheduleOf(date); return { data: date, semana: DAY_NAMES[Core.weekday(date)], minutos: Core.dayLimit(date, wk, ex), estudoMin: blocks }; });
        return { hoje: now, dias, revisoes: list, pedido: String(request || '').trim().slice(0, 300) };
    }
    /* Minutos de estudo já marcados no cronograma naquele dia (para a IA não lotar dia cheio). */
    function scheduleOf(date) {
        try { const list = window.KingHoje?.blocksOf?.(date); return Array.isArray(list) ? list.reduce((n, block) => n + (Number(block.duration) || 0), 0) : null; } catch { return null; }
    }
    let proposalState = null;
    function organize() {
        if (!organizeInput().revisoes.length) return showToast('Nenhuma revisão nas próximas 2 semanas.');
        const node = UI.modal('rvOrganize', 'Organizar minhas revisões', `<p class="qg-muted">A IA olha suas revisões, a memória de cada assunto e seus dias de revisão e propõe as próximas 2 semanas. Nada é apagado.</p><label class="rv-ask">Algum pedido? (opcional)<textarea class="qg-input" data-org-ask rows="2" maxlength="300" placeholder="Ex.: semana de prova, só 10 min por dia; sábado sem revisão"></textarea></label>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-org-go>' + B.ph('sparkle') + ' Montar proposta</button>', true);
        B.hydrate(node);
        node.querySelector('[data-org-go]').addEventListener('click', () => propose(node, node.querySelector('[data-org-ask]').value));
    }
    async function propose(node, request) {
        const input = organizeInput(request), wish = Core.parseRequest(input.pedido, input.dias.map(day => day.data));
        let raw = null, local = false;
        node.querySelector('.king-modal-body').innerHTML = `<p class="qg-muted">${B.ph('sparkle')} A IA está montando uma proposta para as próximas 2 semanas…</p>`;
        node.querySelector('.king-modal-footer').innerHTML = '<button type="button" class="qg-btn light" data-close>Cancelar</button>';
        B.hydrate(node);
        try {
            await window.kingGeminiReady;
            if (!window.kingGemini?.organizarRevisoes) throw new Error('sem ia');
            raw = await window.kingGemini.organizarRevisoes(input);
        } catch { local = true; }
        if (!document.body.contains(node)) return;
        const items = input.revisoes.map(row => ({ id: row.id, due: row.data, manual: row.manual }));
        let result = local ? null : Core.proposal(raw, items, { today: input.hoje });
        if (!result) {
            // Sem IA: o próprio site espalha, seguindo o pedido simples (minutos por dia, dia sem revisão).
            local = true;
            const ex = { ...extra(), ...wish };
            const changes = Core.redistribute(entries(), { today: input.hoje, week: week(), extra: ex, spent: spent().minutes }).filter(change => change.to <= Core.addDays(input.hoje, 13));
            result = { changes, extra: wish };
        }
        proposalState = { input, changes: result.changes, extra: result.extra, local, edit: false };
        drawProposal(node);
    }
    function drawProposal(node) {
        const st = proposalState, moved = new Map(st.changes.map(change => [String(change.id), change.to]));
        const dayOf = row => moved.get(row.id) || row.data, days = st.input.dias.map(day => ({ ...day, minutos: Object.prototype.hasOwnProperty.call(st.extra, day.data) ? st.extra[day.data] : day.minutos }));
        const html = days.map(day => { const list = st.input.revisoes.filter(row => dayOf(row) === day.data), used = list.reduce((n, row) => n + row.minutos, 0); return list.length || day.minutos ? `<section class="rv-prop-day${used > day.minutos ? ' over' : ''}"><h3>${esc(dayName(day.data))} <small>${used} de ${day.minutos} min</small></h3>${list.length ? `<ul>${list.map(row => `<li class="${moved.has(row.id) ? 'moved' : ''}${row.manual ? ' manual' : ''}"><b>${esc(row.assunto)}</b> <small>${esc(row.materia)}${moved.has(row.id) ? ` · antes: ${esc(dayName(row.data))}` : ''}${row.manual ? ` ${manualTag}` : ''}</small>${st.edit && !row.manual ? `<select class="qg-input" data-prop="${esc(row.id)}" aria-label="Dia de ${esc(row.assunto)}">${UI.options(days.map(d => [d.data, dayName(d.data)]), dayOf(row))}</select>` : ''}</li>`).join('')}</ul>` : '<p class="qg-muted">Livre.</p>'}</section>` : ''; }).join('');
        node.querySelector('.king-modal-body').innerHTML = `<p class="qg-muted">${st.local ? 'A IA não respondeu agora; esta proposta foi feita pelo próprio site.' : 'Proposta da IA para as próximas 2 semanas.'} ${plural(st.changes.length, 'revisão muda', 'revisões mudam')} de dia. Nenhuma é apagada; as datas que você escolheu ficam onde estão.</p><div class="rv-prop">${html}</div>`;
        node.querySelector('.king-modal-footer').innerHTML = `<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn light" data-prop-do="edit" aria-pressed="${st.edit}">${B.ph('pencil-simple')} Ajustar</button><button type="button" class="qg-btn" data-prop-do="apply">Aplicar</button>`;
        B.hydrate(node);
        if (node.dataset.wired) return;
        node.dataset.wired = '1';
        node.addEventListener('change', event => {
            const id = event.target.dataset.prop;
            if (!id) return;
            const row = byIdOf(id), list = proposalState.changes.filter(change => String(change.id) !== id);
            if (row && event.target.value !== row.data) list.push({ id: row.id, from: row.data, to: event.target.value });
            proposalState.changes = list; drawProposal(node);
        });
        node.addEventListener('click', event => {
            const action = event.target.closest('[data-prop-do]')?.dataset.propDo;
            if (action === 'edit') { proposalState.edit = !proposalState.edit; drawProposal(node); }
            if (action === 'apply') {
                const changes = proposalState.changes.map(change => ({ id: Number(change.id), from: change.from, to: change.to }));
                node.close();
                if (!changes.length && !Object.keys(proposalState.extra).length) return showToast('Nada mudou.');
                applyMoves(changes, { message: `Proposta aplicada: ${plural(changes.length, 'revisão remarcada', 'revisões remarcadas')}.`, extraDays: proposalState.extra });
            }
        });
    }
    const byIdOf = id => proposalState?.input.revisoes.find(row => row.id === String(id));
    /* Conteúdos marcados: adiar ou tirar sem precisar abrir a sessão. */
    function marked() {
        const list = appData.revisoesItems.filter(item => revisaoEstaAtiva(item) && item.dataAlvo).map(item => { const subject = subjectOf(item); return { item, subject, topic: topicOf(item, subject), due: dueOf(item), more: 0 }; }).sort((a, b) => a.due.localeCompare(b.due)), out = [];
        // Várias datas suas do mesmo conteúdo: uma linha só, com a mais próxima.
        for (const row of list) { const first = placeholder(row.item) && out.find(other => sameTopic(other.item, row.item)); if (first) first.more++; else out.push(row); }
        return out;
    }
    const when = due => { const days = Core.daysBetween(today(), due); return days <= 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`; };
    let allMarked = false;
    function planHtml() {
        const list = marked(), shown = allMarked ? list : list.slice(0, 6);
        return list.length ? `<section class="rv-plan"><h2>Datas das revisões <span>${list.length}</span></h2><p class="qg-muted">Toque no calendário de um conteúdo para escolher as datas à mão.</p>${shown.map(({ item, subject, topic, due, more }) => `<article ${color(subject)}>${picture({ subject, topic }, 36)}<span><b>${esc(item.assunto)}</b><small>${esc(item.materia)} · ${when(due)}${more ? ` · mais ${plural(more, 'data', 'datas')}` : ''}${item.dataManual ? ` ${manualTag}` : ''}</small></span><button type="button" class="qg-round" data-rv-home="now" data-id="${item.id}" aria-label="Revisar ${esc(item.assunto)} agora" title="Revisar agora">${B.ph('play')}</button><button type="button" class="qg-round${item.dataManual ? ' rv-manual' : ''}" data-rv-home="dates" data-id="${item.id}" aria-label="Datas de revisão de ${esc(item.assunto)}" title="Datas de revisão">${B.ph('calendar-blank')}</button><button type="button" class="qg-round" data-rv-home="later" data-id="${item.id}" aria-label="Adiar ${esc(item.assunto)} 1 dia" title="Adiar 1 dia">${B.ph('clock')}</button><button type="button" class="qg-round" data-rv-home="out" data-id="${item.id}" aria-label="Tirar a revisão de ${esc(item.assunto)}" title="Tirar">${B.ph('trash')}</button></article>`).join('')}${list.length > 6 ? `<button type="button" class="qs-link" data-rv-home="all">${allMarked ? 'Mostrar menos' : `Ver os ${list.length}`}</button>` : ''}</section>` : '';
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
    /* Um conteúdo da fila: Revisar aqui (3 etapas) ou Revisei por fora. */
    function rowHtml(entry) {
        const item = reviewItem(entry);
        if (!item) return '';
        return `<article class="rv-row" ${color(entry.subject)}>${picture(entry, 44)}<span><b>${esc(item.assunto)}</b><small>${esc(entry.subject?.subject || item.materia || '')} · cerca de ${entry.minutes} min${item.dataManual ? ` ${manualTag}` : ''}</small></span><div class="rv-row-do"><button type="button" class="qg-btn" data-rv-home="here" data-id="${item.id}">${B.ph('play')} Revisar aqui</button><button type="button" class="qg-btn light" data-rv-home="fora" data-id="${item.id}">${B.ph('check')} Revisei por fora</button></div></article>`;
    }
    function render() {
        if (!document.getElementById('revisoes').classList.contains('active')) return;
        const data = view(), off = data.agenda && !data.budget && !data.today.length;
        const queue = data.today.length ? `<div class="qg-row rv-qhead"><p class="qg-sp"><b>${plural(data.today.length, 'conteúdo', 'conteúdos')}</b> <span class="qg-muted">· cerca de ${data.minutes} min</span></p>${data.today.length > 1 ? `<button type="button" class="qs-link" data-rv-home="start">${B.ph('play')} Revisar todos aqui</button>` : ''}</div><div class="rv-queue">${data.today.map(rowHtml).join('')}</div>`
            : `<div class="rv-empty"><span class="rv-ok">${B.ph(off ? 'calendar-blank' : 'check-circle')}</span><div><b>${off ? 'Hoje não é dia de revisão' : data.overflow.length ? 'Limite de hoje cumprido' : data.done.count ? 'Revisões de hoje feitas' : 'Nada para revisar hoje'}</b><p class="qg-muted">${off ? (data.next ? `Próxima: ${dayName(data.next)}.` : 'Marque pelo menos um dia em Ajustes.') : data.overflow.length ? `${plural(data.overflow.length, 'conteúdo fica', 'conteúdos ficam')} para os próximos dias.` : 'Pode seguir com o estudo.'}</p></div>${data.overflow.length && !off ? `<button type="button" class="qg-btn light" data-rv-home="more">Fazer mais ${data.budget} min</button>` : ''}</div>`;
        box.innerHTML = `<header class="qg-row rv-top-head"><h1 class="qg-sp">Revisões de hoje</h1><button type="button" class="qg-btn light" data-rv-home="settings">${B.ph('sliders-horizontal')} Ajustes</button></header>
            <section class="rv-today">${queue}${data.done.count ? `<p class="rv-done qg-muted">Hoje você já revisou ${plural(data.done.count, 'conteúdo', 'conteúdos')}.</p>` : ''}</section>
            ${forecastHtml(data)}${costNote()}`;
        B.hydrate(box);
    }
    /* Ajustes: limite diário (ou dias de revisão), datas escolhidas à mão e as ferramentas de agenda. */
    function settingsBody() {
        const limitRow = agendaOn() ? `<p class="qg-muted">Cada dia tem os minutos que você marcou.</p><button type="button" class="qg-btn light" data-rv-home="agenda">${B.ph('calendar-blank')} Dias de revisão</button>`
            : `<label class="rv-limit">Limite por dia <select class="qg-input" data-rv-limit>${UI.options([10, 15, 20, 25, 30, 40, 60, 90].map(n => [n, `${n} min`]), Core.limit(log().reviewMinutes))}</select></label><button type="button" class="qs-link" data-rv-home="agenda">${B.ph('calendar-blank')} Escolher os dias de revisão</button>`;
        return `<section class="rv-set"><h3>Limite diário</h3>${limitRow}</section><section class="rv-set"><h3>Organizar</h3><div class="qg-row"><button type="button" class="qg-btn light" data-rv-home="spread">${B.ph('arrows-clockwise')} Redistribuir</button><button type="button" class="qg-btn light" data-rv-home="organize">${B.ph('sparkle')} Organizar com IA</button><button type="button" class="qg-btn light" data-rv-home="add">${B.ph('plus')} Revisar um conteúdo depois</button></div></section>${planHtml() || '<p class="qg-muted">Nenhuma revisão marcada ainda.</p>'}`;
    }
    let settingsNode = null;
    function openSettings() {
        settingsNode = UI.modal('rvSettings', 'Ajustes das revisões', `<div data-set-box>${settingsBody()}</div>`, '<button type="button" class="qg-btn" data-close>Pronto</button>', true);
        B.hydrate(settingsNode);
        settingsNode.addEventListener('click', home);
        settingsNode.addEventListener('change', limitChange);
        settingsNode.addEventListener('king-close', () => { settingsNode = null; });
    }
    function redrawSettings() { if (!settingsNode?.isConnected) return; settingsNode.querySelector('[data-set-box]').innerHTML = settingsBody(); B.hydrate(settingsNode); }
    /* "Revisei por fora": só "Como foi?" e, se quiser, questões e acertos. Conta como revisão feita. */
    const picksHtml = (pick, attr) => `<div class="rv-picks" role="group" aria-label="Como foi?">${Core.ANSWERS.map(answer => `<button type="button" class="rv-pick ${answer}" ${attr}="${answer}" aria-pressed="${pick === answer}">${pick === answer ? B.ph('check') : ''}${{ esqueci: 'Esqueci', esforco: 'Com esforço', facil: 'Fácil' }[answer]}</button>`).join('')}</div>`;
    const questionsForm = () => `<details class="rv-more" data-fora-q><summary data-fora-more>Fiz questões (opcional)</summary><div class="qg-row rv-fora-q"><label>Questões<input class="qg-input" type="number" name="q" min="0" max="200" inputmode="numeric"></label><label>Acertos<input class="qg-input" type="number" name="a" min="0" max="200" inputmode="numeric"></label></div><small class="qg-muted">Com 3 questões ou mais, os acertos contam para o selo Pronto.</small></details>`;
    function readQuestions(node) {
        const q = Math.max(0, Math.floor(Number(node.querySelector('[name=q]')?.value) || 0)), a = Math.max(0, Math.floor(Number(node.querySelector('[name=a]')?.value) || 0));
        return { q, a, bad: a > q ? 'Os acertos não podem passar do total de questões.' : '' };
    }
    /* Liga as notas e as questões de um modal. Quem digitou acertos e não escolheu a nota ganha a nota do acerto. */
    function wirePicks(node, attr, onChange) {
        const st = { pick: '', chosen: false };
        const paint = () => { node.querySelector('.rv-picks').outerHTML = picksHtml(st.pick, attr); B.hydrate(node); onChange(st); };
        node.addEventListener('click', event => { const b = event.target.closest(`[${attr}]`); if (!b) return; st.pick = b.getAttribute(attr); st.chosen = true; paint(); });
        node.addEventListener('input', () => { const { q, a, bad } = readQuestions(node); if (!st.chosen && q && !bad) { st.pick = Core.gradeOf(a, q); paint(); } });
        return st;
    }
    function sealNote(result) { return result?.ready === 'ganhou' ? ' Ganhou o selo Pronto!' : result?.ready === 'perdeu' ? ' O selo Pronto saiu.' : ''; }
    function openOutside(id) {
        const item = appData.revisoesItems.find(entry => Number(entry.id) === Number(id));
        if (!item) return;
        const node = UI.modal('rvFora', `Revisei por fora: ${item.assunto}`, `<p class="rv-ask">Como foi?</p>${picksHtml('', 'data-fora-g')}${questionsForm()}`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-fora-save disabled>Marcar como feita</button>');
        node.dataset.id = String(item.id);
        B.hydrate(node);
        const st = wirePicks(node, 'data-fora-g', state => { node.querySelector('[data-fora-save]').disabled = !state.pick; });
        node.querySelector('[data-fora-save]').addEventListener('click', () => {
            const { q, a, bad } = readQuestions(node);
            if (bad) return showToast(bad, true);
            if (!st.pick) return;
            const snapshot = structuredClone({ revisoesItems: appData.revisoesItems, cycleItems: appData.cycleItems });
            const result = rate(item.id, st.pick, { quiz: Core.outside(q, a), via: 'fora' });
            if (!result) return showToast('Esta revisão já tem nota. A próxima ainda não chegou.', true);
            node.close(); refresh();
            mostrarDesfazer(`Revisão feita. ${result.date ? `Próxima: ${UI.br(result.date)}.` : 'Conteúdo dominado.'}${sealNote(result)}`, () => { Object.assign(appData, snapshot); save(); refresh(); }, Core.UNDO_MS);
        });
    }
    /* Cronômetro: bloco de Revisão salvo com conteúdos marcados. Pergunta uma vez e marca cada conteúdo como "Revisei por fora". */
    function askDone(list = [], after = () => {}) {
        const byTopic = new Map();
        for (const row of list) {
            const found = window.KingMaterias?.find(row.subjectId, row.topicId);
            if (!found?.topic) continue;
            const id = String(found.topic.id), now = byTopic.get(id) || { subject: found.subject, topic: found.topic, q: 0, h: 0 };
            now.q += Math.max(0, Number(row.q) || 0); now.h += Math.max(0, Number(row.h) || 0);
            byTopic.set(id, now);
        }
        const rows = [...byTopic.values()];
        if (!rows.length) return after();
        const node = UI.modal('rvMarcar', rows.length === 1 ? 'Marcar esta revisão como feita?' : 'Marcar estas revisões como feitas?', `<div class="rv-queue">${rows.map(({ subject, topic, q, h }) => `<article class="rv-row" ${color(subject)}>${picture({ subject, topic }, 36)}<span><b>${esc(topic.nome)}</b><small>${esc(subject.subject)}${q ? ` · ${h} de ${q} questões` : ''}</small></span></article>`).join('')}</div><p class="rv-ask">Como foi?</p>${picksHtml('', 'data-fora-g')}<p class="qg-muted">Conta como revisão feita: a próxima data é marcada e o mapa da memória sobe.</p>`, '<button type="button" class="qg-btn light" data-close>Agora não</button><button type="button" class="qg-btn" data-mark-done disabled>Marcar como feitas</button>');
        B.hydrate(node);
        const totalQ = rows.reduce((n, row) => n + row.q, 0), totalH = rows.reduce((n, row) => n + row.h, 0);
        const st = wirePicks(node, 'data-fora-g', state => { node.querySelector('[data-mark-done]').disabled = !state.pick; });
        if (totalQ) { st.pick = Core.gradeOf(totalH, totalQ); node.querySelector('.rv-picks').outerHTML = picksHtml(st.pick, 'data-fora-g'); node.querySelector('[data-mark-done]').disabled = false; B.hydrate(node); }
        node.addEventListener('king-close', () => after(), { once: true });
        node.querySelector('[data-mark-done]').addEventListener('click', () => {
            if (!st.pick) return;
            const snapshot = structuredClone({ revisoesItems: appData.revisoesItems, cycleItems: appData.cycleItems });
            let done = 0, locked = 0, sealed = '';
            for (const { subject, topic, q, h } of rows) {
                const result = rateTopic(subject.id, topic.id, st.pick, { quiz: Core.outside(q, h), via: 'cronometro' });
                if (result?.locked) locked++; else if (result) { done++; sealed ||= sealNote(result); }
            }
            node.close();
            if (!done) return showToast(locked ? 'Essas revisões já tinham nota. A próxima ainda não chegou.' : 'Não deu para marcar agora.', !locked);
            mostrarDesfazer(`${plural(done, 'revisão marcada como feita', 'revisões marcadas como feitas')}.${locked ? ` ${plural(locked, 'já tinha', 'já tinham')} nota.` : ''}${sealed}`, () => { Object.assign(appData, snapshot); save(); refresh(); }, Core.UNDO_MS);
        });
    }
    function home(event) {
        const button = event.target.closest('[data-rv-home]'), action = button?.dataset.rvHome, id = Number(button?.dataset.id);
        if (action === 'here') { const entry = view().today.find(row => Number(row.id) === id); if (entry) start({ list: [entry], title: reviewItem(entry)?.assunto || 'Revisão' }); }
        if (action === 'fora') openOutside(id);
        if (action === 'settings') openSettings();
        if (action === 'all') allMarked = !allMarked;
        if (action === 'now') { const row = marked().find(entry => Number(entry.item.id) === id); if (row) start({ list: [{ kind: 'review', id, key: `review-${id}`, due: row.due, subject: row.subject, topic: row.topic, minutes: Core.MINUTES.review }], title: row.item.assunto }); }
        if (action === 'later') { adiarRevisao(id, 1); refresh(); }
        if (action === 'out') removeReview(id);
        if (action === 'start') start();
        if (action === 'more') start({ list: Core.build(entries(), { today: today(), budget: budget() }).today, title: 'Mais revisões' });
        if (action === 'add') abrirModalRevisao();
        if (action === 'agenda') openAgenda();
        if (action === 'dates') openDates(id);
        if (action === 'spread') spread();
        if (action === 'organize') organize();
        if (['all', 'later', 'out'].includes(action)) redrawSettings();
    }
    box.addEventListener('click', home);
    function limitChange(event) { if (event.target.matches('[data-rv-limit]')) { log().reviewMinutes = Core.limit(event.target.value); saveAppData(); render(); showToast(`Limite de ${log().reviewMinutes} min por dia.`); } }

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
            ${rows.map(({ subject, topics }) => { const list = topics.filter(row => !state.filter || Memory.band(row.value) === state.filter); return list.length ? `<section class="rv-group" ${window.KingMaterias.color(subject)}><h2>${B.icon(subject.subject, 34)} ${esc(subject.subject)}</h2><div class="rv-map">${list.map(({ topic, value, moment }) => `<div class="rv-item"><button type="button" data-topic="${esc(topic.id)}" data-subject="${esc(subject.id)}">${window.KingMaterias.topicIcon(subject, topic, 40)}<span><b>${esc(topic.nome)}${Core.isReady(topic) ? ` <i class="rv-ready">${B.ph('check-circle')} Pronto</i>` : ''}${window.KingCadernos?.temCaderno(subject, topic) ? `<i class="cad-tem" title="Tem caderno" aria-label="Tem caderno">${B.ph('note-pencil')}</i>` : ''}</b><span class="rv-force ${Memory.band(value)}" data-tip="${esc(topic.nome)}|${value}% lembrado, último estudo ${ago(moment)}"><i style="width:${value}%"></i></span><small>Último estudo ${ago(moment)}</small></span><strong>${value}%</strong></button>${window.KingCadernos ? `<button type="button" class="rv-cad" data-cad-sub="${esc(subject.id)}" data-cad-top="${esc(topic.id)}" aria-label="Abrir caderno de ${esc(topic.nome)}" title="Abrir caderno">${B.ph('note-pencil')}</button>` : ''}<button type="button" class="rv-out" data-out="${esc(topic.id)}" data-subject="${esc(subject.id)}" aria-label="Tirar ${esc(topic.nome)} do mapa" title="Tirar do mapa">${B.ph('x')}</button></div>`).join('')}</div></section>` : ''; }).join('')}` : '<p class="qg-muted">Nenhum conteúdo estudado ainda. Cada um aparece aqui depois da primeira sessão ou revisão.</p>'}`;
        B.hydrate(mapBox);
    }
    /* Minissessão de um conteúdo: usa a revisão marcada ou cria uma na hora. */
    function mini(subjectId, topicId) {
        const { subject, topic } = window.KingMaterias.find(subjectId, topicId);
        if (!topic) return;
        const active = activeOf(subject, topic);
        const item = active || normalizarItemRevisao({ id: Date.now(), materia: subject.subject, materiaIds: [subject.id], assunto: topic.nome, topicId: topic.id, motivos: ['reforcar'], origem: 'mapa', dataEstudo: today(), dataAlvo: today(), status: 'pendente', criadoEm: Date.now() });
        start({ list: [{ kind: 'review', id: item.id, key: `review-${item.id}`, due: today(), subject, topic, minutes: Core.MINUTES.review, ...(active ? {} : { item }) }], title: topic.nome });
    }
    /* "Revisei" no Caderno de Revisão: conta como revisão do conteúdo (usa a marcada ou cria uma). */
    function rateTopic(subjectId, topicId, answer, options = {}) {
        const { subject, topic } = window.KingMaterias.find(subjectId, topicId);
        if (!topic) return null;
        let item = activeOf(subject, topic);
        const created = !item;
        if (created) { item = normalizarItemRevisao({ id: Date.now(), materia: subject.subject, materiaIds: [subject.id], assunto: topic.nome, topicId: topic.id, motivos: ['reforcar'], origem: options.via || 'caderno', dataEstudo: today(), dataAlvo: today(), status: 'pendente', criadoEm: Date.now() }); appData.revisoesItems.push(item); }
        if (!created && lockedBy(item)) return { locked: true, date: dueOf(item) };
        const result = rate(item.id, answer, options);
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
    function refresh() { render(); renderMap(); redrawSettings(); window.KingErros?.render(); window.KingMaterias?.render(); window.KingHoje?.render?.(); atualizarIndicadoresNavegacao(); }
    window.addEventListener('king-master-section', event => { if (event.detail === 'revisoes') render(); if (event.detail === 'mapa-memoria') renderMap(); });
    window.addEventListener('king-master-data-changed', () => { if (!run) { render(); renderMap(); } });
    window.KingRevisoes = { openOutside, askDone, openSettings, autoCatchUp, applyMoves, saveAgenda, openAgenda, openDates, openDatesFor, openTopicDates, addDate, moveDate, removeDate, applyIntervals, backToAutomatic, spread, organize, propose, dueOf, render, renderMap, view, rate, rateTopic, start, startError, mini, strength, mapRows };
    render(); renderMap();
})();
