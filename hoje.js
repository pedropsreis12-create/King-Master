/* Tela Hoje: meta do dia, próximo bloco, rumo ao ENEM, revisões, insight, semana e Fechar o dia. */
(() => {
    const Core = window.KingHojeCore, Check = window.KingChecklistCore, UI = window.KingUI, B = window.KingBase, box = document.getElementById('hojeRoot');
    if (!Core || !Check || !UI || !box) return;
    const { esc, hm, br } = UI, EVENING = 17;
    const iso = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return dataLocalISO(d); };
    const shift = (date, days) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + days); return dataLocalISO(d); };
    const historyOf = date => appData.historyItems.filter(item => dataHistoricoISO(item) === date);
    const subjectOf = item => appData.cycleItems.find(s => String(s.id) === String(item.subjectId));
    const topicOf = item => subjectOf(item)?.topicos?.find(t => String(t.id) === String(item.topicId));
    const list = name => Array.isArray(appData[name]) ? appData[name] : (appData[name] = []);
    const closure = date => list('dayClosures').find(item => item.id === date);
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

    const flexOn = () => appData.studySchedule?.mode === 'flexivel' && window.KingFlexCore;
    const studiedWeek = key => window.KingFlexCore.studiedFromHistory(appData.historyItems, appData.cycleItems, key, item => dataHistoricoISO(item));
    /* Todos os blocos do dia, inclusive atividades (academia, escola…). No modo Flexível vêm na ordem do dia, sem horário. */
    function dayAll(date) {
        const core = window.KingCronogramaCore; if (!core || !appData.studySchedule) return [];
        if (flexOn()) return window.KingFlexCore.dayBlocks(appData.studySchedule, date, studiedWeek(core.monday(date)), iso());
        const d = new Date(`${date}T12:00:00`), week = core.week(appData.studySchedule, core.monday(d), iso()), day = d.getDay() || 7;
        return (week?.blocks || []).filter(block => Number(block.day) === day && block.status !== 'skipped');
    }
    // Só estudo: atividades nunca entram no plano, nas metas, no tempo estudado nem no Foguinho.
    const blocksOf = date => dayAll(date).filter(block => !block.atividade);
    const flexCtx = () => ({ subjects: appData.cycleItems || [], itemsOf: t => Check.items(t) || [] });
    function flexDaily() {
        if (!flexOn()) return;
        const F = window.KingFlexCore, core = window.KingCronogramaCore, today = iso(), sch = appData.studySchedule, flex = F.ensure(sch).flex;
        if (flex.cuidadoEm === today) return;
        const anterior = core.monday(shift(today, -7));
        if (flex.weeks[anterior] && !flex.fechadas?.[anterior]) window.KingAutoBackup?.snapshot?.('antes-de-fechar-semana')?.catch?.(() => {});
        const fechada = F.fecharPendentes(sch, { today, studiedOf: studiedWeek, ctx: flexCtx() });
        F.ressugerir(sch, { weekKey: core.monday(today), today, studied: studiedWeek(core.monday(today)), ctx: flexCtx() });
        flex.cuidadoEm = today;
        if (fechada && Object.values(fechada.materias || {}).some(m => m.falta > 0)) flex.avisoReposicao = fechada.weekKey;
        saveAppData();
    }
    /* Aviso da reposição: "Matemática: faltaram 1h00 — reposição na próxima semana". */
    function reposicaoHtml() {
        const flex = flexOn() && appData.studySchedule.flex, key = flex?.avisoReposicao, fechada = key && flex.fechadas?.[key];
        if (!fechada) return '';
        const rows = Object.entries(fechada.materias).filter(([, m]) => m.falta > 0).map(([id, m]) => { const s = appData.cycleItems.find(x => String(x.id) === String(id)); return `<li><b>${esc(s?.subject || 'Matéria')}</b>: faltaram ${hm(m.falta * 60)}${m.reposicao ? ` · reposição de ${hm(m.reposicao * 60)} nesta semana` : ''}${m.perdoado ? ` · ${hm(m.perdoado * 60)} perdoado` : ''}</li>`; });
        return rows.length ? `<section class="hj-box hj-repo"><h2>${B.ph('arrows-clockwise')} Semana passada</h2><ul>${rows.join('')}</ul><p class="qg-muted">A reposição vai até 30% da meta normal; o resto é perdoado.</p><button type="button" class="qg-btn light" data-hj="repo-ok">Entendi</button></section>` : '';
    }
    /* Semana com cronograma: dia sem bloco é dia livre, nunca inventa bloco genérico. */
    /* Cronograma vale por semana: semana sem nenhum bloco usa o plano genérico, que gira as matérias. */
    function weekHasSchedule(date) {
        const core = window.KingCronogramaCore;
        if (core && flexOn()) { const w = window.KingFlexCore.week(appData.studySchedule, core.monday(date), iso()); return Object.values(w.days).some(list => list.some(x => !window.KingFlexCore.isAtividade(x))); }
        return Boolean(core && appData.studySchedule && core.week(appData.studySchedule, core.monday(date), iso()).blocks.some(block => block.status !== 'skipped'));
    }
    function studiedOn(date) {
        const ids = new Set();
        for (const item of historyOf(date)) {
            const subject = appData.cycleItems.find(s => String(s.id) === String(item.subjectId)) || appData.cycleItems.find(s => s.subject === item.materia);
            if (subject) ids.add(String(subject.id));
        }
        return [...ids];
    }
    function carriedInto(date) {
        if (flexOn()) return [];
        const yesterday = shift(date, -1);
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
    const build = (date, carried = carriedInto(date)) => Core.build({ date, blocks: blocksOf(date), generic: !weekHasSchedule(date), avoid: studiedOn(shift(date, -1)), subjects: appData.cycleItems, carried, isDone: Check.done });
    /* Bloco do Flexível com conteúdo anexado: o plano mostra o conteúdo e começa pelo assunto anexado. */
    function withAnexos(plan, date) {
        if (!flexOn()) return plan;
        const blocks = blocksOf(date);
        return { ...plan, itens: plan.itens.map(item => {
            const b = item.blockId && blocks.find(x => String(x.id) === String(item.blockId)), c = b?.conteudos?.[0], topic = c && subjectOf(b)?.topicos?.find(t => String(t.id) === String(c.topicId));
            const material = /^https?:///i.test(b?.material?.url || '') ? b.material : null;
            if (!topic) return material ? { ...item, material } : item;
            const n = b.conteudos.reduce((s, x) => s + x.assuntos.length, 0);
            return { ...item, topicId: topic.id, itemId: c.assuntos[0] || '', nome: `${topic.nome} · ${plural(n, 'assunto', 'assuntos')}`, anexos: b.conteudos, material };
        }) };
    }
    const planFor = date => withAnexos(planRaw(date), date);
    function planRaw(date) {
        const saved = list('dayPlans').find(plan => plan.id === date);
        if (!saved) return { ...build(date), auto: true };
        // Plano montado antes de o cronograma existir: os blocos do cronograma entram no lugar dos genéricos.
        // Trocou de modo (com horário ↔ flexível): blocos antigos que não existem mais saem do plano.
        const ids = new Set(blocksOf(date).map(block => String(block.id))), linked = saved.itens.filter(item => item.blockId);
        if (!ids.size || (linked.length && linked.every(item => ids.has(String(item.blockId))))) return saved;
        const kept = saved.itens.filter(item => item.vemDe || ['feito', 'adiado'].includes(item.estado)), fresh = build(date, []).itens.filter(item => !kept.some(old => old.topicId && String(old.topicId) === String(item.topicId)));
        return { ...saved, itens: [...kept, ...fresh] };
    }
    function savePlan(plan) { const { auto, ...data } = plan; appData.dayPlans = [...list('dayPlans').filter(item => item.id !== plan.id), data].sort((a, b) => a.id.localeCompare(b.id)).slice(-45); saveAppData(); }

    /* ---------- tela ---------- */
    const hello = () => { const h = new Date().getHours(), name = String(appData.profileName || '').trim().split(/\s+/)[0]; return `${h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${name ? `, ${esc(name)}` : ''}`; };
    const span = item => item.inicio ? `${item.inicio}–${Core.clockAdd(item.inicio, item.min)}` : hm(item.min * 60);
    const color = subject => subject ? window.KingMaterias.color(subject) : 'data-subject-color="outra" style="--c:var(--accent-color)"';
    const icon = (item, size) => { const subject = subjectOf(item), topic = topicOf(item); return !subject ? B.picture('books', size) : topic ? window.KingMaterias.topicIcon(subject, topic, size) : B.icon(subject.subject, size); };
    function nowHtml(current, plan) {
        if (!current) return `<section class="hj-now done"><span class="hj-done">${B.ph('check-circle')}</span><div class="qg-sp"><h2>${plan.itens.length ? 'Plano de hoje feito' : 'Dia livre'}</h2><p>${plan.itens.length ? 'O que vier agora é extra.' : 'Nada planejado para hoje.'}</p><div class="hj-do"><button type="button" class="qg-btn" data-hj="extra">${B.ph('play')} Estudar</button></div></div></section>`;
        const subject = subjectOf(current), topic = topicOf(current);
        return `<section class="hj-now" ${color(subject)}>${icon(current, 72)}<div class="qg-sp"><p class="hj-when">${[subject?.subject, span(current), current.vemDe ? `pendente de ${br(current.vemDe).slice(0, 5)}` : ''].filter(Boolean).map(esc).join(' · ')}</p><h2>${esc(current.nome)}</h2>${topic ? `<p>${Check.items(topic).filter(i => i.feito).length} de ${Check.items(topic).length} assuntos</p>` : ''}<div class="hj-do"><button type="button" class="qg-btn subject hj-go" data-hj="start">${B.ph('play')} Iniciar</button><button type="button" class="qg-btn light" data-hj="done">${B.ph('check')} Já fiz</button>${current.subjectId ? `<button type="button" class="qg-btn light" data-hj="swap" data-id="${esc(current.id)}">${B.ph('arrows-clockwise')} Trocar</button>` : ''}${subject && topic && window.KingCadernos ? `<button type="button" class="qg-btn light" data-hj="caderno" data-subject="${esc(subject.id)}" data-topic="${esc(topic.id)}" data-item="${esc(current.itemId || '')}">${B.ph('note-pencil')} Abrir caderno</button>` : ''}${current.material ? `<a class="qg-btn light" href="${esc(current.material.url)}" target="_blank" rel="noopener">${B.ph('link-simple')} Abrir material</a>` : ''}</div></div></section>`;
    }
    const blockHtml = (item, history, currentId) => `<div class="hj-bwrap"><button type="button" class="hj-block${Core.done(item, history) ? ' ok' : ''}" data-hj="block" data-id="${esc(item.id)}"${item.id === currentId ? ' aria-current="true"' : ''} ${color(subjectOf(item))}>${icon(item, 38)}<span><b>${esc(item.nome)}</b><small>${span(item)}</small></span>${Core.done(item, history) ? B.ph('check-circle') : ''}</button>${Core.done(item, history) || !item.subjectId ? '' : `<button type="button" class="hj-swap" data-hj="swap" data-id="${esc(item.id)}" aria-label="Trocar ${esc(item.nome)}">${B.ph('arrows-clockwise')} Trocar</button>`}</div>`;
    function activitiesHtml(date) {
        const Flex = window.KingFlexCore, list = Flex ? dayAll(date).filter(block => block.atividade) : [];
        if (!list.length) return '';
        return `<section class="hj-atv" aria-label="Atividades de hoje"><h2>Também hoje <small>não conta como estudo</small></h2><div class="hj-atvlist">${list.map(block => {
            const a = Flex.atividade(appData.studySchedule, block.atividade), done = block.status === 'completed';
            return `<button type="button" class="hj-atvi${done ? ' ok' : ''}" data-hj="atv" data-id="${esc(block.id)}" aria-pressed="${done}" data-subject-color="atividade" style="--c:${a?.cor || '#9a8a78'}"><span class="atv-ico">${B.picture(a?.icone || 'spiral-calendar', 30)}</span><span><b>${esc(block.label || a?.nome || 'Atividade')}</b><small>${block.start ? `${block.start}–${Core.clockAdd(block.start, block.duration)}` : hm(block.duration * 60)}</small></span>${done ? B.ph('check') : ''}</button>`;
        }).join('')}</div></section>`;
    }
    function toggleActivity(id) {
        const core = window.KingCronogramaCore, key = core.monday(iso()), block = dayAll(iso()).find(b => String(b.id) === String(id));
        if (!block) return;
        if (block.flex) window.KingFlexCore.edit(appData.studySchedule, { weekKey: key, id, changes: { done: block.status !== 'completed' }, today: iso() });
        else core.setStatus(appData.studySchedule, { weekKey: key, id, status: block.status === 'completed' ? 'pending' : 'completed', today: iso() });
        saveAppData(); signature = ''; render();
        if (block.status !== 'completed') requestAnimationFrame(() => box.querySelector(`[data-hj="atv"][data-id="${CSS.escape(String(id))}"] .atv-ico`)?.classList.add('pop'));
    }
    function roadHtml(streak) {
        const total = Check.progress(appData.cycleItems), exam = examInfo();
        return `<section class="hj-road"><div class="hj-roadbar" role="group" aria-label="${total.done} de ${total.total} conteúdos concluídos">${appData.cycleItems.map(subject => { const p = Check.progress([subject]); return p.total ? `<span data-subject-color="${B.key(subject.subject) || 'outra'}" class="hj-seg" style="flex:${p.total};--c:${corSegura(B.SUBJECTS[B.key(subject.subject)]?.[1] || subject.color)}" tabindex="0" data-tip="${esc(subject.subject)}|${p.done} de ${p.total} conteúdos concluídos (${Math.round(p.done / p.total * 100)}%). É ${Math.round(p.total / total.total * 100)}% de todo o caminho."><i style="width:${p.done / p.total * 100}%"></i></span>` : ''; }).join('')}</div>
            <div class="hj-facts"><span><b class="qg-n">${total.done}/${total.total}</b> conteúdos</span><span><b class="qg-n">${exam.days}</b> dias até o ENEM${exam.predicted ? ' (previsão)' : ''}</span><span class="hj-flame">${B.ph('fire-simple')}<b class="qg-n">${streak}</b> ${streak === 1 ? 'dia seguido' : 'dias seguidos'}</span></div></section>`;
    }
    function reviewsHtml() {
        const data = window.KingRevisoes?.view();
        if (!data) return '';
        if (!data.today.length) return `<section class="hj-box"><h2>Revisões</h2><p class="qg-muted">${data.done.count ? `${plural(data.done.count, 'item revisado', 'itens revisados')} hoje.` : 'Nada para revisar hoje.'}</p></section>`;
        return `<section class="hj-box"><h2>${plural(data.today.length, 'revisão', 'revisões')} para hoje <small>cerca de ${data.minutes} min</small></h2><div class="hj-minis">${data.today.slice(0, 4).map(entry => { const name = entry.kind === 'card' ? 'Flashcard' : entry.topic?.nome || entry.subject?.subject || 'Erro'; return `<span ${color(entry.subject)}>${entry.topic ? window.KingMaterias.topicIcon(entry.subject, entry.topic, 34) : entry.subject ? B.icon(entry.subject.subject, 34) : B.picture('books', 34)}<b>${esc(name)}</b><small>${{ review: 'Conteúdo', error: 'Erro', card: 'Cartão' }[entry.kind]}</small></span>`; }).join('')}</div><button type="button" class="qg-btn" data-hj="review">${B.ph('arrows-clockwise')} Ver revisões de hoje</button></section>`;
    }
    function examInfo() {
        const plan = appData.studentPlan || {}, today = iso(), own = [plan.examDate, plan.examDate2].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && d >= today).sort()[0], date = own || Core.ENEM.dia1;
        return { date, predicted: !own, days: Math.max(0, Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000)) };
    }
    function weekHtml() {
        const monday = shift(iso(), -((new Date().getDay() + 6) % 7)), days = Core.week(appData.historyItems.map(item => ({ date: dataHistoricoISO(item), subject: item.materia, seconds: Number(item.tempoSegundos) || 0 })), Array.from({ length: 7 }, (_, i) => shift(monday, i))), max = Math.max(3600, ...days.map(d => d.seconds));
        return `<section class="hj-box"><h2>Semana <small>${hm(days.reduce((n, d) => n + d.seconds, 0))}</small></h2><div class="hj-week">${days.map(day => `<div${day.date === iso() ? ' class="now"' : ''}><span>${day.parts.map(part => `<i tabindex="0" data-tip="${esc(part.subject || 'Sem matéria')}|${hm(part.seconds)}, ${Math.round(part.seconds / day.seconds * 100)}% de ${new Date(`${day.date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'long' })} (${hm(day.seconds)})" style="height:${part.seconds / max * 100}%;background:${corSegura(B.SUBJECTS[B.key(part.subject)]?.[1] || appData.cycleItems.find(s => s.subject === part.subject)?.color)}"></i>`).join('')}</span><small>${'DSTQQSS'[new Date(`${day.date}T12:00:00`).getDay()]}</small></div>`).join('')}</div></section>`;
    }
    function insightOf() {
        const faint = (window.KingRevisoes?.mapRows() || []).flatMap(row => row.topics.map(t => ({ ...t, subject: row.subject }))).sort((a, b) => a.value - b.value)[0];
        return Core.insight({ today: iso(), history: appData.historyItems.map(item => ({ date: dataHistoricoISO(item), name: item.assunto, subject: item.materia, seconds: Number(item.tempoSegundos) || 0, questions: Number(item.questoes) || 0, hits: Number(item.acertos) || 0 })), faint: faint && { name: faint.topic.nome, value: faint.value, subjectId: faint.subject.id, topicId: faint.topic.id }, won: (appData.cadernoErrosItems || []).filter(e => e.status === 'dominado' && Date.now() - (e.dominadoEm || 0) < 7 * 86400000).length, ahead: aheadSubject() });
    }
    /* Matéria com mais conteúdos concluídos que a média das outras. */
    function aheadSubject() {
        const rows = appData.cycleItems.map(subject => ({ name: subject.subject, ...Check.progress([subject]) })).filter(row => row.total), all = rows.reduce((n, r) => n + r.done, 0) / Math.max(1, rows.reduce((n, r) => n + r.total, 0)), best = rows.map(r => ({ name: r.name, extra: Math.floor(r.done - r.total * all) })).sort((a, b) => b.extra - a.extra)[0];
        return best?.extra >= 1 ? best : null;
    }
    let signature = '', insight = null;
    function render() {
        if (document.documentElement.classList.contains('auth-pending') || !document.getElementById('dashboard').classList.contains('active')) return;
        // Arrumar o dia grava dados: espera a nuvem ser conferida para não repetir o que outro aparelho já fez.
        if (!window.KingAbertura?.aguardandoNuvem) flexDaily();
        const today = iso(), plan = planFor(today), history = historyOf(today), items = plan.itens.filter(item => item.estado !== 'adiado'), open = items.filter(item => !Core.done(item, history)), current = open[0];
        const seconds = window.KingEstudo.todaySeconds(), goal = window.KingEstudo.goal(), pct = Math.min(100, seconds / goal * 100), streak = calcularSequenciaAtual(), closed = closure(today), late = new Date().getHours() >= EVENING || seconds >= goal;
        insight = insightOf();
        const html = `<header class="hj-top"><div class="qg-sp"><h1>${hello()}</h1><p class="qg-muted">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>${B.ring(pct, 104, `<b class="qg-n">${hm(seconds)}</b><small>de ${hm(goal).replace('h00', 'h')}</small>`)}</header>
            ${!weekHasSchedule(today) && appData.cycleItems.length ? `<p class="hj-nosched">${B.ph('calendar-blank')}<span>Sem cronograma nesta semana · <button type="button" class="qs-link" data-hj="plan">Montar agora</button></span></p>` : ''}<div class="hj-first">${nowHtml(current, plan)}<div data-timer></div></div>${items.length > 1 ? `<div class="hj-blocks">${items.map(item => blockHtml(item, history, current?.id)).join('')}</div>` : ''}${flexOn() && open.length ? `<p class="hj-clear">${flexOn() ? 'Sugestões para hoje: troque à vontade, o tempo conta na matéria que você estudar.' : ''} <button type="button" class="qs-link" data-hj="clear">${B.ph('trash')} Limpar dia</button></p>` : ''}${reposicaoHtml()}${activitiesHtml(today)}
            ${roadHtml(streak)}<div class="hj-grid">${reviewsHtml()}${weekHtml()}${insight ? `<section class="hj-box hj-insight">${B.ph('sparkle')}<p>${esc(insight.text)}</p>${insight.topicId ? `<button type="button" class="qs-link" data-hj="insight">Revisar agora</button>` : ''}</section>` : ''}</div>
            ${late || closed ? `<section class="hj-box hj-close"><span>${B.ph('moon')}</span><div class="qg-sp"><b>${closed ? 'Dia fechado' : 'Fechar o dia'}</b><small>${closed ? 'O amanhã já está montado.' : 'Veja o resumo e deixe amanhã montado.'}</small></div><button type="button" class="qg-btn light" data-hj="close">${closed ? 'Rever' : 'Fechar o dia'}</button></section>` : ''}`;
        box.dataset.current = current?.id || '';
        if (html === signature) return;
        signature = html; box.innerHTML = html; box.querySelector('[data-timer]').replaceWith(timer); B.hydrate(box); drawTimer(true);
    }
    /* ---------- cronômetro exposto: espelha o cronômetro único do site ---------- */
    const timer = document.createElement('section');
    timer.className = 'hj-timer'; timer.setAttribute('aria-label', 'Cronômetro');
    let timerKey = '';
    function drawTimer(force) {
        if (!document.getElementById('dashboard').classList.contains('active')) return;
        const seconds = Math.floor(Math.max(0, segundosDoBloco() || 0)), study = currentMode === 'estudo', { subject, topic } = window.KingMaterias.find(document.getElementById('activeSubjectSelect').value, window.KingEstudo.segment().topicId), kept = (appData.pendingStudySessions || []).some(item => item.grupo && item.grupo === window.KingEstudo.segment().grupo), alarm = document.getElementById('timerGoalActions').classList.contains('active'), hidden = window.kingTempoEscondido === true, can = study && (seconds >= 5 || kept), target = window.KingEstudo.targetMinutes();
        const id = JSON.stringify([study, isRunning, subject?.id, topic?.id, can, alarm, hidden, target]);
        if ((id !== timerKey || force) && !timer.contains(document.activeElement?.closest('.tg input'))) {
            timerKey = id;
            const back = timer.contains(document.activeElement) ? document.activeElement.dataset.ht : '';
            if (study && subject) B.paint(timer, subject.subject, corSegura(subject.color)); else { timer.removeAttribute('data-subject-color'); timer.style.removeProperty('--c'); timer.style.removeProperty('--f'); }
            timer.classList.toggle('run', isRunning);
            const word = isRunning ? 'Pausar' : seconds >= 5 && study ? 'Continuar' : 'Começar';
            timer.innerHTML = `<div class="qg-row"><button type="button" class="hj-subject" data-ht="subject" title="${subject ? 'Trocar assunto' : 'Escolher matéria'}">${subject ? `${topic ? window.KingMaterias.topicIcon(subject, topic, 26) : B.icon(subject.subject, 26)}<span>${esc(topic?.nome || subject.subject)}</span>${B.ph('caret-down')}` : '<span>Escolher matéria</span>'}</button><span class="qg-sp"></span><button type="button" class="hj-mini" data-ht="eye" aria-pressed="${hidden}" aria-label="${hidden ? 'Mostrar o tempo' : 'Esconder o tempo'}" title="${hidden ? 'Mostrar o tempo' : 'Esconder o tempo'}">${B.ph(hidden ? 'eye-slash' : 'eye')}</button><button type="button" class="hj-mini" data-ht="full" aria-label="Abrir em tela cheia" title="Tela cheia">${B.ph('arrows-out')}</button></div>
                <div class="qg-row hj-run"><span class="hj-count"><b class="hj-clock qg-n" role="timer"></b><small class="hj-left"></small></span>${can ? `<button type="button" class="hj-round" data-ht="end" aria-label="Concluir" title="Concluir">${B.ph('check')}</button>` : ''}<button type="button" class="hj-round main" data-ht="play" aria-label="${word}" title="${word}">${B.ph(isRunning ? 'pause' : 'play')}</button></div>
                <div class="qg-bar"><i></i></div>${alarm ? '<button type="button" class="qg-btn light" data-ht="quiet">Silenciar alarme</button>' : `<div class="hj-times" role="group" aria-label="Tempo de estudo">${[0, 25, 50, 90].map(value => `<button type="button" class="qg-pill${target === value ? ' on' : ''}" data-tg="${value}" aria-pressed="${target === value}">${value ? `${value} min` : 'Livre'}</button>`).join('')}</div>`}`;
            B.hydrate(timer);
            if (back) timer.querySelector(`[data-ht="${back}"]`)?.focus();
        }
        const text = hidden ? '• • •' : [seconds / 3600, seconds / 60 % 60, seconds % 60].map(value => String(Math.floor(value)).padStart(2, '0')).join(':'), clock = timer.querySelector('.hj-clock');
        if (clock && clock.textContent !== text) clock.textContent = text;
        const left = timer.querySelector('.hj-left');
        if (left) {
            const rest = target * 60 - seconds, text = hidden ? '' : !target ? 'Tempo livre' : rest > 0 ? `Faltam ${rest < 60 ? `${rest} s` : hm(Math.ceil(rest / 60) * 60)}` : 'Tempo cumprido';
            timer.querySelector('.qg-bar i').style.width = hidden || !target ? '0' : `${Math.min(100, seconds / target / 60 * 100)}%`;
            if (left.textContent !== text) left.textContent = text;
        }
    }
    timer.addEventListener('click', event => {
        const action = event.target.closest('[data-ht]')?.dataset.ht, E = window.KingEstudo;
        if (!action) return;
        if (action === 'eye') window.alternarTempoEscondido();
        if (action === 'full') E.openFocus();
        if (action === 'subject') E.switchTopic();
        if (action === 'quiet') stopAlarm();
        if (action === 'play') E.play();
        if (action === 'end') E.end();
        E.render(true); drawTimer(true);
    });
    setInterval(() => { if (!document.hidden) drawTimer(); }, 500);
    function mark(id, changes) {
        const plan = planFor(iso());
        savePlan({ ...plan, itens: plan.itens.map(item => item.id === id ? { ...item, ...changes } : item) });
        render();
    }
    function start(id = box.dataset.current) {
        const item = planFor(iso()).itens.find(entry => entry.id === id), subject = item && subjectOf(item);
        if (!subject) { if (item && !item.subjectId) showSection('revisoes'); return; }
        const free = currentSeconds < 5 && !isRunning && !appData.pendingStudySession, block = item.blockId && blocksOf(iso()).find(entry => String(entry.id) === String(item.blockId));
        let foco = null;
        if (free && block) { window.KingSchedule.goCurrentWeek(); foco = window.KingSchedule.startBlock(block.id); }
        else if (free) { document.getElementById('inputHours').value = Math.floor(item.min / 60); document.getElementById('inputMinutes').value = item.min % 60; document.getElementById('inputSeconds').value = 0; sincronizarTempo(); }
        window.KingEstudo.study(subject.id, foco?.topicId || item.topicId, foco?.itemId || '', item.tipo, true);
        drawTimer(true); timer.scrollIntoView({ block: 'nearest' });
    }

    /* ---------- Fechar o dia ---------- */
    function daySummary(date) {
        const sameDay = at => Number(at) > 0 && dataLocalISO(new Date(Number(at))) === date, errors = appData.cadernoErrosItems.filter(item => sameDay(item.criadoEm || item.id));
        const reviews = [...appData.revisoesItems, ...appData.cadernoErrosItems].reduce((n, item) => n + (item.historicoRevisoes || []).filter(entry => sameDay(entry.em)).length, 0) + (appData.flashcards?.reviews || []).filter(entry => sameDay(entry.at)).length;
        return Core.summary({ history: historyOf(date), errors, reviews });
    }
    const topicOptions = item => appData.cycleItems.map(subject => `<optgroup label="${esc(subject.subject)}">${(subject.topicos || []).map(topic => `<option value="${esc(`${subject.id}|${topic.id}`)}"${String(subject.id) === String(item.subjectId) && String(topic.id) === String(item.topicId) ? ' selected' : ''}>${esc(topic.nome)}</option>`).join('')}</optgroup>`).join('');
    function closeDay(date = iso()) {
        const sum = daySummary(date), target = shift(date, 1), saved = list('dayPlans').find(plan => plan.id === target), pending = Core.pending(planFor(date), historyOf(date)).map(item => ({ ...item, date, vemDe: item.vemDe || date }));
        const plan = structuredClone(saved || build(target, pending)), old = closure(date);
        const node = UI.modal('closeDayModal', date === iso() ? 'Fechar o dia' : `Fechar ${br(date)}`, `<div class="hj-sum">${[[hm(sum.seconds), 'de estudo'], [sum.questions, 'questões'], [sum.pct === null ? '–' : `${sum.pct}%`, 'de acerto'], [sum.reviews, 'revisões'], [sum.errors.length, 'erros']].map(([n, label]) => `<div><b class="qg-n">${n}</b><span>${label}</span></div>`).join('')}</div>
            ${sum.topics.length ? `<div class="hj-lines">${sum.topics.slice(0, 8).map(t => `<div><span>${esc(t.name)}</span><b>${hm(t.seconds)}${t.questions ? `, ${t.hits}/${t.questions}` : ''}</b></div>`).join('')}</div>` : ''}<label>O que você aprendeu (opcional)<textarea class="qg-input" data-notes rows="2" maxlength="1000">${esc(old?.notas || '')}</textarea></label>
            ${pending.length ? `<section><h3>Ficou para depois</h3><div class="hj-lines">${pending.map(item => `<div><span>${esc(item.nome)}</span><b>${item.min} min</b></div>`).join('')}</div></section>` : ''}
            <section><h3>Amanhã</h3><div data-plan></div><button type="button" class="qg-btn light" data-add>${B.ph('plus')} Conteúdo</button></section>`, '<button type="button" class="qg-btn light" data-report>Relatório em PDF</button><button type="button" class="qg-btn" data-confirm>Confirmar amanhã</button>', true);
        const host = node.querySelector('[data-plan]');
        const draw = () => { host.innerHTML = plan.itens.filter(item => item.estado !== 'adiado').map(item => `<div class="hj-plan" data-id="${esc(item.id)}" ${color(subjectOf(item))}>${icon(item, 32)}<select class="qg-input" data-topic aria-label="Conteúdo">${item.topicId ? '' : `<option value="" selected>${esc(item.nome)}</option>`}${topicOptions(item)}</select><input class="qg-input" type="number" min="5" max="300" data-min value="${item.min}" aria-label="Minutos"><button type="button" class="qg-btn light" data-later>Adiar</button></div>`).join('') || '<p class="qg-muted">Nada planejado.</p>'; };
        draw();
        host.addEventListener('change', event => {
            const item = plan.itens.find(entry => entry.id === event.target.closest('[data-id]')?.dataset.id);
            if (!item) return;
            if (event.target.matches('[data-min]')) item.min = Math.max(5, Math.min(300, Number(event.target.value) || 50));
            else if (event.target.value) { const [subjectId, topicId] = event.target.value.split('|'), found = window.KingMaterias.find(subjectId, topicId); Object.assign(item, { subjectId: found.subject.id, topicId: found.topic.id, nome: found.topic.nome }); draw(); }
        });
        node.addEventListener('click', event => {
            const later = event.target.closest('[data-later]');
            if (later) { const item = plan.itens.find(entry => entry.id === later.closest('[data-id]').dataset.id); item.estado = 'adiado'; item.para = shift(target, 1); draw(); }
            if (event.target.closest('[data-add]')) window.KingEstudo.pick({ title: 'Conteúdo de amanhã', whole: true }, next => { const { subject, topic } = window.KingMaterias.find(next.subjectId, next.topicId); if (!subject) return; plan.itens.push({ id: UI.uid(target), subjectId: subject.id, topicId: topic?.id || '', nome: topic?.nome || subject.subject, tipo: 'teoria', min: 50, estado: 'pendente' }); draw(); });
            if (event.target.closest('[data-report]')) report(date, node.querySelector('[data-notes]').value);
            if (event.target.closest('[data-confirm]')) {
                appData.dayClosures = [...list('dayClosures').filter(item => item.id !== date), { id: date, em: Date.now(), notas: node.querySelector('[data-notes]').value.trim(), segundos: sum.seconds, questoes: sum.questions, acertos: sum.hits, revisoes: sum.reviews, erros: sum.errors.length }].slice(-120);
                savePlan({ ...plan, confirmado: true });
                node.close(); render(); showToast('Dia fechado. Amanhã está montado.');
            }
        });
    }
    function report(date = iso(), notes = closure(date)?.notas || '') {
        const sum = daySummary(date), pending = Core.pending(planFor(date), historyOf(date)), causes = window.KingErrosCore.CAUSE;
        const learned = [...sum.errors.map(e => e.regra || e.gatilho).filter(Boolean), ...historyOf(date).map(h => h.comentario).filter(text => text && !/banco de questões|^Verificação|^Registro manual/.test(text))];
        UI.print(`Relatório de ${br(date)}`, `<h1>Relatório do dia ${br(date)}</h1><p>${hm(sum.seconds)} de estudo (teoria ${hm(sum.types.teoria)}, questões ${hm(sum.types.questoes)}, revisão ${hm(sum.types.revisao)}) · ${sum.reviews} revisões</p>
            <h2>Acertos por assunto</h2>${sum.topics.length ? `<table><tr><th>Matéria</th><th>Assunto</th><th>Tempo</th><th>Acertos</th></tr>${sum.topics.map(t => `<tr><td>${esc(t.subject)}</td><td>${esc(t.name)}</td><td>${hm(t.seconds)}</td><td>${t.questions ? `${t.hits}/${t.questions} (${Math.round(t.hits / t.questions * 100)}%)` : '–'}</td></tr>`).join('')}</table>` : '<p>Nenhum estudo registrado.</p>'}
            <h2>Erros e causas</h2>${sum.errors.length ? `<ul>${sum.errors.map(e => `<li><b>${esc(e.causaOk === false ? 'Causa não marcada' : causes[e.tipo] || e.tipo)}</b> · ${esc(e.materia)} · ${esc(e.assunto)}${e.questao ? `: ${esc(e.questao.slice(0, 160))}` : ''}</li>`).join('')}</ul>` : '<p>Nenhum erro registrado.</p>'}
            <h2>Aprendizados</h2>${notes || learned.length ? `${notes ? `<p>${esc(notes)}</p>` : ''}${learned.length ? `<ul>${learned.map(text => `<li>${esc(text)}</li>`).join('')}</ul>` : ''}` : '<p>Nada anotado.</p>'}
            <h2>Pendências</h2>${pending.length ? `<ul>${pending.map(item => `<li>${esc(subjectOf(item)?.subject || '')}: ${esc(item.nome)} (${item.min} min)</li>`).join('')}</ul>` : '<p>Nenhuma.</p>'}`);
    }

    /* ---------- avisos (com o site aberto) ---------- */
    async function checkReminders() {
        const p = appData.preferences || {}, now = new Date(), clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, today = iso();
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        const fire = async (field, body) => { const reg = await navigator.serviceWorker?.ready; await reg?.showNotification('King Master', { body, icon: './assets/app-icon-192.png', tag: `${field}-${today}` }); localStorage.setItem(`king-${field}`, today); };
        if (p.closeDayReminder && clock >= (p.closeDayTime || '21:30') && !closure(today) && localStorage.getItem('king-closeDay') !== today) await fire('closeDay', 'Feche o dia e deixe amanhã montado.');
        // Um aviso por dia, no máximo, com as revisões de hoje (sem falar em atraso).
        const overdue = p.overdueReminder && clock >= (appData.reminder?.time || '19:00') && localStorage.getItem('king-overdue') !== today ? window.KingRevisoes?.view().today.length || 0 : 0;
        if (overdue) await fire('overdue', plural(overdue, 'revisão para hoje.', 'revisões para hoje.'));
    }
    box.addEventListener('click', event => {
        const button = event.target.closest('[data-hj]'), action = button?.dataset.hj;
        if (action === 'start') start();
        if (action === 'caderno') window.KingCadernos?.abrirConteudo(button.dataset.subject, button.dataset.topic, button.dataset.item);
        if (action === 'block') start(button.dataset.id);
        if (action === 'done') {
            const id = box.dataset.current, item = planFor(iso()).itens.find(entry => entry.id === id), subject = item && subjectOf(item), saved = new Map();
            let n = 0;
            for (const c of item?.anexos || []) {
                const topic = subject?.topicos?.find(t => String(t.id) === String(c.topicId)); if (!topic) continue;
                for (const a of c.assuntos) if (Check.items(topic).some(i => String(i.id) === String(a) && !i.feito)) { if (!saved.has(topic)) saved.set(topic, JSON.stringify(topic.itens ?? null)); Check.mark(topic, a, true); n++; }
            }
            mark(id, { estado: 'feito' });
            // Desfazer volta o checklist exatamente como estava.
            mostrarDesfazer(n ? `Feito: ${plural(n, 'assunto marcado', 'assuntos marcados')} no checklist.` : 'Marcado como feito.', () => { saved.forEach((json, topic) => { const old = JSON.parse(json); if (old === null) delete topic.itens; else topic.itens = old; }); mark(id, { estado: 'pendente' }); });
        }
        if (action === 'extra') window.KingEstudo.pick({ title: 'O que estudar agora', whole: true }, next => { window.KingEstudo.study(next.subjectId, next.topicId, next.itemId, 'teoria', true); drawTimer(true); });
        if (action === 'review') showSection('revisoes');
        if (action === 'insight') window.KingRevisoes.mini(insight.subjectId, insight.topicId);
        if (action === 'close') closeDay();
        if (action === 'atv') toggleActivity(button.dataset.id);
        if (action === 'plan') { showSection('cronograma'); window.KingSchedule?.openSettings?.(); }
        if (action === 'swap') swap(button.dataset.id);
        if (action === 'clear') clearDay();
        if (action === 'repo-ok') { delete appData.studySchedule.flex.avisoReposicao; saveAppData(); render(); }
    });
    /* ---------- Trocar uma sugestão: outro assunto da matéria ou outra matéria que ainda não bateu a meta ---------- */
    function swapOptions(item) {
        const subject = subjectOf(item), out = { topics: [], subjects: [] };
        if (subject) out.topics = (subject.topicos || []).filter(t => String(t.id) !== String(item.topicId) && !Check.done(t)).slice(0, 6).map(t => ({ subject, topic: t }));
        const F = window.KingFlexCore, core = window.KingCronogramaCore, key = core?.monday(iso()), falta = {};
        if (flexOn()) for (const l of F.analiseSemana(appData.studySchedule, key, studiedWeek(key)).linhas) if (l.falta > 0) falta[l.id] = l.falta;
        out.subjects = appData.cycleItems.filter(s => String(s.id) !== String(item.subjectId) && (s.topicos || []).some(t => !Check.done(t)))
            .map(s => ({ subject: s, topic: (s.topicos || []).find(t => !Check.done(t)), falta: falta[String(s.id)] || 0 }))
            .sort((a, b) => b.falta - a.falta).slice(0, 8);
        return out;
    }
    function swap(id) {
        const plan = planFor(iso()), item = plan.itens.find(entry => entry.id === id);
        if (!item) return;
        const o = swapOptions(item), opt = (s, t, extra = '') => `<button type="button" class="hj-opt" data-swap-s="${esc(s.id)}" data-swap-t="${esc(t?.id || '')}" ${color(s)}>${t ? window.KingMaterias.topicIcon(s, t, 34) : B.icon(s.subject, 34)}<span><b>${esc(t?.nome || s.subject)}</b><small>${esc(s.subject)}${extra}</small></span></button>`;
        const node = UI.modal('hjSwap', `Trocar: ${item.nome}`, `${o.topics.length ? `<h3>Outro assunto de ${esc(subjectOf(item)?.subject || '')}</h3><div class="hj-opts">${o.topics.map(r => opt(r.subject, r.topic)).join('')}</div>` : ''}<h3>Outra matéria</h3><div class="hj-opts">${o.subjects.map(r => opt(r.subject, r.topic, r.falta ? ` · faltam ${hm(r.falta * 60)} na semana` : '')).join('') || '<p class="qg-muted">Nenhuma outra matéria com conteúdo pendente.</p>'}</div><p class="qg-muted">O tempo conta na meta da matéria que você realmente estudar.</p>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button>');
        B.hydrate(node);
        node.addEventListener('click', event => {
            const b = event.target.closest('[data-swap-s]');
            if (!b) return;
            const s = appData.cycleItems.find(x => String(x.id) === b.dataset.swapS), t = s?.topicos?.find(x => String(x.id) === b.dataset.swapT);
            if (!s) return;
            const before = structuredClone({ plans: list('dayPlans'), sched: appData.studySchedule });
            if (item.blockId && flexOn()) window.KingFlexCore.edit(appData.studySchedule, { weekKey: window.KingCronogramaCore.monday(iso()), id: item.blockId, changes: { subjectId: s.id, conteudos: [] }, today: iso() });
            const fresh = planFor(iso());
            savePlan({ ...fresh, itens: fresh.itens.map(x => x.id === id ? { ...x, subjectId: s.id, topicId: t?.id || '', itemId: '', nome: t?.nome || s.subject, anexos: undefined, trocado: true } : x) });
            node.close(); signature = ''; render();
            mostrarDesfazer(`Trocado por ${t?.nome || s.subject}.`, () => { appData.dayPlans = before.plans; appData.studySchedule = before.sched; saveAppData(); signature = ''; render(); });
        });
    }
    /* ---------- Limpar dia: tira os blocos de hoje; o tempo volta para o saldo da semana ---------- */
    function clearDay() {
        if (!flexOn()) return;
        const node = UI.modal('hjClear', 'Limpar o dia?', '<p>Todos os blocos de estudo de hoje saem. O tempo deles volta para a meta da semana e aparece como sugestão nos próximos dias. Nada do que você já estudou é apagado.</p>', '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-clear-ok>Limpar dia</button>');
        node.querySelector('[data-clear-ok]').addEventListener('click', () => {
            const core = window.KingCronogramaCore, key = core.monday(iso()), before = structuredClone({ plans: list('dayPlans'), sched: appData.studySchedule });
            const r = window.KingFlexCore.limparDia(appData.studySchedule, { weekKey: key, day: core.dayOf(iso()), today: iso(), studied: studiedWeek(key), ctx: flexCtx() });
            node.close();
            if (!r.ok) return showToast(r.message, true);
            appData.dayPlans = list('dayPlans').filter(plan => plan.id !== iso());
            saveAppData(); signature = ''; render();
            mostrarDesfazer(`Dia limpo: ${hm(r.minutos * 60)} voltaram para a semana.`, () => { appData.dayPlans = before.plans; appData.studySchedule = before.sched; saveAppData(); signature = ''; render(); });
        });
    }
    const refresh = () => { if (document.getElementById('dashboard').classList.contains('active')) render(); };
    window.addEventListener('king-master-section', event => { if (event.detail === 'dashboard') render(); });
    window.addEventListener('king-master-data-changed', refresh);
    window.addEventListener('king-master-aberto', refresh);
    window.addEventListener('king-master-auth-ready', refresh);
    setInterval(() => { if (!document.hidden) refresh(); checkReminders().catch(() => {}); }, 60000);
    setTimeout(render, 0);
    window.KingHoje = { render: refresh, closeDay, report, planFor, daySummary, examInfo, blocksOf };
})();
