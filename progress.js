/* Perfil como painel pessoal: nível, semana, recordes, meses, rumo ao ENEM, recompensas e conquistas. */
(() => {
    const Core = window.KingProgressCore, Check = window.KingChecklistCore, UI = window.KingUI, box = document.getElementById('progressPanel');
    if (!Core || !Check || !UI || !box) return;
    const { esc, hm, br } = UI;
    const entries = () => appData.historyItems.map(item => ({ date: dataHistoricoISO(item), seconds: Math.max(0, Number(item.tempoSegundos) || 0), questions: Math.max(0, Number(item.questoes) || 0), hits: Math.max(0, Number(item.acertos) || 0) })).filter(e => e.date);
    const arrow = value => ({ up: '<span class="pg-up" aria-label="subiu">▲</span>', down: '<span class="pg-down" aria-label="caiu">▼</span>', same: '<span aria-label="igual">＝</span>' }[value] || '');
    const essay = () => Math.max(0, ...appData.redacaoItems.map(r => ['c1', 'c2', 'c3', 'c4', 'c5'].reduce((n, k) => n + (Number(r[k]) || 0), 0)));
    function stats() {
        const count = Core.counts(appData, Check.done), xp = Core.total(count);
        return { count, xp, ...Core.level(xp) };
    }
    function exam() {
        const plan = appData.studentPlan || {}, today = dataLocalISO(), own = [plan.examDate, plan.examDate2].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && d >= today).sort()[0];
        const date = own || window.KingMetas?.ENEM_PREVISTO?.dia1 || '';
        return { date, predicted: !own, days: date ? Math.max(0, Math.round((new Date(`${date}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000)) : 0, plan };
    }
    function estimate() {
        const scores = (appData.simuladosItems || []).filter(s => Number(s.total) > 0).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-3);
        const total = scores.reduce((n, s) => n + Number(s.total), 0);
        return total ? Math.round(scores.reduce((n, s) => n + (Number(s.acertos) || 0), 0) / total * 100) : null;
    }
    const rewards = () => Array.isArray(appData.rewards) ? appData.rewards : (appData.rewards = []);
    function render() {
        const s = stats(), all = entries(), today = dataLocalISO(), w = Core.week(all, today), months = Core.months(all, today), rec = Core.records(all), max = Math.max(1, ...months.map(m => m.seconds));
        const total = Check.progress(appData.cycleItems), e = exam(), since = Date.now() - 28 * 86400000;
        const recent = appData.cycleItems.flatMap(x => x.topicos || []).filter(t => Check.done(t) && Number(t.verificacao?.primeiraEm || t.verificacao?.em) >= since).length;
        const pace = Core.pace({ ...total, recent, days: e.days }), est = estimate(), target = parseFloat(String(e.plan.target || '').replace(',', '.'));
        const questions = all.reduce((n, x) => n + x.questions, 0), ach = Core.achievements({ count: s.count, questions, clears: (appData.queueClears || []).map(c => c.id), essay: essay() });
        const stat = (label, now, before, a) => `<div class="pg-stat"><span>${label}</span><b>${now} ${arrow(a)}</b><small>semana passada: ${before}</small></div>`;
        box.innerHTML = `<section class="king-card"><div class="pg-level"><b>Nível ${s.level}</b><span>${s.xp.toLocaleString('pt-BR')} XP · faltam ${(s.next - s.xp).toLocaleString('pt-BR')}</span></div><div class="king-bar"><i style="width:${s.pct}%"></i></div><details><summary>De onde vem o XP</summary><ul class="tr-topics">${Object.entries(Core.LABELS).map(([k, label]) => `<li><span>${label} (${Core.XP[k]} cada)</span><b>${s.count[k].toLocaleString('pt-BR')}</b></li>`).join('')}</ul></details></section>
            <section class="king-card"><h2>Rumo ao ENEM</h2><div class="king-bar"><i style="width:${total.total ? total.done / total.total * 100 : 0}%"></i></div><p>${total.done} de ${total.total} conteúdos · ${e.days} dias${e.date ? ` até ${br(e.date)}${e.predicted ? ' (data prevista)' : ''}` : ''}</p><p class="king-muted">${total.total && total.done < total.total ? `Para fechar tudo: ${pace.needPerWeek} por semana. Seu ritmo no último mês: ${pace.perWeek}.${pace.onTrack ? ' Está no ritmo.' : ''}` : total.total ? 'Checklist completo.' : 'Carregue o checklist em Matérias.'}</p><p>Acerto estimado pelos 3 últimos simulados: <b>${est === null ? 'sem simulados' : `${est}%`}</b>${Number.isFinite(target) ? ` · nota que você busca: <b>${esc(e.plan.target)}</b>` : ''}${e.plan.course ? ` · ${esc(e.plan.course)}` : ''}</p></section>
            <section class="king-card"><h2>Esta semana</h2><div class="pg-stats">${stat('Tempo', hm(w.now.seconds), hm(w.before.seconds), w.arrows.seconds)}${stat('Questões', w.now.questions, w.before.questions, w.arrows.questions)}${stat('Acerto', w.now.pct === null ? '—' : `${w.now.pct}%`, w.before.pct === null ? '—' : `${w.before.pct}%`, w.arrows.pct)}${stat('Dias', w.now.days, w.before.days, w.arrows.days)}</div><button type="button" class="cycle-btn" data-pg="week">Relatório da semana</button></section>
            <section class="king-card"><h2>Últimos meses</h2><div class="pg-months">${months.map(m => `<div><span>${hm(m.seconds)}</span><i style="height:${Math.max(3, m.seconds / max * 110)}px"></i><b>${m.key.slice(5)}/${m.key.slice(2, 4)}</b><small>${m.pct === null ? '—' : `${m.pct}%`}</small></div>`).join('')}</div></section>
            <section class="king-card"><h2>Recordes</h2><ul class="tr-topics"><li><span>Maior dia</span><b>${rec.dayTime.value ? `${hm(rec.dayTime.value)} · ${br(rec.dayTime.date)}` : '—'}</b></li><li><span>Mais questões em um dia</span><b>${rec.dayQuestions.value ? `${rec.dayQuestions.value} · ${br(rec.dayQuestions.date)}` : '—'}</b></li><li><span>Maior semana</span><b>${rec.weekTime.value ? `${hm(rec.weekTime.value)} · de ${br(rec.weekTime.date)}` : '—'}</b></li></ul></section>
            <section class="king-card"><h2>Conquistas</h2><ul class="tr-topics">${ach.map(a => `<li class="${a.done ? 'pg-done' : ''}"><span>${a.done ? '✓ ' : ''}${a.name}</span><b>${a.done ? 'Feita' : `${a.now.toLocaleString('pt-BR')}/${a.goal.toLocaleString('pt-BR')}`}</b></li>`).join('')}</ul></section>
            <section class="king-card"><h2>Recompensas</h2><ul class="tr-topics">${rewards().map(r => `<li data-id="${esc(r.id)}"><span>${esc(r.nome)} <small class="king-muted">nível ${r.nivel}</small></span><span class="king-row">${r.usadaEm ? '<b>Aproveitada</b>' : s.level >= r.nivel ? '<button type="button" class="cycle-btn primary" data-pg="use">Aproveitar</button>' : `<b>falta ${r.nivel - s.level} ${r.nivel - s.level === 1 ? 'nível' : 'níveis'}</b>`}<button type="button" class="cycle-btn" data-pg="remove" aria-label="Apagar ${esc(r.nome)}">×</button></span></li>`).join('')}</ul><form class="king-row"><input class="cycle-input grow" name="nome" maxlength="80" required placeholder="Ex.: ir ao cinema" aria-label="Recompensa"><input class="cycle-input ck-min" name="nivel" type="number" min="${s.level + 1}" max="200" value="${s.level + 1}" required aria-label="Nível"><button class="cycle-btn">Adicionar</button></form></section>`;
    }
    function weekReport() {
        const today = dataLocalISO(), start = Core.monday(today), all = entries(), w = Core.week(all, today), days = Array.from({ length: 7 }, (_, i) => Core.add(start, i));
        const topics = {};
        for (const item of appData.historyItems) if (dataHistoricoISO(item) >= start && dataHistoricoISO(item) <= today) { const t = topics[item.materia] ||= { s: 0, q: 0, h: 0 }; t.s += Number(item.tempoSegundos) || 0; t.q += Number(item.questoes) || 0; t.h += Number(item.acertos) || 0; }
        UI.print(`Semana de ${br(start)}`, `<h1>Semana de ${br(start)}</h1><p>${hm(w.now.seconds)} de estudo · ${w.now.questions} questões${w.now.pct === null ? '' : ` · ${w.now.pct}% de acerto`} · ${w.now.days} dias</p><h2>Dias</h2><table><tr><th>Dia</th><th>Tempo</th><th>Questões</th></tr>${days.map(d => { const r = Core.range(all, d, Core.add(d, 1)); return `<tr><td>${br(d)}</td><td>${hm(r.seconds)}</td><td>${r.questions ? `${r.hits}/${r.questions}` : '—'}</td></tr>`; }).join('')}</table><h2>Matérias</h2><table><tr><th>Matéria</th><th>Tempo</th><th>Acertos</th></tr>${Object.entries(topics).sort((a, b) => b[1].s - a[1].s).map(([name, t]) => `<tr><td>${esc(name)}</td><td>${hm(t.s)}</td><td>${t.q ? `${t.h}/${t.q}` : '—'}</td></tr>`).join('')}</table>`);
    }
    box.addEventListener('submit', event => { event.preventDefault(); const el = event.target.elements; if (!el.nome.value.trim()) return; rewards().push({ id: UI.uid('premio'), nome: el.nome.value.trim(), nivel: Math.max(2, Number(el.nivel.value) || 2) }); saveAppData(); render(); });
    box.addEventListener('click', event => {
        const action = event.target.closest('[data-pg]')?.dataset.pg;
        if (action === 'week') return weekReport();
        const id = event.target.closest('[data-id]')?.dataset.id, reward = rewards().find(r => r.id === id);
        if (!reward) return;
        if (action === 'use') { reward.usadaEm = Date.now(); saveAppData(); render(); }
        if (action === 'remove') { const before = rewards(); appData.rewards = before.filter(r => r.id !== id); saveAppData(); render(); mostrarDesfazer('Recompensa apagada.', () => { appData.rewards = before; saveAppData(); render(); }); }
    });
    const visible = () => document.getElementById('perfil').classList.contains('active');
    window.addEventListener('king-master-section', event => { if (event.detail === 'perfil') render(); });
    window.addEventListener('king-master-data-changed', () => { if (visible() && !box.contains(document.activeElement)) render(); });
    window.KingProgress = { render, stats, refresh: () => { if (visible()) render(); if (typeof renderGamificacao === 'function') renderGamificacao(); } };
    setTimeout(() => { if (typeof renderGamificacao === 'function') renderGamificacao(); if (visible()) render(); }, 0);
})();
