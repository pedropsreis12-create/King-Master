/* Tela Hoje, "Fechar o dia" e relatório do dia. */
(() => {
    const Core = window.KingTodayCore, Check = window.KingChecklistCore, UI = window.KingUI, box = document.getElementById('todayPanel');
    if (!Core || !Check || !UI || !box) return;
    const { esc, hm, br } = UI;
    const iso = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return dataLocalISO(d); };
    const historyOf = date => appData.historyItems.filter(item => dataHistoricoISO(item) === date);
    const subjectOf = item => appData.cycleItems.find(s => String(s.id) === String(item.subjectId));
    const list = name => Array.isArray(appData[name]) ? appData[name] : (appData[name] = []);
    const closure = date => list('dayClosures').find(item => item.id === date);

    function blocksOf(date) {
        const core = window.KingScheduleCore, d = new Date(`${date}T12:00:00`), week = core && appData.studySchedule?.weeks?.[core.monday(d)], day = d.getDay() || 7;
        return (week?.blocks || []).filter(block => Number(block.day) === day && block.status !== 'completed' && block.status !== 'skipped');
    }
    function carriedInto(date) {
        const before = new Date(`${date}T12:00:00`); before.setDate(before.getDate() - 1);
        const yesterday = dataLocalISO(before);
        // Dia não fechado e sem plano salvo: o que o cronograma previa e não foi feito vira pendência.
        if (!list('dayPlans').some(plan => plan.id === yesterday) && blocksOf(yesterday).length) {
            const missed = Core.build({ date: yesterday, blocks: blocksOf(yesterday), subjects: appData.cycleItems, isDone: Check.done });
            return Core.pending(missed, historyOf(yesterday)).map(item => ({ ...item, date: yesterday }));
        }
        const last = list('dayPlans').filter(plan => plan.id < date).sort((a, b) => b.id.localeCompare(a.id))[0];
        if (!last) return [];
        const since = appData.historyItems.filter(item => dataHistoricoISO(item) >= last.id);
        return (last.itens || []).filter(item => item.estado === 'adiado' ? (item.para || '') <= date : !Core.done(item, since)).map(item => ({ ...item, date: last.id }));
    }
    const build = (date, carried = carriedInto(date)) => Core.build({ date, blocks: blocksOf(date), subjects: appData.cycleItems, carried, isDone: Check.done });
    const planFor = date => list('dayPlans').find(plan => plan.id === date) || { ...build(date), auto: true };
    function savePlan(plan) { const { auto, ...data } = plan; appData.dayPlans = [...list('dayPlans').filter(item => item.id !== plan.id), data].sort((a, b) => a.id.localeCompare(b.id)).slice(-45); saveAppData(); }

    function render() {
        if (document.documentElement.classList.contains('auth-pending')) return;
        const today = iso(), plan = planFor(today), todayHistory = historyOf(today), open = plan.itens.filter(item => item.estado !== 'adiado' && !Core.done(item, todayHistory));
        const current = open[0], subject = current && subjectOf(current), total = Check.progress(appData.cycleItems);
        let queue = null;
        try { queue = window.KingReviewQueue?.view(); } catch { /* a fila aparece quando as revisões carregarem */ }
        const reviewTotal = queue ? queue.doneToday + queue.today.length : 0;
        const week = (appData.weeklyChart || []).reduce((n, s) => n + (Number(s) || 0), 0), streak = calcularSequenciaAtual(), closed = closure(today);
        box.innerHTML = `<div class="td-progress"><span>Conteúdos concluídos: <b>${total.done} de ${total.total}</b></span><div class="king-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total.total}" aria-valuenow="${total.done}" aria-label="Conteúdos concluídos"><i style="width:${total.total ? total.done / total.total * 100 : 0}%"></i></div></div>
            <section class="king-card td-now" style="--ck-color:${corSegura(subject?.color || '#007aff')}">${current ? `<p class="td-subject"><span class="ck-dot"></span>${esc(subject?.subject || '')}${current.inicio ? ` · ${esc(current.inicio)}` : ''}${current.vemDe ? ` · pendente de ${br(current.vemDe)}` : ''}</p><h2>${esc(current.nome)}</h2><p class="king-muted">${current.min} min · ${Check.TYPES[current.tipo] || 'Teoria'}${open.length > 1 ? ` · depois: ${esc(open[1].nome)}` : ''}</p><div class="king-row"><button type="button" class="cycle-btn primary td-go" data-td="start">Iniciar</button><button type="button" class="cycle-btn" data-td="done">Já fiz</button></div>` : plan.itens.length ? `<h2>Plano de hoje concluído</h2><p class="king-muted">${closed ? 'Dia fechado.' : 'Feche o dia para montar amanhã.'}</p>` : '<h2>Comece pelas matérias</h2><p class="king-muted">Carregue o checklist e o plano do dia aparece aqui.</p><button type="button" class="cycle-btn primary" data-td="subjects">Abrir Matérias</button>'}</section>
            <div class="td-pair"><section class="king-card"><h3>Revisões</h3><p class="td-big">${queue ? `${queue.doneToday} de ${reviewTotal}` : '—'}</p><div class="king-bar"><i style="width:${reviewTotal ? queue.doneToday / reviewTotal * 100 : 0}%"></i></div>${queue?.today.length ? '<button type="button" class="cycle-btn" data-td="review">Revisar</button>' : '<p class="king-muted">Fila de hoje em dia.</p>'}</section>
            <section class="king-card"><h3>Ritmo</h3><p class="td-big">${streak} ${streak === 1 ? 'dia' : 'dias'}</p><p class="king-muted">de sequência · ${hm(week)} nesta semana</p><button type="button" class="cycle-btn" data-td="close">${closed ? 'Rever o fechamento' : 'Fechar o dia'}</button></section></div>`;
        box.dataset.current = current?.id || '';
        if (queue && !queue.today.length && queue.doneToday > 0 && !list('queueClears').some(item => item.id === today)) { appData.queueClears = [...list('queueClears'), { id: today }].slice(-400); saveAppData(); }
    }
    function mark(id, changes) {
        const plan = planFor(iso());
        savePlan({ ...plan, itens: plan.itens.map(item => item.id === id ? { ...item, ...changes } : item) });
        render();
    }
    function start() {
        const item = planFor(iso()).itens.find(entry => entry.id === box.dataset.current), subject = item && subjectOf(item);
        if (!subject) return;
        const free = currentSeconds < 5 && !isRunning && !appData.pendingStudySession;
        const block = item.blockId && blocksOf(iso()).find(entry => String(entry.id) === String(item.blockId));
        if (free && block) {
            window.KingSchedule.goCurrentWeek();
            window.KingSchedule.startBlock(block.id);
        } else if (free) { document.getElementById('inputHours').value = Math.floor(item.min / 60); document.getElementById('inputMinutes').value = item.min % 60; document.getElementById('inputSeconds').value = 0; sincronizarTempo(); }
        window.KingStudyTimer.study(subject.id, item.topicId, item.tipo);
    }

    /* ---------- Fechar o dia ---------- */
    function daySummary(date) {
        const errors = appData.cadernoErrosItems.filter(item => dataLocalISO(new Date(Number(item.criadoEm) || Number(item.id))) === date);
        let reviews = 0;
        const sameDay = at => Number(at) > 0 && dataLocalISO(new Date(Number(at))) === date;
        for (const item of [...appData.revisoesItems, ...appData.cadernoErrosItems]) reviews += (item.historicoRevisoes || []).filter(entry => sameDay(entry.em)).length;
        return Core.summary({ history: historyOf(date), errors, reviews });
    }
    const topicOptions = item => appData.cycleItems.map(subject => `<optgroup label="${esc(subject.subject)}">${(subject.topicos || []).map(topic => `<option value="${esc(`${subject.id}|${topic.id}`)}"${String(subject.id) === String(item.subjectId) && String(topic.id) === String(item.topicId) ? ' selected' : ''}>${esc(topic.nome)}</option>`).join('')}</optgroup>`).join('');
    function closeDay(date = iso()) {
        const sum = daySummary(date), target = (() => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + 1); return dataLocalISO(d); })();
        const saved = list('dayPlans').find(plan => plan.id === target), pending = Core.pending(planFor(date), historyOf(date)).map(item => ({ ...item, date, vemDe: item.vemDe || date }));
        const plan = structuredClone(saved || build(target, pending)), old = closure(date);
        const node = UI.modal('closeDayModal', date === iso() ? 'Fechar o dia' : `Fechar ${br(date)}`, `<section class="king-card"><h3>Hoje</h3><p><b>${hm(sum.seconds)}</b> de estudo · ${sum.questions} questões${sum.pct === null ? '' : ` · ${sum.pct}%`} · ${sum.reviews} revisões · ${sum.errors.length} erros registrados</p>${sum.topics.length ? `<ul class="tr-topics">${sum.topics.slice(0, 8).map(t => `<li><span>${esc(t.name)}</span><b>${hm(t.seconds)}${t.questions ? ` · ${t.hits}/${t.questions}` : ''}</b></li>`).join('')}</ul>` : ''}<label>O que você aprendeu (opcional)<textarea class="cycle-input" data-notes rows="2" maxlength="1000">${esc(old?.notas || '')}</textarea></label></section>
            ${pending.length ? `<section class="king-card"><h3>Pendências</h3><ul class="tr-topics">${pending.map(item => `<li><span>${esc(item.nome)}</span><b>${item.min} min</b></li>`).join('')}</ul></section>` : ''}
            <section class="king-card"><h3>Amanhã, ${br(target)}</h3><div data-plan></div><button type="button" class="cycle-btn" data-add>+ Conteúdo</button></section>`, '<button type="button" class="cycle-btn" data-report>Relatório em PDF</button><button type="button" class="cycle-btn primary" data-confirm>Confirmar amanhã</button>', true);
        const host = node.querySelector('[data-plan]');
        const draw = () => { host.innerHTML = plan.itens.filter(item => item.estado !== 'adiado').map(item => `<div class="king-row td-plan" data-id="${esc(item.id)}"><span class="ck-dot" style="--ck-color:${corSegura(subjectOf(item)?.color)}"></span><select class="cycle-input grow" data-topic aria-label="Conteúdo">${item.topicId ? '' : `<option value="" selected>${esc(item.nome)}</option>`}${topicOptions(item)}</select><input class="cycle-input ck-min" type="number" min="5" max="300" data-min value="${item.min}" aria-label="Minutos"><button type="button" class="cycle-btn" data-later>Adiar</button></div>`).join('') || '<p class="king-muted">Nada planejado.</p>'; };
        draw();
        host.addEventListener('change', event => {
            const item = plan.itens.find(entry => entry.id === event.target.closest('[data-id]')?.dataset.id);
            if (!item) return;
            if (event.target.matches('[data-min]')) item.min = Math.max(5, Math.min(300, Number(event.target.value) || 50));
            else if (event.target.value) { const [subjectId, topicId] = event.target.value.split('|'), found = window.KingChecklist.find(subjectId, topicId); Object.assign(item, { subjectId: found.subject.id, topicId: found.topic.id, nome: found.topic.nome }); draw(); }
        });
        node.addEventListener('click', event => {
            const later = event.target.closest('[data-later]');
            if (later) { const item = plan.itens.find(entry => entry.id === later.closest('[data-id]').dataset.id); item.estado = 'adiado'; const d = new Date(`${target}T12:00:00`); d.setDate(d.getDate() + 1); item.para = dataLocalISO(d); draw(); }
            if (event.target.closest('[data-add]')) { const subject = appData.cycleItems.find(s => Check.next(s)) || appData.cycleItems[0], topic = subject && (Check.next(subject) || subject.topicos?.[0]); if (!topic) return showToast('Adicione conteúdos em Matérias primeiro.', true); plan.itens.push({ id: UI.uid(target), subjectId: subject.id, topicId: topic.id, nome: topic.nome, tipo: 'teoria', min: 50, estado: 'pendente' }); draw(); }
            if (event.target.closest('[data-report]')) report(date, node.querySelector('[data-notes]').value);
            if (event.target.closest('[data-confirm]')) {
                appData.dayClosures = [...list('dayClosures').filter(item => item.id !== date), { id: date, em: Date.now(), notas: node.querySelector('[data-notes]').value.trim(), segundos: sum.seconds, questoes: sum.questions, acertos: sum.hits, revisoes: sum.reviews, erros: sum.errors.length }].slice(-120);
                savePlan({ ...plan, confirmado: true });
                node.close(); render(); showToast('Dia fechado. Amanhã está montado.');
            }
        });
    }

    /* ---------- Relatório do dia ---------- */
    function report(date = iso(), notes = closure(date)?.notas || '') {
        const sum = daySummary(date), pending = Core.pending(planFor(date), historyOf(date)), causes = Object.fromEntries(window.KingErrorQuickCore.CAUSES);
        const learned = [...sum.errors.map(e => e.regra || e.gatilho).filter(Boolean), ...historyOf(date).map(h => h.comentario).filter(text => text && !/banco de questões|^Verificação|^Registro manual/.test(text))];
        UI.print(`Relatório de ${br(date)}`, `<h1>Relatório do dia ${br(date)}</h1><p>${hm(sum.seconds)} de estudo (teoria ${hm(sum.types.teoria)}, questões ${hm(sum.types.questoes)}, revisão ${hm(sum.types.revisao)}) · ${sum.reviews} revisões</p>
            <h2>Acertos por assunto</h2>${sum.topics.length ? `<table><tr><th>Matéria</th><th>Assunto</th><th>Tempo</th><th>Acertos</th></tr>${sum.topics.map(t => `<tr><td>${esc(t.subject)}</td><td>${esc(t.name)}</td><td>${hm(t.seconds)}</td><td>${t.questions ? `${t.hits}/${t.questions} (${Math.round(t.hits / t.questions * 100)}%)` : '—'}</td></tr>`).join('')}</table>` : '<p>Nenhum estudo registrado.</p>'}
            <h2>Erros e causas</h2>${sum.errors.length ? `<ul>${sum.errors.map(e => `<li><b>${esc(causes[e.tipo] || e.tipo)}</b> · ${esc(e.materia)} · ${esc(e.assunto)}${e.questao ? `: ${esc(e.questao.slice(0, 160))}` : ''}</li>`).join('')}</ul>` : '<p>Nenhum erro registrado.</p>'}
            <h2>Aprendizados</h2>${notes || learned.length ? `${notes ? `<p>${esc(notes)}</p>` : ''}${learned.length ? `<ul>${learned.map(text => `<li>${esc(text)}</li>`).join('')}</ul>` : ''}` : '<p>Nada anotado.</p>'}
            <h2>Pendências</h2>${pending.length ? `<ul>${pending.map(item => `<li>${esc(subjectOf(item)?.subject || '')}: ${esc(item.nome)} (${item.min} min)</li>`).join('')}</ul>` : '<p>Nenhuma.</p>'}`);
    }

    /* ---------- avisos (com o site aberto) ---------- */
    async function checkReminders() {
        const p = appData.preferences || {}, now = new Date(), clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, today = iso();
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        const fire = async (field, body) => { const reg = await navigator.serviceWorker?.ready; await reg?.showNotification('King Master', { body, icon: './assets/app-icon-192.png', tag: `${field}-${today}` }); localStorage.setItem(`king-${field}`, today); };
        if (p.closeDayReminder && clock >= (p.closeDayTime || '21:30') && !closure(today) && localStorage.getItem('king-closeDay') !== today) await fire('closeDay', 'Feche o dia e deixe amanhã montado.');
        const overdue = p.overdueReminder && clock >= (appData.reminder?.time || '19:00') && localStorage.getItem('king-overdue') !== today ? window.KingReviewQueue?.view().overdue || 0 : 0;
        if (overdue) await fire('overdue', `${overdue} ${overdue === 1 ? 'revisão vencida' : 'revisões vencidas'}.`);
    }
    box.addEventListener('click', event => {
        const action = event.target.closest('[data-td]')?.dataset.td;
        if (action === 'start') start();
        if (action === 'done') { const id = box.dataset.current; mark(id, { estado: 'feito' }); mostrarDesfazer('Marcado como feito.', () => mark(id, { estado: 'pendente' })); }
        if (action === 'subjects') showSection('planejamento');
        if (action === 'review') { showSection('revisoes'); }
        if (action === 'close') closeDay();
    });
    window.addEventListener('king-master-section', event => { if (event.detail === 'dashboard') render(); });
    window.addEventListener('king-master-data-changed', () => { if (document.getElementById('dashboard').classList.contains('active')) render(); });
    setInterval(() => { if (!document.hidden && document.getElementById('dashboard').classList.contains('active')) render(); checkReminders().catch(() => {}); }, 60000);
    setTimeout(render, 0);
    window.KingToday = { render, closeDay, report, planFor, daySummary };
})();
