/* Perfil: nível pelo progresso real, rumo à prova, recordes, conquistas e recompensas. */
(() => {
    const Core = window.KingProgressCore, Check = window.KingChecklistCore, Err = window.KingErrosCore, UI = window.KingUI, B = window.KingBase, box = document.getElementById('perfilRoot');
    if (!Core || !Check || !UI || !box) return;
    const { esc, hm, br } = UI, nf = n => Number(n).toLocaleString('pt-BR');
    const ICONS = { questao: 'check-circle', erro: 'pencil-line', superado: 'trophy', revisao: 'brain', fila: 'arrows-clockwise', conteudo: 'books', simulado: 'exam' };
    const entries = () => appData.historyItems.map(item => ({ date: dataHistoricoISO(item), seconds: Math.max(0, Number(item.tempoSegundos) || 0), questions: Math.max(0, Number(item.questoes) || 0), hits: Math.max(0, Number(item.acertos) || 0) })).filter(e => e.date);
    const essay = () => Math.max(0, ...appData.redacaoItems.map(r => ['c1', 'c2', 'c3', 'c4', 'c5'].reduce((n, k) => n + (Number(r[k]) || 0), 0)));
    const rewards = () => Array.isArray(appData.rewards) ? appData.rewards : (appData.rewards = []);
    function stats() {
        const count = Core.counts(appData, Check.done, Err?.won), xp = Core.total(count);
        return { count, xp, ...Core.level(xp) };
    }
    function oldGoals() {
        const list = (Array.isArray(appData.metas) ? appData.metas : []).filter(meta => meta?.titulo);
        return list.length ? `<details class="pf-old"><summary>Metas antigas (${list.length})</summary><ul>${list.map(meta => `<li><span>${esc(meta.titulo)}</span><small>${meta.concluidaEm || meta.concluida || meta.feita ? 'feita' : meta.alvo ? `alvo ${esc(meta.alvo)}` : ''}</small></li>`).join('')}</ul></details>` : '';
    }
    function render() {
        const s = stats(), all = entries(), rec = Core.records(all), total = Check.progress(appData.cycleItems), exam = window.KingHoje.examInfo(), plan = appData.studentPlan || {}, since = Date.now() - 28 * 86400000;
        const recent = appData.cycleItems.flatMap(x => x.topicos || []).filter(t => Check.done(t) && Number(t.verificacao?.primeiraEm || t.verificacao?.em) >= since).length;
        const pace = Core.pace({ ...total, recent, days: exam.days }), ach = Core.achievements({ count: s.count, questions: all.reduce((n, x) => n + x.questions, 0), clears: (appData.queueClears || []).map(c => c.id), essay: essay() });
        const record = (icon, label, value, date) => `<div class="pf-tile">${B.ph(icon)}<b>${value}</b><span>${label}</span><small>${date ? br(date) : ''}</small></div>`;
        box.innerHTML = `<section class="pf-level">${B.ring(s.pct, 148, `<b>${s.level}</b><small>nível</small>`)}<div><h2>${s.xp ? `${nf(s.xp)} XP até aqui` : 'Seu primeiro XP vem da próxima questão certa'}</h2><p class="qg-muted">Faltam ${nf(s.next - s.xp)} XP para o nível ${s.level + 1}.</p><div class="pf-xp">${Object.entries(Core.LABELS).map(([k, label]) => `<div>${B.ph(ICONS[k])}<b>${nf(s.count[k])}</b><span>${label}</span><small>${Core.XP[k]} XP cada</small></div>`).join('')}</div></div></section>
            <section class="pf-sec"><div class="qg-row"><h2 class="qg-sp">Rumo à prova</h2><button type="button" class="qg-pill" data-pf="plan">${B.ph('pencil-simple')}Ajustar</button></div><p class="pf-answer">${exam.days} dias para a prova, ${total.total - total.done} ${total.total - total.done === 1 ? 'conteúdo' : 'conteúdos'} pela frente.</p><div class="qg-bar"><i style="width:${total.total ? total.done / total.total * 100 : 0}%"></i></div><p class="qg-muted">${total.done} de ${total.total} concluídos${total.total && total.done < total.total ? ` · precisa de ${String(pace.needPerWeek).replace('.', ',')} por semana, seu ritmo é ${String(pace.perWeek).replace('.', ',')}` : ''}${plan.course ? ` · ${esc(plan.course)}` : ''}${plan.target ? ` · meta ${esc(plan.target)}` : ''}</p></section>
            <section class="pf-sec"><div class="qg-row"><h2 class="qg-sp">Recordes</h2><button type="button" class="qg-pill" data-pf="week">${B.ph('note-pencil')}Relatório da semana</button></div><div class="pf-tiles">${record('clock', 'maior dia', rec.dayTime.value ? hm(rec.dayTime.value) : '–', rec.dayTime.date)}${record('question', 'questões em um dia', rec.dayQuestions.value || '–', rec.dayQuestions.date)}${record('calendar-blank', 'maior semana', rec.weekTime.value ? hm(rec.weekTime.value) : '–', rec.weekTime.date)}${record('trophy', 'erros superados', s.count.superado || '–')}</div></section>
            <section class="pf-sec"><h2>Conquistas</h2><div class="pf-ach">${ach.map(a => `<div class="${a.done ? 'done' : ''}">${B.ring(a.now / a.goal * 100, 52, B.ph(a.done ? 'check' : 'trophy'))}<span><b>${a.name}</b><small>${a.done ? 'Feita' : `${nf(a.now)} de ${nf(a.goal)}`}</small></span></div>`).join('')}</div></section>
            <section class="pf-sec"><h2>Recompensas</h2><ul class="pf-rewards">${rewards().map(r => `<li data-id="${esc(r.id)}"><span><b>${esc(r.nome)}</b><small>nível ${r.nivel}</small></span>${r.usadaEm ? '<em>Aproveitada</em>' : s.level >= r.nivel ? '<button type="button" class="qg-btn" data-pf="use">Aproveitar</button>' : `<em>${r.nivel - s.level === 1 ? 'falta 1 nível' : `faltam ${r.nivel - s.level} níveis`}</em>`}<button type="button" class="qg-pill" data-pf="remove" aria-label="Apagar ${esc(r.nome)}">${B.ph('x')}</button></li>`).join('')}</ul><form class="pf-form"><input class="cycle-input" name="nome" maxlength="80" required placeholder="Ex.: ir ao cinema" aria-label="Recompensa"><label>no nível <input class="cycle-input" name="nivel" type="number" min="${s.level + 1}" max="200" value="${s.level + 1}" required></label><button class="qg-btn light">Adicionar</button></form></section>${oldGoals()}`;
        B.hydrate(box);
    }
    function weekReport() {
        const today = dataLocalISO(), start = Core.monday(today), all = entries(), w = Core.week(all, today), days = Array.from({ length: 7 }, (_, i) => Core.add(start, i)), subjects = {};
        for (const item of appData.historyItems) if (dataHistoricoISO(item) >= start && dataHistoricoISO(item) <= today) { const t = subjects[item.materia] ||= { s: 0, q: 0, h: 0 }; t.s += Number(item.tempoSegundos) || 0; t.q += Number(item.questoes) || 0; t.h += Number(item.acertos) || 0; }
        UI.print(`Semana de ${br(start)}`, `<h1>Semana de ${br(start)}</h1><p>${hm(w.now.seconds)} de estudo · ${w.now.questions} questões${w.now.pct === null ? '' : ` · ${w.now.pct}% de acerto`} · ${w.now.days} dias</p><h2>Dias</h2><table><tr><th>Dia</th><th>Tempo</th><th>Questões</th></tr>${days.map(d => { const r = Core.range(all, d, Core.add(d, 1)); return `<tr><td>${br(d)}</td><td>${hm(r.seconds)}</td><td>${r.questions ? `${r.hits}/${r.questions}` : '–'}</td></tr>`; }).join('')}</table><h2>Matérias</h2><table><tr><th>Matéria</th><th>Tempo</th><th>Acertos</th></tr>${Object.entries(subjects).sort((a, b) => b[1].s - a[1].s).map(([name, t]) => `<tr><td>${esc(name)}</td><td>${hm(t.s)}</td><td>${t.q ? `${t.h}/${t.q}` : '–'}</td></tr>`).join('')}</table>`);
    }
    box.addEventListener('submit', event => { event.preventDefault(); const el = event.target.elements; if (!el.nome.value.trim()) return; rewards().push({ id: UI.uid('premio'), nome: el.nome.value.trim(), nivel: Math.max(2, Number(el.nivel.value) || 2) }); saveAppData(); render(); });
    box.addEventListener('click', event => {
        const action = event.target.closest('[data-pf]')?.dataset.pf;
        if (action === 'week') return weekReport();
        if (action === 'plan') return window.KingStudyEvolution.openProfile();
        const id = event.target.closest('[data-id]')?.dataset.id, reward = rewards().find(r => r.id === id);
        if (!reward) return;
        if (action === 'use') { reward.usadaEm = Date.now(); saveAppData(); B.celebrate(); render(); }
        if (action === 'remove') { const before = rewards(); appData.rewards = before.filter(r => r.id !== id); saveAppData(); render(); mostrarDesfazer('Recompensa apagada.', () => { appData.rewards = before; saveAppData(); render(); }); }
    });
    const visible = () => document.getElementById('perfil').classList.contains('active');
    window.addEventListener('king-master-section', event => { if (event.detail === 'perfil') render(); });
    window.addEventListener('king-theme', () => { if (visible()) render(); });
    window.addEventListener('king-master-data-changed', () => { if (visible() && !box.contains(document.activeElement)) render(); });
    window.KingProgress = { render, stats, refresh: () => { if (visible()) render(); } };
    if (visible()) render();
})();
