/* Cronômetro em tela cheia, seletor visual de assunto e resumo da sessão. */
(() => {
    const Core = window.KingChecklistCore, UI = window.KingUI, B = window.KingBase, M = window.KingMaterias, focus = document.getElementById('estudoFoco');
    if (!Core || !UI || !B || !M || !focus) return;
    const { esc, hm } = UI, $ = id => document.getElementById(id);
    if (!Number(appData.saturdayGoalMinutes)) { appData.saturdayGoalMinutes = 180; if (Number(appData.dailyGoalMinutes) === 240) appData.dailyGoalMinutes = 300; }
    const segment = () => { if (!appData.studySegment || typeof appData.studySegment !== 'object') appData.studySegment = {}; const seg = appData.studySegment; if (!Core.TYPES[seg.tipo]) seg.tipo = 'teoria'; return seg; };
    const subjectId = () => $('activeSubjectSelect').value;
    /* Vários assuntos nos três tipos (teoria, questões, revisão), até de conteúdos diferentes da mesma matéria.
       seg.marcados: [{ topicId, itemId }] (itemId vazio = o conteúdo inteiro). Sem marcados: vale topicId/itemId (um só). */
    function marks(seg) {
        if (Array.isArray(seg.marcados) && seg.marcados.length) return seg.marcados.map(m => ({ topicId: String(m.topicId || ''), itemId: String(m.itemId || '') }));
        if (seg.tipo === 'revisao' && Array.isArray(seg.itens) && seg.itens.length) return seg.itens.map(id => ({ topicId: String(seg.topicId || ''), itemId: String(id) }));
        return seg.topicId ? [{ topicId: String(seg.topicId), itemId: String(seg.itemId || '') }] : [];
    }
    const picked = seg => marks(seg).filter(m => String(m.topicId) === String(seg.topicId || '')).map(m => m.itemId).filter(Boolean);
    const markKey = m => `${m.topicId}|${m.itemId}`;
    /* Marca ou desmarca. O conteúdo inteiro e os assuntos dele não ficam juntos. Nunca corta o tempo: no fim ele é dividido. */
    function toggleMark(topicId, itemId) {
        const seg = segment(), list = marks(seg), mark = { topicId: String(topicId), itemId: String(itemId || '') }, has = list.some(m => markKey(m) === markKey(mark));
        let next = has ? list.filter(m => markKey(m) !== markKey(mark)) : [...list.filter(m => m.topicId !== mark.topicId || (mark.itemId ? m.itemId : false)), mark];
        if (!next.length) next = [{ topicId: String(topicId), itemId: '' }];
        Object.assign(seg, { marcados: next, topicId: next[0].topicId, itemId: next[0].itemId, itens: [] });
        saveAppData(); render(true);
    }
    /* "Estados Físicos + 2 assuntos" */
    function markName(m) { const { topic } = M.find(subjectId(), m.topicId), item = itemOf(topic, m.itemId); return item?.nome || topic?.nome || ''; }
    const current = () => M.find(subjectId(), segment().topicId);
    const itemOf = (topic, itemId) => topic && itemId ? Core.items(topic).find(item => String(item.id) === String(itemId)) : null;
    const goal = (date = new Date()) => Math.max(1, Number(date.getDay() === 6 ? appData.saturdayGoalMinutes : appData.dailyGoalMinutes) || 300) * 60;
    const queue = () => appData.pendingStudySessions || [];
    const parts = () => segment().grupo ? queue().filter(item => item.grupo === segment().grupo) : [];
    const todaySeconds = () => appData.historyItems.filter(item => dataHistoricoISO(item) === dataLocalISO()).reduce((n, item) => n + (Number(item.tempoSegundos) || 0), 0);

    /* ---------- seletor em 3 toques ---------- */
    function recents() {
        const seen = new Set(), out = [];
        for (const entry of [...appData.historyItems].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))) {
            const { subject, topic } = M.find(entry.subjectId, entry.topicId), id = `${topic?.id}|${entry.itemId || ''}`;
            if (!topic || seen.has(id)) continue;
            seen.add(id); out.push({ subject, topic, item: itemOf(topic, entry.itemId) });
            if (out.length === 5) break;
        }
        return out;
    }
    function pick({ title = 'O que você vai estudar?', start = '', onlyTopic = false, whole = true } = {}, done) {
        const state = { subject: String(start || ''), topic: '', query: '' }, last = recents();
        const node = UI.modal('estudoPick', title, '<div class="ep"></div>', '', true), root = node.querySelector('.ep');
        const line = ({ subject, topic, item }) => `<button type="button" class="ep-line" data-done data-subject="${esc(subject.id)}" data-topic="${esc(topic.id)}" data-item="${esc(onlyTopic ? '' : item?.id || '')}" ${M.color(subject)}>${M.topicIcon(subject, topic, 38)}<span><b>${esc(item && !onlyTopic ? item.nome : topic.nome)}</b><small>${esc(item && !onlyTopic ? `${subject.subject}, ${topic.nome}` : subject.subject)}</small></span></button>`;
        const found = () => Core.search(appData.cycleItems, state.query, 14).filter((hit, i, all) => !onlyTopic || all.findIndex(other => other.topic === hit.topic) === i).map(line).join('') || '<p class="qg-muted">Nada encontrado.</p>';
        function body() {
            const { subject, topic } = M.find(state.subject, state.topic);
            if (topic) return `<button type="button" class="qg-pill" data-back="subject">${B.ph('caret-left')} ${esc(subject.subject)}</button><div class="ep-head" ${M.color(subject)}>${M.topicIcon(subject, topic, 52)}<h3>${esc(topic.nome)}</h3></div><div class="ep-list" ${M.color(subject)}><button type="button" class="ep-line" data-done data-subject="${esc(subject.id)}" data-topic="${esc(topic.id)}" data-item=""><i class="ep-dot"></i><span><b>O conteúdo inteiro</b></span></button>${Core.items(topic).map(item => `<button type="button" class="ep-line" data-done data-subject="${esc(subject.id)}" data-topic="${esc(topic.id)}" data-item="${esc(item.id)}"><i class="ep-dot${item.feito ? ' on' : ''}">${item.feito ? B.ICONS.check : ''}</i><span><b>${esc(item.nome)}</b></span></button>`).join('')}</div>`;
            if (subject) return `<button type="button" class="qg-pill" data-back="home">${B.ph('caret-left')} Matérias</button><div class="ep-head" ${M.color(subject)}>${B.icon(subject.subject, 52)}<h3>${esc(subject.subject)}</h3></div><div class="ep-list" ${M.color(subject)}>${whole && !onlyTopic ? `<button type="button" class="ep-line" data-done data-subject="${esc(subject.id)}" data-topic="" data-item=""><i class="ep-dot"></i><span><b>Sem conteúdo específico</b></span></button>` : ''}${(subject.topicos || []).map(entry => `<button type="button" class="ep-line" data-go-topic="${esc(entry.id)}">${M.topicIcon(subject, entry, 38)}<span><b>${esc(entry.nome)}</b></span>${M.pill(Core.status(entry))}</button>`).join('')}</div>`;
            return `${last.length ? `<h3 class="qg-kick">Continuar de onde parei</h3>${line(last[0])}${last.length > 1 ? `<h3 class="qg-kick">Recentes</h3><div class="ep-two">${last.slice(1).map(line).join('')}</div>` : ''}` : ''}<h3 class="qg-kick">Matérias</h3><div class="ep-grid">${appData.cycleItems.map(subject => `<button type="button" class="ep-card" data-go-subject="${esc(subject.id)}" ${M.color(subject)}>${B.icon(subject.subject, 50)}<b>${esc(subject.subject)}</b></button>`).join('')}</div>`;
        }
        function draw(keepSearch) {
            if (!keepSearch) root.innerHTML = `<label class="mt-search">${B.ph('magnifying-glass')}<input type="search" placeholder="Buscar, por exemplo: estequiometria" aria-label="Buscar conteúdo ou assunto" value="${esc(state.query)}"></label><div class="ep-body"></div>`;
            const target = root.querySelector('.ep-body');
            target.innerHTML = state.query.trim() ? `<div class="ep-list">${found()}</div>` : body();
            B.hydrate(root);
            node.querySelector('.modal-box').scrollTop = 0;
        }
        root.addEventListener('input', event => { state.query = event.target.value; draw(true); });
        root.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button) return;
            const data = button.dataset;
            if (data.back) { if (data.back === 'home') state.subject = ''; state.topic = ''; draw(); }
            else if (data.goSubject) { state.subject = data.goSubject; draw(); }
            else if (data.goTopic) { if (onlyTopic) { node.close(); done({ subjectId: state.subject, topicId: data.goTopic, itemId: '' }); } else { state.topic = data.goTopic; draw(); } }
            else if ('done' in data) { node.close(); done({ subjectId: data.subject, topicId: data.topic, itemId: data.item }); }
        });
        draw();
        return node;
    }

    /* ---------- tempo que o aluno quer estudar ---------- */
    const targetMinutes = () => Number($('inputHours').value) * 60 + Number($('inputMinutes').value);
    function setTarget(value) {
        const minutes = Math.max(0, Math.min(720, Math.floor(Number(value) || 0))), left = minutes * 60 - segundosDoBloco();
        $('inputHours').value = Math.floor(minutes / 60); $('inputMinutes').value = minutes % 60; $('inputSeconds').value = 0;
        if ($('timerGoalActions').classList.contains('active')) stopAlarm();
        // Meta nova já passada não toca na hora; meta à frente volta a avisar.
        alarmTriggered = minutes > 0 && left <= 0;
        if (isRunning) { cancelarAvisoMetaTimer(); if (minutes > 0 && left > 0) prepararAvisoMetaTimer(left); }
        sincronizarTempo(); updateProgress(); saveAppData(); render(true);
    }
    const goalHtml = () => { const minutes = targetMinutes(); return `<div class="tg" role="group" aria-label="Tempo de estudo"><span class="tg-title">Tempo de estudo</span><label><input type="number" inputmode="numeric" min="0" max="12" data-tg-h value="${Math.floor(minutes / 60)}" aria-label="Horas">h</label><label><input type="number" inputmode="numeric" min="0" max="59" data-tg-m value="${minutes % 60}" aria-label="Minutos">min</label><div class="tg-quick">${[0, 25, 50, 90].map(value => `<button type="button" class="qg-pill${minutes === value ? ' on' : ''}" data-tg="${value}" aria-pressed="${minutes === value}">${value ? `${value} min` : 'Livre'}</button>`).join('')}</div></div>`; };
    document.addEventListener('click', event => { const button = event.target.closest?.('[data-tg]'); if (button) setTarget(button.dataset.tg); });
    document.addEventListener('change', event => { const box = event.target.closest?.('.tg'); if (box) setTarget(Number(box.querySelector('[data-tg-h]').value) * 60 + Number(box.querySelector('[data-tg-m]').value)); });

    /* ---------- tela de foco ---------- */
    let wasFocused = null, painted = '';
    function openFocus() { if (!focus.hidden) return; wasFocused = document.activeElement; focus.hidden = false; document.documentElement.classList.add('fc-open'); render(true); $('playPauseBtn').focus(); }
    function closeFocus() { if (focus.hidden) return; if (zen) modoFoco(false); focus.querySelector('.fc-thought')?.remove(); focus.hidden = true; document.documentElement.classList.remove('fc-open'); wasFocused?.focus?.(); window.KingHoje?.render?.(); }
    /* Texto que muda a cada segundo: sem refazer botões. */
    function tick() {
        const target = targetMinutes() * 60, rest = Math.ceil(target - segundosDoBloco()), today = todaySeconds() + (currentMode === 'estudo' ? Math.floor(currentSeconds) : 0) + parts().reduce((n, p) => n + p.seconds, 0);
        const set = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
        focus.classList.toggle('run', isRunning);
        focus.toggleAttribute('data-free', !target);
        set('fcState', isRunning ? 'Estudando' : currentSeconds >= 5 ? 'Pausado' : 'Pronto para começar');
        set('fcLeft', !target ? 'Tempo livre' : rest <= 0 ? 'Tempo cumprido' : `Faltam ${rest < 60 ? `${rest} s` : hm(Math.ceil(rest / 60) * 60)}${isRunning ? ` · termina às ${new Date(Date.now() + rest * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}`);
        set('fcSplit', splitText());
        set('fcToday', `${hm(today)} de ${hm(goal()).replace('h00', 'h')}`);
        $('fcTodayBar').style.width = `${Math.min(100, today / goal() * 100)}%`;
    }
    /* "Teoria 11min · Questões 4min": trechos guardados do bloco + o que está correndo agora. */
    function splitByType() {
        const out = {};
        for (const p of parts()) { const tipo = Core.TYPES[p.tipoEstudo] ? p.tipoEstudo : 'teoria'; out[tipo] = (out[tipo] || 0) + (Number(p.seconds) || 0); }
        if (currentMode === 'estudo' && currentSeconds > 0) out[segment().tipo] = (out[segment().tipo] || 0) + Math.floor(currentSeconds);
        return out;
    }
    const minutos = seconds => seconds < 60 ? `${Math.floor(seconds)}s` : hm(Math.floor(seconds / 60) * 60).replace(/^0h/, '');
    function splitText() {
        const out = splitByType(), tipos = Object.keys(Core.TYPES).filter(tipo => out[tipo] >= 1);
        return tipos.length > 1 ? tipos.map(tipo => `${Core.TYPES[tipo]} ${minutos(out[tipo])}`).join(' · ') : '';
    }
    function render(force) {
        tick();
        const { subject, topic } = current(), seg = segment(), item = itemOf(topic, seg.itemId), list = parts(), all = marks(seg), marked = picked(seg), many = true, more = all.length - 1, others = all.filter(m => m.topicId !== String(seg.topicId || '')), whole = all.some(m => m.topicId === String(seg.topicId || '') && !m.itemId);
        // Bloco do cronograma com assuntos anexados (só vale para a mesma matéria).
        const bloco = seg.bloco && subject && String(seg.bloco.subjectId) === String(subject.id) ? seg.bloco : null;
        const doBloco = bloco ? (bloco.conteudos || []).flatMap(c => { const t = M.find(subject.id, c.topicId).topic; return t ? Core.items(t).filter(i => c.assuntos.includes(String(i.id))).map(i => ({ t, i })) : []; }) : [];
        const link = /^https?:\/\//i.test(bloco?.material?.url || '') ? bloco.material.url : '';
        const key = JSON.stringify([subject?.id, topic?.id, item?.id, seg.tipo, currentMode, isRunning, list.length, marked.join(','), currentSeconds >= 5, $('inputHours').value, $('inputMinutes').value, bloco?.id, doBloco.map(x => x.i.feito), all.map(markKey).join(',')]);
        if (key === painted && !force) return;
        painted = key;
        focus.dataset.mode = currentMode;
        B.paint(focus, subject?.subject || '', subject ? corSegura(subject.color) : '');
        $('fcTopic').innerHTML = subject ? `${topic ? M.topicIcon(subject, topic, 52) : B.icon(subject.subject, 52)}<span><span class="fc-title">${esc((all[0] && markName(all[0])) || item?.nome || topic?.nome || subject.subject)}${more > 0 ? ` + ${more} ${more === 1 ? 'assunto' : 'assuntos'}` : ''}</span><small>${esc(item ? `${subject.subject}, ${topic.nome}` : topic ? subject.subject : 'Sem conteúdo específico')}</small><span class="fc-links">${topic && window.KingCadernos ? `<button type="button" class="qs-link fc-cad" data-fc-caderno data-subject="${esc(subject.id)}" data-topic="${esc(topic.id)}" data-item="${esc(item?.id || '')}">${B.ph('note-pencil')} Abrir caderno</button>` : ''}${link ? `<a class="qs-link fc-cad" href="${esc(link)}" target="_blank" rel="noopener">${B.ph('link-simple')} Abrir material</a>` : ''}</span></span>` : '<span><span class="fc-title">Escolha o assunto</span><small>O tempo vai para a matéria certa.</small></span>';
        $('fcTypes').innerHTML = Object.entries(Core.TYPES).map(([id, label]) => `<button type="button" class="${seg.tipo === id ? 'on' : ''}" data-fc-type="${id}" aria-pressed="${seg.tipo === id}">${label}</button>`).join('');
        $('fcAlarm').innerHTML = goalHtml();
        const items = topic && currentMode === 'estudo' ? Core.items(topic) : [], scroll = $('fcItems').querySelector('.fc-items:not(.fc-bloco)')?.scrollTop || 0;
        const mine = currentMode === 'estudo' ? doBloco : [];
        $('fcItems').hidden = !items.length && !mine.length && !(topic && currentMode === 'estudo');
        $('fcItems').innerHTML = (mine.length ? `<h3>Deste bloco</h3><div class="fc-items fc-bloco">${mine.map(({ t, i }) => { const on = String(t.id) === String(topic?.id) && String(i.id) === String(item?.id); return `<button type="button" class="${on ? 'on' : ''}" data-fc-bt="${esc(t.id)}" data-fc-bi="${esc(i.id)}" aria-pressed="${on}"><span>${esc(i.nome)}<small>${esc(t.nome)}</small></span>${i.feito ? `<span data-ph="check-circle" title="Já estudado"></span>` : ''}</button>`; }).join('')}</div>` : '') + (items.length ? `<h3>${seg.tipo === 'revisao' ? 'O que você está revisando' : 'O que você está estudando'} <small>(pode marcar vários)</small></h3><div class="fc-items fc-many"><button type="button" class="${whole ? 'on' : ''}" data-fc-whole aria-pressed="${whole}"><i class="fc-check">${whole ? B.ICONS.check : ''}</i><span>O conteúdo inteiro</span></button>${items.map(entry => { const on = marked.includes(String(entry.id)); return `<button type="button" class="${on ? 'on' : ''}" data-fc-item="${esc(entry.id)}" aria-pressed="${on}">${many ? `<i class="fc-check">${on ? B.ICONS.check : ''}</i>` : ''}<span>${esc(entry.nome)}</span>${entry.feito ? `<span data-ph="check-circle" title="Já estudado"></span>` : ''}</button>`; }).join('')}</div>` : '') + (topic && currentMode === 'estudo' ? `${others.length ? `<h3>De outros conteúdos</h3><div class="fc-others">${others.map(m => `<span class="qg-pill">${esc(markName(m))}<button type="button" data-fc-off="${esc(markKey(m))}" aria-label="Tirar ${esc(markName(m))}">${B.ph('x')}</button></span>`).join('')}</div>` : ''}<button type="button" class="qs-link fc-more" data-fc-more>${B.ph('plus')} Assunto de outro conteúdo</button>` : '');
        if (items.length) $('fcItems').querySelector('.fc-items:not(.fc-bloco)').scrollTop = scroll;
        $('fcParts').textContent = list.length ? `${list.length} ${list.length === 1 ? 'trecho guardado' : 'trechos guardados'}: ${hm(list.reduce((n, p) => n + p.seconds, 0))}` : '';
        $('fcSwitch').hidden = currentMode !== 'estudo';
        $('fcSwitch').querySelector('b').textContent = subject ? 'Trocar assunto' : 'Escolher assunto';
        $('fcDrop').hidden = $('endSessionBtnDash').hidden = currentMode !== 'estudo' || (currentSeconds < 5 && !list.length);
        $('playPauseBtn').setAttribute('aria-label', isRunning ? 'Pausar' : 'Começar');
        const n = pendentes().length, conta = $('fcThought').querySelector('.fc-count');
        conta.hidden = !n; conta.textContent = n;
        $('fcZen').setAttribute('aria-pressed', String(zen));
        $('fcZen').querySelector('span:not([data-ph])').textContent = zen ? 'Sair do modo foco' : 'Modo foco';
        B.hydrate(focus);
    }
    function setSegment(subject, topic = '', item = '', tipo = '') {
        const hit = M.find(subject, topic);
        $('activeSubjectSelect').value = hit.subject ? String(hit.subject.id) : String(subject || '');
        Object.assign(segment(), { topicId: hit.topic?.id || '', itemId: hit.topic && item ? item : '', itens: [], marcados: [] }, Core.TYPES[tipo] ? { tipo } : {});
        saveAppData(); render(true);
    }
    /* Guarda o trecho que está correndo e segue contando no próximo, sem parar o relógio. */
    function cut() {
        if (currentMode !== 'estudo') return;
        tickTimer();
        const seconds = Math.floor(currentSeconds), seg = segment(), now = Date.now();
        if (seconds < 5) return;
        seg.grupo ||= UI.uid('grupo');
        appData.pendingStudySessions = [...queue(), ...Core.splitReview({ id: `sessao-${now}-${Math.random().toString(36).slice(2, 8)}`, seconds, ...trechoDeEstudoAtual(), subjectId: subjectId(), origem: 'troca-assunto', createdAt: now, grupo: seg.grupo, scheduleWeekKey: '', scheduleBlockId: '', scheduleCreditNeeded: false, holdsTimer: false, deferredAt: now })];
        appData.pendingStudySession = appData.pendingStudySessions[0];
        // O trecho vai para a fila, mas o relógio visível continua no total do bloco (segundosDoBloco).
        currentSeconds = 0; lastTickTime = now;
        updateProgress(); renderizarAvisoSessaoPendente();
    }
    const switchTopic = () => pick({ title: subjectId() ? 'Trocar assunto' : undefined, start: subjectId() }, next => {
        // Sem matéria escolhida, o tempo já contado vai para a que acabou de ser escolhida.
        if (subjectId()) cut();
        setSegment(next.subjectId, next.topicId, next.itemId);
        if (parts().length) showToast('Trecho guardado. O novo assunto já está contando.');
    });
    function study(subject, topic = '', item = '', tipo = 'teoria', quiet = false) {
        if (currentMode !== 'estudo') setMode('estudo');
        if (segment().bloco && String(segment().bloco.subjectId) !== String(subject)) segment().bloco = null;
        if (subjectId() && (subjectId() !== String(subject) || String(segment().topicId || '') !== String(topic || ''))) cut();
        setSegment(subject, topic, item, tipo);
        if (!isRunning) toggleTimer();
        if (!quiet) openFocus();
    }
    /* Começa ou pausa sem abrir a tela cheia. */
    const play = () => isRunning || currentMode !== 'estudo' || subjectId() ? toggleTimer() : pick({}, next => study(next.subjectId, next.topicId, next.itemId, 'teoria', true));
    const start = () => { if (isRunning || currentSeconds >= 5 || parts().length) return openFocus(); pick({}, next => study(next.subjectId, next.topicId, next.itemId)); };
    function end() {
        if (currentSeconds < 5 && parts().length) { if (isRunning) toggleTimer(); currentSeconds = 0; updateProgress(); return finish(); }
        encerrarSessaoDashboard(); render(true);
    }
    function drop() {
        const node = UI.modal('fcDropModal', 'Descartar esta sessão?', '<p>O tempo desta sessão sai dos totais e não fica registrado em nenhuma matéria.</p>', '<button type="button" class="qg-btn light" data-close>Voltar</button><button type="button" class="qg-btn danger" data-ok>Descartar</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => {
            const ids = new Set(parts().map(item => String(item.id)));
            appData.pendingStudySessions = queue().filter(item => !ids.has(String(item.id)));
            appData.pendingStudySession = queue()[0] || null;
            appData.resolvedStudySessionIds = [...appData.resolvedStudySessionIds, ...ids].slice(-40);
            fimDoBloco();
            node.close(); executarResetTimer(); recalcularTotaisEstudo(); saveAppData(); renderizarAvisoSessaoPendente(); render(true); closeFocus();
            showToast('Sessão descartada.');
        });
    }

    /* ---------- folha de distrações: anota sem pausar; no fim do bloco, a lista "Para depois" ---------- */
    const paraDepois = () => { if (!Array.isArray(appData.paraDepois)) appData.paraDepois = []; return appData.paraDepois; };
    const pendentes = () => paraDepois().filter(item => !item.feito);
    const blocoStats = () => { const seg = segment(), out = {}; for (const [campo, de] of [['distracoes', 'distracoes'], ['foraSegundos', 'foraSeg'], ['foraDescontado', 'foraDesc']]) if (Number(seg[de]) > 0) out[campo] = Number(seg[de]); return out; };
    const fimDoBloco = () => Object.assign(segment(), { grupo: '', bloco: null, blocoId: '', distracoes: 0, foraSeg: 0, foraDesc: 0 });
    function anotarPensamento() {
        if (focus.hidden) return;
        const aberto = focus.querySelector('.fc-thought');
        if (aberto) return aberto.querySelector('input').focus();
        const voltar = () => { caixa.remove(); $('playPauseBtn').focus(); };
        const caixa = document.createElement('form');
        caixa.className = 'fc-thought'; caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-label', 'Anotar pensamento');
        caixa.innerHTML = `<label><b>${B.ph('note-pencil')} Para depois</b><input class="qg-input" maxlength="300" autocomplete="off" enterkeyhint="done" placeholder="Ex.: pesquisar tal coisa" aria-label="Pensamento para depois"></label><small>Enter guarda e volta ao estudo. O cronômetro não para.</small>`;
        caixa.addEventListener('submit', event => {
            event.preventDefault();
            const texto = caixa.querySelector('input').value.trim().slice(0, 300), seg = segment();
            if (texto) {
                seg.blocoId ||= UI.uid('bloco');
                paraDepois().push({ id: UI.uid('depois'), texto, em: Date.now(), bloco: seg.blocoId });
                seg.distracoes = (Number(seg.distracoes) || 0) + 1;
                saveAppData(); showToast('Guardado para depois.');
            }
            voltar(); render(true);
        });
        caixa.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); voltar(); } });
        focus.append(caixa); B.hydrate(caixa);
        caixa.querySelector('input').focus();
    }
    /* Marcar como feito, apagar ou mandar para a Agenda (hoje). Tudo com desfazer. */
    function listaDepois(caixa) {
        if (!caixa) return;
        const desenhar = () => {
            const lista = pendentes();
            caixa.hidden = !lista.length;
            caixa.innerHTML = lista.length ? `<h3>${B.ph('note-pencil')} Para depois <small>(${lista.length})</small></h3><ul>${lista.map(item => `<li data-depois-id="${esc(item.id)}"><span>${esc(item.texto)}</span><button type="button" class="qg-round" data-dp-acao="feito" aria-label="Feito: ${esc(item.texto)}" title="Feito">${B.ph('check')}</button><button type="button" class="qg-round" data-dp-acao="agenda" aria-label="Mandar para a Agenda: ${esc(item.texto)}" title="Mandar para a Agenda">${B.ph('calendar-blank')}</button><button type="button" class="qg-round" data-dp-acao="apagar" aria-label="Apagar: ${esc(item.texto)}" title="Apagar">${B.ph('trash')}</button></li>`).join('')}</ul>` : '';
            B.hydrate(caixa);
        };
        caixa.addEventListener('click', event => {
            const botao = event.target.closest('[data-dp-acao]'), id = event.target.closest('[data-depois-id]')?.dataset.depoisId, item = paraDepois().find(x => x.id === id);
            if (!botao || !item) return;
            const antes = { depois: structuredClone(paraDepois()), agenda: [...(appData.agendamentoItems || [])] }, acao = botao.dataset.dpAcao;
            if (acao === 'apagar') appData.paraDepois = paraDepois().filter(x => x.id !== id);
            else item.feito = acao === 'agenda' ? 'agenda' : Date.now();
            if (acao === 'agenda') appData.agendamentoItems = [...(appData.agendamentoItems || []), { id: Date.now() + Math.floor(Math.random() * 1000), title: item.texto, date: dataLocalISO(), time: '', type: 'Estudo', description: 'Da folha de distrações do cronômetro', completed: false }];
            saveAppData(); if (acao === 'agenda') { window.renderizarAgendamento?.(); window.atualizarIndicadoresNavegacao?.(); }
            desenhar();
            mostrarDesfazer({ apagar: 'Apagado.', feito: 'Feito.', agenda: 'Mandado para a Agenda de hoje.' }[acao], () => { appData.paraDepois = antes.depois; appData.agendamentoItems = antes.agenda; saveAppData(); window.renderizarAgendamento?.(); if (caixa.isConnected) desenhar(); });
        });
        desenhar();
    }

    /* ---------- modo foco: tela cheia só com o cronômetro, o assunto e a folha de distrações ---------- */
    let zen = false, saiuEm = 0;
    async function modoFoco(ligar = !zen) {
        zen = ligar;
        focus.classList.toggle('zen', ligar);
        if (ligar) { try { if (!document.fullscreenElement) await focus.requestFullscreen?.(); } catch { /* sem tela cheia (ex.: iPhone): segue no modo foco */ } }
        else if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* já saiu */ } }
        render(true);
    }
    // Sair da tela cheia (Esc) sai do modo foco; trocar de aba não (a pergunta da saída aparece na volta).
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && zen && !document.hidden) { zen = false; focus.classList.remove('zen'); render(true); } });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) { if (zen && isRunning && currentMode === 'estudo') saiuEm = Date.now(); return; }
        if (!saiuEm) return;
        const fora = (Date.now() - saiuEm) / 1000;
        saiuEm = 0;
        perguntarSaida(fora);
    });
    function perguntarSaida(fora) {
        const s = Core.saida(fora);
        if (!s) return;
        const seg = segment();
        seg.foraSeg = (Number(seg.foraSeg) || 0) + s.segundos; saveAppData();
        const node = UI.modal('fcSaiu', `Você saiu por ${s.texto}`, '<p>O cronômetro continuou contando enquanto você estava em outra aba ou janela. Esse tempo fora aparece à parte no Desempenho.</p>', '<button type="button" class="qg-btn light" data-saiu="estudo">Era do estudo</button><button type="button" class="qg-btn" data-saiu="descontar">Descontar do tempo</button>');
        node.addEventListener('click', event => {
            const botao = event.target.closest('[data-saiu]');
            if (!botao) return;
            if (botao.dataset.saiu === 'descontar') {
                tickTimer();
                const d = Core.descontar(currentSeconds, s.segundos);
                currentSeconds = d.segundos; lastTickTime = Date.now();
                segment().foraDesc = (Number(segment().foraDesc) || 0) + d.tirado;
                sincronizarTempo(); updateProgress(); saveAppData();
                showToast(`${s.texto} ${s.segundos < 60 ? 'descontados' : 'descontados do tempo'}.`);
            }
            node.close(); render(true);
        });
    }

    /* ---------- resumo: um cartão para cronômetro e registro manual ---------- */
    const rowName = row => { const { subject, topic } = M.find(row.subjectId, row.topicId), item = itemOf(topic, row.itemId); return { subject, topic, item, name: item?.nome || topic?.nome || row.name || (subject ? 'Sem conteúdo específico' : row.subjectId === ID_REDACAO ? 'Redação' : 'Escolher assunto') }; };
    const step = (field, value, label) => `<span class="es-step"><small>${label}</small><button type="button" data-step="${field}" data-by="-1" aria-label="Menos: ${label}">${B.ph('minus')}</button><input type="number" inputmode="numeric" min="0" max="1080" data-field="${field}" value="${value}" aria-label="${label}"><button type="button" data-step="${field}" data-by="1" aria-label="Mais: ${label}">${B.ph('plus')}</button></span>`;
    function rowHtml(row, i, removable, lockMinutes, groupTotal = false) {
        const { subject, topic, name } = rowName(row);
        return `<section class="es-row" data-row="${i}" ${subject ? M.color(subject) : ''}><div class="qg-row">${subject ? topic ? M.topicIcon(subject, topic, 44) : B.icon(subject.subject, 44) : ''}<button type="button" class="es-name" data-pick><b>${esc(name)}</b><small>${esc(subject?.subject || 'Toque para escolher')}</small></button>${removable ? `<button type="button" class="es-x" data-remove aria-label="Tirar este trecho">${B.ph('trash')}</button>` : ''}</div>
            <div class="qg-row">${Object.entries(Core.TYPES).map(([id, label]) => `<button type="button" class="qg-pill${row.tipo === id ? ' on' : ''}" data-type="${id}" aria-pressed="${row.tipo === id}">${label}</button>`).join('')}</div>
            <div class="es-steps">${lockMinutes ? `<span class="es-step"><small>Minutos</small><b class="qg-n">${row.minutes}</b></span>` : step('minutes', row.minutes, 'Minutos')}${row.tipo === 'teoria' || groupTotal ? '' : step('q', row.q, 'Questões') + step('h', row.h, 'Acertos')}</div></section>`;
    }
    function bindRows(node, rows, draw) {
        const list = node.querySelector('[data-rows]');
        list.addEventListener('click', event => {
            const button = event.target.closest('button'), row = rows[Number(event.target.closest('[data-row]')?.dataset.row)];
            if (!button || !row) return;
            const data = button.dataset;
            if ('pick' in data) return void pick({ start: row.subjectId }, next => { Object.assign(row, next); draw(); });
            if ('remove' in data) rows.splice(rows.indexOf(row), 1);
            if (data.type) row.tipo = data.type;
            if (data.step) {
                const minutes = data.step === 'minutes';
                row[data.step] = Math.max(minutes ? 1 : 0, (Number(row[data.step]) || 0) + Number(data.by) * (minutes ? 5 : 1));
                if (minutes) row.touched = true;
                if (data.step === 'h') row.q = Math.max(row.q, row.h);
                if (data.step === 'q') row.h = Math.min(row.h, row.q);
            }
            draw();
        });
        list.addEventListener('change', event => {
            const field = event.target.dataset.field, row = rows[Number(event.target.closest('[data-row]')?.dataset.row)];
            if (!field || !row) return;
            row[field] = Math.max(0, Math.floor(Number(event.target.value) || 0));
            if (field === 'minutes') row.touched = true;
            draw();
        });
    }
    const problem = rows => rows.some(row => row.tipo !== 'teoria' && row.h > row.q) ? 'Os acertos não podem passar do total de questões.' : rows.some(row => !(row.minutes >= 1) && !(row.seconds >= 5)) ? 'Cada trecho precisa de pelo menos 1 minuto.' : '';
    function details(row) {
        const { topic } = rowName(row), q = row.tipo === 'teoria' ? 0 : row.q, h = row.tipo === 'teoria' ? 0 : row.h;
        return { ...(row.pending?.trechoSegundos ? { trechoSegundos: row.pending.trechoSegundos, divididoEm: row.pending.divididoEm } : {}), subjectId: row.subjectId, topicId: row.topicId, itemId: row.itemId, assunto: topic?.nome || row.name || '', atividade: 'estudo', tipoEstudo: row.tipo, study: { questoes: q, acertos: h, erros: q - h }, autoReview: Boolean(topic) && appData.studyLogging.autoReview !== false, reviewDelayDays: 7 };
    }
    const KEYS = ['historyItems', 'cycleItems', 'revisoesItems', 'totalStudySeconds', 'weeklyChart', 'pendingStudySessions', 'pendingStudySession', 'resolvedStudySessionIds', 'studySchedule', 'activeScheduleBlock'];
    const snapshot = () => structuredClone(Object.fromEntries(KEYS.map(key => [key, appData[key]])));
    const refresh = () => { M.render(); renderizarRevisoes(); updateProgress(); renderizarAvisoSessaoPendente(); window.KingHoje?.render?.(); };
    const restore = before => { Object.assign(appData, before); saveAppData(); refresh(); };

    function celebrateDay(before, studied = []) {
        const total = goal(), from = Math.min(100, before / total * 100), after = todaySeconds(), to = Math.min(100, after / total * 100), root = document.documentElement;
        const node = UI.modal('estudoDone', 'Sessão salva', `<div class="es-done">${B.ring(to, 168, `<b class="qg-n">${hm(after)}</b><small>de ${hm(total)} hoje</small>`)}<p>${after >= total ? 'Meta do dia batida.' : `Faltam ${hm(total - after)} para a meta de hoje.`}</p></div>`, `${studied.some(row => row.topicId) && window.KingFlashcards?.fromStudy ? `<button type="button" class="qg-btn light" data-cards>${B.ph('cards')} Criar cartões deste estudo</button>` : ''}<button type="button" class="qg-btn" data-close autofocus>Fechar</button>`);
        node.querySelector('[data-cards]')?.addEventListener('click', () => { node.close(); window.KingFlashcards.fromStudy(studied); });
        B.hydrate(node);
        const circle = node.querySelector('circle + circle');
        circle.style.animation = 'none';
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !['reduced', 'off'].includes(root.dataset.a11yMotion)) circle.animate([{ strokeDashoffset: 100 - from }, { strokeDashoffset: 100 - to }], { duration: 1100, easing: 'ease-out' });
    }
    function finish() {
        const list = [...queue()].filter(item => Number(item.seconds) >= 5).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        if (!list.length || $('estudoFinish')) return;
        const groups = {};
        const rows = list.map(item => { const { topic } = M.find(item.subjectId, item.topicId); return { pending: item, subjectId: String(item.subjectId || ''), topicId: topic?.id || '', itemId: item.itemId || '', name: topic ? '' : item.topic || '', tipo: Core.TYPES[item.tipoEstudo] ? item.tipoEstudo : 'teoria', seconds: item.seconds, minutes: Math.max(1, Math.round(item.seconds / 60)), q: 0, h: 0 }; });
        const node = UI.modal('estudoFinish', 'Como foi?', '<div class="es-total"></div><section class="es-depois" data-depois hidden></section><div class="es-rows" data-rows></div>', '<button type="button" class="qg-btn light" data-later>Registrar depois</button><button type="button" class="qg-btn es-save" data-save>Salvar</button>', true);
        /* Trecho dividido entre vários assuntos com questões: acertos no total (padrão) ou por assunto. */
        const groupOf = row => { const id = row.pending?.trecho, same = id ? rows.filter(r => r.pending?.trecho === id && r.tipo !== 'teoria') : []; return same.length > 1 && row.tipo !== 'teoria' ? { id, rows: same, g: groups[id] ||= { mode: 'total', q: 0, h: 0 } } : null; };
        const groupHtml = ({ id, rows: same, g }) => `<section class="es-group" data-group="${esc(id)}"><div class="qg-row"><b class="qg-sp">Questões destes ${same.length} assuntos</b><div class="qs-seg" role="group" aria-label="Como contar os acertos"><button type="button" data-gmode="total" aria-pressed="${g.mode === 'total'}">No total</button><button type="button" data-gmode="each" aria-pressed="${g.mode === 'each'}">Por assunto</button></div></div>${g.mode === 'total' ? `<div class="es-steps">${step('gq', g.q, 'Questões')}${step('gh', g.h, 'Acertos')}</div><small class="qg-muted">Divididas igualmente entre os assuntos.</small>` : ''}</section>`;
        const draw = () => {
            node.querySelector('.es-total').innerHTML = `<b class="qg-n">${hm(rows.reduce((n, row) => n + (row.touched ? row.minutes * 60 : row.seconds), 0))}</b><span class="qg-muted">${rows.length === 1 ? 'nesta sessão' : `em ${rows.length} trechos`}</span>`;
            const shown = new Set();
            node.querySelector('[data-rows]').innerHTML = rows.map((row, i) => { const group = groupOf(row), head = group && !shown.has(group.id) ? (shown.add(group.id), groupHtml(group)) : ''; return head + rowHtml(row, i, rows.length > 1, false, group?.g.mode === 'total'); }).join('');
            B.hydrate(node);
        };
        node.querySelector('[data-rows]').addEventListener('click', event => {
            const box = event.target.closest('[data-group]'), button = event.target.closest('button');
            if (!box || !button) return;
            const g = groups[box.dataset.group];
            event.stopPropagation();
            if (button.dataset.gmode) g.mode = button.dataset.gmode;
            if (button.dataset.step === 'gq') { g.q = Math.max(0, g.q + Number(button.dataset.by)); g.h = Math.min(g.h, g.q); }
            if (button.dataset.step === 'gh') { g.h = Math.max(0, g.h + Number(button.dataset.by)); g.q = Math.max(g.q, g.h); }
            draw();
        }, true);
        node.querySelector('[data-rows]').addEventListener('change', event => {
            const box = event.target.closest('[data-group]'), field = event.target.dataset.field;
            if (!box || !field) return;
            const g = groups[box.dataset.group], value = Math.max(0, Math.floor(Number(event.target.value) || 0));
            event.stopPropagation();
            if (field === 'gq') { g.q = value; g.h = Math.min(g.h, g.q); } else { g.h = Math.min(value, Math.max(g.q, value)); g.q = Math.max(g.q, g.h); }
            draw();
        }, true);
        /* No total: as questões e os acertos do trecho vão divididos igualmente para cada assunto. */
        const applyGroups = () => { for (const [id, g] of Object.entries(groups)) { if (g.mode !== 'total') continue; const same = rows.filter(r => r.pending?.trecho === id && r.tipo !== 'teoria'); if (same.length < 2) continue; Core.splitHits(g.q, g.h, same.length).forEach((part, i) => { same[i].q = part.questoes; same[i].h = part.acertos; }); } };
        node.querySelector('[data-rows]').addEventListener('click', event => {
            if (!event.target.closest('[data-remove]')) return;
            const row = rows[Number(event.target.closest('[data-row]').dataset.row)], before = snapshot();
            removerSessaoPendente(row.pending.id);
            appData.resolvedStudySessionIds = [...appData.resolvedStudySessionIds, String(row.pending.id)].slice(-40);
            recalcularTotaisEstudo(); saveAppData();
            mostrarDesfazer('Trecho descartado.', () => { restore(before); if (node.isConnected) { rows.push(row); draw(); } });
        }, true);
        bindRows(node, rows, draw); draw(); listaDepois(node.querySelector('[data-depois]'));
        node.querySelector('[data-later]').addEventListener('click', () => { node.close(); adiarRegistroSessao(); fimDoBloco(); saveAppData(); closeFocus(); });
        node.querySelector('[data-save]').addEventListener('click', () => {
            applyGroups();
            const bad = problem(rows);
            if (bad) return showToast(bad, true);
            const before = snapshot(), was = todaySeconds();
            const stats = blocoStats();
            for (const [i, row] of rows.entries()) if (!registrarSessao(row.touched ? row.minutes * 60 : row.seconds, { ...details(row), ...(i ? {} : stats), pendingSession: { ...row.pending } })) return restore(before);
            fimDoBloco(); saveAppData();
            node.close(); stopAlarm(); closeFocus(); refresh();
            // Bloco de Revisão com conteúdos marcados: pergunta se as revisões deles foram feitas.
            const revisados = rows.filter(row => row.tipo === 'revisao' && row.topicId).map(row => ({ subjectId: row.subjectId, topicId: row.topicId, q: row.q, h: row.h }));
            const fechar = () => celebrateDay(was, rows);
            if (revisados.length && window.KingRevisoes?.askDone) window.KingRevisoes.askDone(revisados, fechar); else fechar();
        });
    }
    function manual(preset = {}) {
        const rows = [{ subjectId: preset.subjectId || '', topicId: preset.topicId || '', itemId: '', tipo: 'teoria', minutes: 30, q: 0, h: 0 }];
        let total = 30, equal = true;
        const node = UI.modal('estudoManual', 'Estudei sem cronômetro', `<div class="qg-row es-top"><label>Dia<input class="qg-input" type="date" data-date max="${dataLocalISO()}" value="${dataLocalISO()}"></label><label>Tempo total (min)<input class="qg-input" type="number" min="1" max="1080" data-total value="30"></label><div class="qg-row"><button type="button" class="qg-pill on" data-equal="1">Dividir igual</button><button type="button" class="qg-pill" data-equal="0">Ajustar</button></div></div><div class="es-rows" data-rows></div><button type="button" class="qg-btn light" data-add>${B.ph('plus')} Outro assunto</button>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn es-save" data-save>Salvar</button>', true);
        const draw = () => {
            if (equal) { const split = Core.split(total, rows.length); rows.forEach((row, i) => { row.minutes = split[i]; }); }
            else { total = rows.reduce((n, row) => n + row.minutes, 0); node.querySelector('[data-total]').value = total; }
            node.querySelector('[data-rows]').innerHTML = rows.map((row, i) => rowHtml(row, i, rows.length > 1, equal)).join('');
            node.querySelectorAll('[data-equal]').forEach(button => button.classList.toggle('on', (button.dataset.equal === '1') === equal));
            B.hydrate(node);
        };
        bindRows(node, rows, draw); draw();
        node.addEventListener('click', event => {
            const button = event.target.closest('[data-equal], [data-add]');
            if (!button) return;
            if (button.dataset.equal) { equal = button.dataset.equal === '1'; draw(); }
            else pick({ start: rows.at(-1).subjectId }, next => { rows.push({ ...next, tipo: 'teoria', minutes: 10, q: 0, h: 0 }); draw(); });
        });
        node.querySelector('[data-total]').addEventListener('change', event => { total = Math.max(1, Math.min(1080, Math.floor(Number(event.target.value) || 1))); event.target.value = total; equal = true; draw(); });
        node.querySelector('[data-save]').addEventListener('click', () => {
            const date = node.querySelector('[data-date]').value, bad = problem(rows);
            if (rows.some(row => !row.subjectId)) return showToast('Escolha o assunto de cada trecho.', true);
            if (bad) return showToast(bad, true);
            if (!date || date > dataLocalISO()) return showToast('Escolha um dia até hoje.', true);
            const before = snapshot(), was = todaySeconds();
            for (const row of rows) if (!registrarSessao(row.minutes * 60, { ...details(row), pendingSession: {}, dataISO: date, externalStudyTime: true, comentario: 'Registro manual.' })) return restore(before);
            node.close(); refresh();
            if (date === dataLocalISO()) celebrateDay(was);
            mostrarDesfazer(rows.length === 1 ? 'Estudo registrado.' : `${rows.length} assuntos registrados.`, () => restore(before));
        });
    }

    focus.addEventListener('click', event => {
        const data = event.target.closest('button')?.dataset;
        if (!data) return;
        if (data.fcType && data.fcType !== segment().tipo) { if (currentSeconds >= 60) cut(); const keep = marks(segment()); Object.assign(segment(), { tipo: data.fcType, itens: [], marcados: keep.length > 1 ? keep : [] }); saveAppData(); render(true); }
        if ('fcClose' in data) closeFocus();
        if ('fcCaderno' in data) window.KingCadernos?.abrirSobre(data.subject, data.topic, data.item);
    });
    $('fcSwitch').addEventListener('click', switchTopic);
    const ferramentas = document.createElement('div');
    ferramentas.className = 'fc-tools';
    ferramentas.innerHTML = `<button type="button" class="fc-tool" id="fcThought" aria-keyshortcuts="N" title="Anotar pensamento (tecla N)">${B.ph('note-pencil')}<span>Anotar pensamento</span><kbd>N</kbd><b class="fc-count" hidden></b></button><button type="button" class="fc-tool" id="fcZen" aria-pressed="false">${B.ph('arrows-out')}<span>Modo foco</span></button>`;
    focus.querySelector('.fc-ctrl').after(ferramentas);
    const dica = document.createElement('p');
    dica.className = 'fc-zen-tip';
    dica.innerHTML = `${B.ph('warning')} Um site não consegue bloquear outros sites ou programas. Para isso, use um bloqueador no navegador (ex.: LeechBlock) nos horários de estudo.`;
    focus.querySelector('.fc-stage').append(dica);
    B.hydrate(ferramentas); B.hydrate(dica);
    $('fcThought').addEventListener('click', anotarPensamento);
    $('fcZen').addEventListener('click', () => modoFoco());
    $('fcItems').addEventListener('click', event => {
        const mine = event.target.closest('[data-fc-bi]');
        if (mine) {
            const seg = segment(), t = mine.dataset.fcBt, i = mine.dataset.fcBi;
            if (String(seg.topicId) === t && String(seg.itemId) === i) return;
            if (seg.itemId || String(seg.topicId || '') !== t) cut();
            setSegment(subjectId(), t, i);
            $('fcItems').querySelector('.fc-bloco .on')?.focus();
            return;
        }
        const id = event.target.closest('[data-fc-item]')?.dataset.fcItem, seg = segment(), topicNow = String(seg.topicId || '');
        // Marcar ou desmarcar não corta o tempo: no fim, ele é dividido igualmente entre os assuntos marcados.
        if (id) { toggleMark(topicNow, id); $('fcItems').querySelector(`[data-fc-item="${CSS.escape(id)}"]`)?.focus(); return; }
        if (event.target.closest('[data-fc-whole]')) { toggleMark(topicNow, ''); $('fcItems').querySelector('[data-fc-whole]')?.focus(); return; }
        const off = event.target.closest('[data-fc-off]')?.dataset.fcOff;
        if (off) { const [t, i] = off.split('|'); toggleMark(t, i || ''); $('fcItems').querySelector('[data-fc-more]')?.focus(); return; }
        if (event.target.closest('[data-fc-more]')) pick({ title: 'Assunto de outro conteúdo', start: subjectId() }, next => {
            if (String(next.subjectId) !== String(subjectId())) return showToast('Escolha um assunto da mesma matéria. Para outra matéria, use Trocar assunto.', true);
            if (!next.topicId) return;
            const seg2 = segment(), list = marks(seg2), mark = { topicId: String(next.topicId), itemId: String(next.itemId || '') };
            if (list.some(m => markKey(m) === markKey(mark))) return;
            Object.assign(seg2, { marcados: [...list.filter(m => m.topicId !== mark.topicId || (mark.itemId ? m.itemId : false)), mark], itens: [] });
            saveAppData(); render(true);
        });
    });
    $('fcDrop').addEventListener('click', drop);
    $('endSessionBtnDash').addEventListener('click', end);
    $('playPauseBtn').addEventListener('click', () => setTimeout(render, 0));
    focus.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !document.querySelector('.king-modal')) { if (zen) modoFoco(false); else closeFocus(); }
        if ((event.key === 'n' || event.key === 'N') && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('input, textarea, select, [contenteditable="true"]') && !document.querySelector('.king-modal')) { event.preventDefault(); anotarPensamento(); }
    });
    setInterval(() => { if (currentMode !== 'estudo') setMode('estudo'); if (!document.hidden && !focus.hidden && !focus.contains(document.activeElement?.closest('.tg input'))) render(); }, 1000);
    window.KingEstudo = { anotarPensamento, modoFoco, perguntarSaida, paraDepois, listaDepois, minimize: closeFocus, splitByType, splitText, goalHtml, targetMinutes, setTarget, pick, start, study, play, manual, finish, end, openFocus, closeFocus, switchTopic, setSegment, segment, render, goal, todaySeconds, itemOf };
    render(true); updateProgress();
})();
