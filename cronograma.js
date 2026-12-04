/* Tela Cronograma (estilos em cronograma.css): grade da semana (semana-modelo + exceções), arrastar, puxar a borda e editar.
   Mouse, toque e caneta pelo mesmo código (Pointer Events). As regras ficam em cronograma-core.js. */
(() => {
    'use strict';
    const C = window.KingCronogramaCore, B = window.KingBase, UI = window.KingUI, { esc } = UI;
    const root = document.getElementById('cronogramaRoot');
    if (!root || !C) return;
    const Check = () => window.KingChecklistCore;
    const SNAP = 15, DAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
    const today = () => dataLocalISO();
    const S = () => { if (!appData.studySchedule?.template) C.migrate(appData, today()); return appData.studySchedule; };
    const state = { week: C.monday(today()), day: C.dayOf(today()), drag: null, swipe: null };
    const subjectOf = id => (appData.cycleItems || []).find(s => String(s.id) === String(id));
    const nextTopic = subject => (subject?.topicos || []).find(t => !(Check()?.done?.(t) ?? t.concluido));
    // Cor da matéria; extra entra no mesmo style (dois atributos style no mesmo elemento: o segundo é ignorado).
    const color = (subject, extra = '') => (subject ? window.KingMaterias.color(subject) : 'data-subject-color="outra" style="--c:var(--accent-color)"').replace('style="', `style="${extra}`);
    const hm = min => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m}min`; };
    const past = () => state.week < C.monday(today());
    const blocks = () => C.week(S(), state.week, today()).blocks;
    const nameOf = b => subjectOf(b.subjectId)?.subject || b.label || 'Sem matéria';
    const oneDay = () => matchMedia('(max-width: 899px), (orientation: portrait) and (max-width: 1100px)').matches;

    /* ---------- grade ---------- */
    function range(list) {
        const starts = list.map(b => C.toMinutes(b.start)), ends = list.map(C.end);
        const from = Math.min(7 * 60, ...starts.map(m => Math.floor(m / 60) * 60));
        const to = Math.max(17 * 60, ...ends.map(m => Math.ceil(m / 60) * 60));
        return { from, to };
    }
    function blockHtml(b, from, { changed, still, old } = {}) {
        const subject = subjectOf(b.subjectId), topic = subject && b.type !== 'redacao' ? nextTopic(subject) : null, stop = C.end(b);
        const cls = ['cr-block', `t-${b.type}`, b.status === 'completed' ? 'ok' : '', b.duration < 60 ? 'short' : '', changed?.has(String(b.id)) ? (old ? 'was' : 'hot') : ''].filter(Boolean).join(' ');
        const when = `${b.start}–${C.toClock(stop)}`;
        return `<div class="${cls}" data-id="${esc(b.id)}" ${color(subject, `--top:${C.toMinutes(b.start) - from};--dur:${b.duration};`)} ${still ? '' : 'tabindex="0" role="button"'} aria-label="${esc(`${nameOf(b)}, ${when}`)}">
            <span class="cr-bi">${subject ? B.icon(subject.subject, 26) : B.ph('arrows-clockwise')}</span>
            <span class="cr-bt"><b>${esc(nameOf(b))}</b><small>${when}${b.type !== 'teoria' ? ` · ${C.TYPES[b.type]}` : ''}</small>${topic ? `<em>${esc(topic.nome)}</em>` : ''}</span>
            ${still ? '' : '<span class="cr-grip" data-grip aria-hidden="true"></span>'}${b.status === 'completed' ? `<span class="cr-done">${B.ph('check')}</span>` : ''}</div>`;
    }
    // Também usada na prévia da IA (still = sem arrastar; changed = destacados).
    // days: só alguns dias (a prévia mostra só os que mudam); old: lista "antes" (alterados ficam tracejados).
    function gridHtml(list, { weekKey = state.week, changed, still = false, gone = [], days: only = [1, 2, 3, 4, 5, 6, 7], old = false } = {}) {
        const { from, to } = range(list), now = today(), hours = [];
        for (let m = from; m < to; m += 60) hours.push(`<span style="--top:${m - from}">${String(m / 60).padStart(2, '0')}:00</span>`);
        const days = only.map(day => {
            const date = C.dateOf(weekKey, day), mine = list.filter(b => Number(b.day) === day);
            const lost = gone.filter(b => Number(b.day) === day).map(b => `<div class="cr-block gone" ${color(subjectOf(b.subjectId), `--top:${C.toMinutes(b.start) - from};--dur:${b.duration};`)}><span class="cr-bt"><b>${esc(nameOf(b))}</b><small>sai</small></span></div>`).join('');
            return `<div class="cr-day${date === now ? ' now' : ''}${day === state.day ? ' sel' : ''}${day === 7 ? ' sun' : ''}" data-day="${day}"><header><span>${DAY_SHORT[day - 1]}</span><b>${Number(date.slice(8))}</b></header><div class="cr-col" data-day="${day}">${mine.map(b => blockHtml(b, from, { changed, still, old })).join('')}${lost}</div></div>`;
        }).join('');
        return `<div class="cr-grid${still ? ' still' : ''}" style="--span:${to - from};--cols:${only.length}" data-from="${from}"><div class="cr-times"><header></header><div class="cr-tcol">${hours.join('')}</div></div>${days}</div>`;
    }
    function sideHtml(list) {
        const planned = C.minutesBySubject(list), subjects = appData.cycleItems || [];
        const total = Object.values(planned).reduce((a, b) => a + b, 0), meta = subjects.reduce((a, s) => a + (Number(s.schedule?.weeklyMinutes) || 0), 0);
        const v = C.validate(list.filter(b => b.status !== 'skipped'), subjects);
        const pills = [
            v.overlaps.length ? `<span class="qg-pill bad">${B.ph('warning')} ${v.overlaps.length === 1 ? '1 sobreposição' : `${v.overlaps.length} sobreposições`}</span>` : '',
            v.sunday.length ? `<span class="qg-pill bad">${B.ph('warning')} Domingo ocupado</span>` : '',
            ...v.missing.slice(0, 3).map(s => `<span class="qg-pill">Sem bloco: ${esc(s.subject)}</span>`),
        ].filter(Boolean).join('');
        return `<aside class="cr-side"><header><h2>Horas da semana</h2><p class="qg-muted">${hm(total)}${meta ? ` de ${hm(meta)}` : ''}</p></header>
            <div class="cr-metas">${subjects.map(s => {
                const p = planned[s.id] || 0, goal = Number(s.schedule?.weeklyMinutes) || 0, pct = goal ? Math.min(100, p / goal * 100) : (p ? 100 : 0);
                return `<button type="button" class="cr-meta${goal && p > goal ? ' over' : ''}" data-cr="meta" data-id="${esc(s.id)}" ${color(s)}>${B.icon(s.subject, 26)}<span class="qg-sp"><span class="cr-mrow"><b>${esc(s.subject)}</b><small>${hm(p)} / ${goal ? hm(goal) : '—'}</small></span><span class="qg-bar"><i style="width:${pct}%"></i></span></span></button>`;
            }).join('')}</div>${pills ? `<div class="cr-pills">${pills}</div>` : ''}</aside>`;
    }
    function weekLabel() {
        const a = C.fromIso(state.week), b = C.fromIso(C.addDays(state.week, 6)), f = d => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
        const now = C.monday(today()), diff = Math.round((a - C.fromIso(now)) / 864e5 / 7);
        return [`${f(a)} – ${f(b)}`, diff === 0 ? 'Esta semana' : diff === 1 ? 'Próxima semana' : diff === -1 ? 'Semana passada' : diff > 0 ? `Daqui a ${diff} semanas` : `Há ${-diff} semanas`];
    }
    function render() {
        if (!root.isConnected) return;
        const list = blocks(), [range_, rel] = weekLabel(), single = oneDay();
        root.classList.toggle('one-day', single);
        root.innerHTML = `<div class="qg-row mt-head cr-head"><h1 class="qg-sp">Cronograma</h1>
            <div class="cr-week"><button type="button" class="qg-round" data-cr="prev" aria-label="Semana anterior">${B.ph('caret-left')}</button><button type="button" class="cr-wlabel" data-cr="today"><b>${range_}</b><small>${rel}</small></button><button type="button" class="qg-round" data-cr="next" aria-label="Próxima semana">${B.ph('caret-right')}</button></div>
            ${past() ? '' : `<button type="button" class="qg-btn" data-cr="new">${B.ph('plus')} Bloco</button>`}<button type="button" class="qg-round" data-cr="more" aria-label="Mais opções">${B.ph('sliders-horizontal')}</button></div>
            ${single ? `<div class="cr-chips" role="tablist" aria-label="Dia">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button type="button" role="tab" data-cr="day" data-day="${d}" aria-selected="${d === state.day}"${C.dateOf(state.week, d) === today() ? ' class="now"' : ''}>${DAY_SHORT[d - 1]}<b>${Number(C.dateOf(state.week, d).slice(8))}</b></button>`).join('')}</div>` : ''}
            <div class="cr-layout"><div class="cr-board${past() ? ' past' : ''}">${gridHtml(list)}</div>${sideHtml(list)}</div>`;
        B.hydrate?.(root);
    }

    /* ---------- escolha do escopo ---------- */
    function askScope(title) {
        return new Promise(resolve => {
            let answer = null;
            const node = UI.modal('crScope', title, '<p class="qg-muted">Esta mudança vale para…</p>', '<button type="button" class="qg-btn light" data-scope="semana">Só esta semana</button><button type="button" class="qg-btn" data-scope="todas">Todas as semanas</button>');
            node.addEventListener('click', event => { const s = event.target.closest('[data-scope]')?.dataset.scope; if (s) { answer = s; node.close(); } });
            node.addEventListener('king-close', () => resolve(answer));
        });
    }
    function commit(fn, message) {
        const before = JSON.stringify(appData.studySchedule);
        const r = fn();
        if (r && r.ok === false) { showToast(r.message || 'Não foi possível mudar.', true); render(); return; }
        saveAppData(); render(); refreshOthers();
        const v = C.validate(blocks(), []);
        const extra = v.overlaps.length ? ' Atenção: blocos sobrepostos.' : v.sunday.length ? ' Atenção: domingo ocupado.' : '';
        mostrarDesfazer(`${message}${extra}`, () => { appData.studySchedule = JSON.parse(before); saveAppData(); render(); refreshOthers(); });
    }
    const refreshOthers = () => { window.KingHoje?.render?.(); };

    /* ---------- editar ---------- */
    function openEdit(id, preset = {}) {
        if (past()) return showToast('Semana passada: só para consulta.');
        const b = id ? blocks().find(x => String(x.id) === String(id)) : null;
        const base = b || { day: state.day, start: freeStart(state.day), duration: 60, subjectId: appData.cycleItems?.[0]?.id ?? '', type: 'teoria', ...preset };
        const subjects = [['', 'Sem matéria (revisões, simulado)'], ...(appData.cycleItems || []).map(s => [s.id, s.subject])];
        const canStart = b && b.subjectId && b.status !== 'completed' && state.week === C.monday(today());
        const node = UI.modal('crEdit', b ? 'Editar bloco' : 'Novo bloco', `<form class="cr-form">
            <label>Matéria<select class="qg-input" name="subjectId">${UI.options(subjects, String(base.subjectId ?? ''))}</select></label>
            <label class="cr-label"${base.subjectId ? ' hidden' : ''}>Nome<input class="qg-input" name="label" maxlength="40" value="${esc(base.label || 'Revisões + questões')}"></label>
            <label>Tipo<select class="qg-input" name="type">${UI.options(Object.entries(C.TYPES), base.type)}</select></label>
            <label>Dia<select class="qg-input" name="day">${UI.options(C.DAYS.map((d, i) => [i + 1, d]), String(base.day))}</select></label>
            <div class="cr-two"><label>Início<input class="qg-input" type="time" name="start" step="300" value="${esc(base.start)}" required></label>
            <label>Duração<span class="cr-dur"><input class="qg-input" type="number" name="h" min="0" max="12" inputmode="numeric" value="${Math.floor(base.duration / 60)}"> h <input class="qg-input" type="number" name="m" min="0" max="55" step="5" inputmode="numeric" value="${base.duration % 60}"> min</span></label></div>
        </form>`, `${b ? `<button type="button" class="qg-btn light" data-ed="delete">${B.ph('trash')} Apagar</button>` : ''}${canStart ? `<button type="button" class="qg-btn light" data-ed="start">${B.ph('play')} Iniciar</button>` : ''}<button type="button" class="qg-btn" data-ed="save">Salvar</button>`);
        const form = node.querySelector('form');
        form.elements.subjectId.addEventListener('change', () => { node.querySelector('.cr-label').hidden = Boolean(form.elements.subjectId.value); });
        node.addEventListener('click', async event => {
            const action = event.target.closest('[data-ed]')?.dataset.ed;
            if (!action) return;
            if (action === 'start') { node.close(); startBlock(b.id); return; }
            if (action === 'delete') {
                node.close();
                const scope = b.tpl ? await askScope('Apagar bloco') : 'semana';
                if (scope) commit(() => C.remove(S(), { weekKey: state.week, id: b.id, scope, today: today() }), 'Bloco apagado.');
                return;
            }
            const f = form.elements, duration = (Number(f.h.value) || 0) * 60 + (Number(f.m.value) || 0);
            if (!C.validClock(f.start.value)) return showToast('Escolha a hora de início.', true);
            if (duration < 5) return showToast('A duração precisa ter pelo menos 5 minutos.', true);
            if (C.toMinutes(f.start.value) + duration > 24 * 60) return showToast('O bloco passa da meia-noite.', true);
            const sub = f.subjectId.value, subject = sub === '' ? '' : subjectOf(sub)?.id ?? sub;
            const changes = { subjectId: subject, type: f.type.value, day: Number(f.day.value), start: f.start.value, duration, label: subject === '' ? f.label.value.trim().slice(0, 40) || 'Revisões + questões' : undefined };
            node.close();
            const scope = await askScope(b ? 'Salvar mudança' : 'Novo bloco');
            if (!scope) return;
            if (b) commit(() => C.edit(S(), { weekKey: state.week, id: b.id, changes, scope, today: today() }), scope === 'todas' ? 'Mudança aplicada em todas as semanas.' : 'Mudança só nesta semana.');
            else commit(() => C.add(S(), { weekKey: state.week, block: changes, scope, today: today() }), scope === 'todas' ? 'Bloco criado em todas as semanas.' : 'Bloco criado nesta semana.');
        });
    }
    function freeStart(day) {
        const mine = blocks().filter(b => Number(b.day) === Number(day));
        return mine.length ? C.toClock(Math.min(23 * 60, Math.max(...mine.map(C.end)) + 15)) : '08:00';
    }
    function openMeta(id) {
        const s = subjectOf(id); if (!s) return;
        const goal = Number(s.schedule?.weeklyMinutes) || 0;
        const node = UI.modal('crMeta', `Meta semanal · ${s.subject}`, `<form class="cr-dur"><input class="qg-input" type="number" name="h" min="0" max="30" inputmode="numeric" value="${Math.floor(goal / 60)}" aria-label="Horas"> h <input class="qg-input" type="number" name="m" min="0" max="55" step="5" inputmode="numeric" value="${goal % 60}" aria-label="Minutos"> min</form>`, '<button type="button" class="qg-btn" data-ok>Salvar</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => {
            const f = node.querySelector('form').elements, min = (Number(f.h.value) || 0) * 60 + (Number(f.m.value) || 0);
            if (min < 0 || min > 1800) return showToast('A meta vai até 30 h por semana.', true);
            s.schedule = { ...(s.schedule || {}), weeklyMinutes: min };
            node.close(); saveAppData(); render();
        });
    }
    function openMore() {
        const node = UI.modal('crMore', 'Semana', `<div class="qs-lines">
            ${past() ? '' : `<button type="button" class="qs-line" data-mo="model">${B.ph('arrow-counter-clockwise')}<span>Voltar esta semana para a semana-modelo</span></button>
            <button type="button" class="qs-line" data-mo="copy">${B.ph('cards')}<span>Copiar esta semana para a próxima</span></button>
            <button type="button" class="qs-line" data-mo="all">${B.ph('calendar-blank')}<span>Usar esta semana como semana-modelo</span></button>`}
            ${window.KingEnemTools?.abrirPesos ? `<button type="button" class="qs-line" data-mo="weights">${B.ph('sliders-horizontal')}<span>Pesos das áreas do ENEM</span></button>` : ''}</div>`);
        node.addEventListener('click', event => {
            const action = event.target.closest('[data-mo]')?.dataset.mo;
            if (!action) return;
            node.close();
            if (action === 'model') commit(() => C.applyTemplate(S(), { weekKey: state.week, today: today() }), 'Semana voltou para a semana-modelo.');
            if (action === 'copy') commit(() => C.copyWeek(S(), { from: state.week, to: C.addDays(state.week, 7), today: today() }), 'Semana copiada para a próxima.');
            if (action === 'all') commit(() => C.copyWeek(S(), { from: state.week, to: state.week, scope: 'todas', today: today() }), 'Esta semana virou a semana-modelo.');
            if (action === 'weights') window.KingEnemTools.abrirPesos();
        });
    }

    /* ---------- arrastar e puxar a borda (mouse, toque e caneta) ---------- */
    root.addEventListener('pointerdown', event => {
        const el = event.target.closest('.cr-block[data-id]');
        if (event.button > 0) return;
        if (!el || past()) { if (oneDay() && event.pointerType !== 'mouse') state.swipe = { x: event.clientX, y: event.clientY }; return; }
        const b = blocks().find(x => String(x.id) === el.dataset.id); if (!b) return;
        const grid = el.closest('.cr-grid');
        state.drag = { el, b, id: b.id, grid, from: Number(grid.dataset.from), x0: event.clientX, y0: event.clientY, lastY: event.clientY, mode: event.target.closest('[data-grip]') ? 'size' : 'move',
            touch: event.pointerType === 'touch', armed: event.pointerType !== 'touch', moved: false, pan: false, day: b.day, start: C.toMinutes(b.start), duration: b.duration, mpp: Number(grid.style.getPropertyValue('--span')) / grid.querySelector('.cr-col').getBoundingClientRect().height };
        try { el.setPointerCapture?.(event.pointerId); } catch { /* ponteiro já solto */ }
        // Toque: segurar um instante para arrastar; sem segurar, o dedo rola a tela ou troca o dia.
        if (state.drag.touch) state.drag.timer = setTimeout(() => { if (state.drag && !state.drag.pan) { state.drag.armed = true; el.classList.add('lift'); navigator.vibrate?.(12); } }, 280);
    });
    root.addEventListener('pointermove', event => {
        const d = state.drag; if (!d) return;
        const dx = event.clientX - d.x0, dy = event.clientY - d.y0;
        if (!d.armed) {
            if (Math.hypot(dx, dy) > 8) { clearTimeout(d.timer); d.pan = true; }
            if (d.pan && Math.abs(dy) > Math.abs(dx)) window.scrollBy(0, d.lastY - event.clientY);
            d.lastY = event.clientY;
            return;
        }
        if (!d.moved && Math.hypot(dx, dy) < 5) return;
        d.moved = true; d.el.classList.add('lift'); event.preventDefault();
        const step = v => Math.round(v * d.mpp / SNAP) * SNAP;
        if (d.mode === 'size') {
            d.newDuration = Math.max(SNAP, Math.min(24 * 60 - d.start, d.duration + step(dy)));
            d.el.style.setProperty('--dur', d.newDuration);
            d.el.querySelector('small').textContent = `${C.toClock(d.start)}–${C.toClock(d.start + d.newDuration)}`;
        } else {
            d.newStart = Math.max(0, Math.min(24 * 60 - d.duration, d.start + step(dy)));
            if (!oneDay()) {
                const col = [...d.grid.querySelectorAll('.cr-col')].find(c => { const r = c.getBoundingClientRect(); return event.clientX >= r.left && event.clientX < r.right; });
                if (col && Number(col.dataset.day) !== d.newDay) { d.newDay = Number(col.dataset.day); col.append(d.el); }
            }
            d.el.style.setProperty('--top', d.newStart - d.from);
            d.el.querySelector('small').textContent = `${C.toClock(d.newStart)}–${C.toClock(d.newStart + d.duration)}`;
        }
    });
    async function finish(event, cancelled) {
        const d = state.drag; state.drag = null;
        if (!d) {
            const s = state.swipe; state.swipe = null;
            if (s && !cancelled) { const dx = event.clientX - s.x, dy = event.clientY - s.y; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftDay(dx < 0 ? 1 : -1); }
            return;
        }
        clearTimeout(d.timer);
        if (cancelled) return render();
        if (d.pan) { const dx = event.clientX - d.x0, dy = event.clientY - d.y0; if (oneDay() && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftDay(dx < 0 ? 1 : -1); return; }
        if (!d.moved) { d.el.classList.remove('lift'); openEdit(d.id); return; }
        const changes = d.mode === 'size' ? { duration: d.newDuration ?? d.duration } : { start: C.toClock(d.newStart ?? d.start), day: d.newDay ?? d.day };
        const same = d.mode === 'size' ? changes.duration === d.duration : changes.start === C.toClock(d.start) && changes.day === d.day;
        if (same) return render();
        const scope = await askScope(d.mode === 'size' ? 'Mudar duração' : 'Mover bloco');
        if (!scope) return render();
        commit(() => C.edit(S(), { weekKey: state.week, id: d.id, changes, scope, today: today() }), scope === 'todas' ? 'Mudança aplicada em todas as semanas.' : 'Mudança só nesta semana.');
    }
    root.addEventListener('pointerup', event => finish(event, false));
    root.addEventListener('pointercancel', event => finish(event, true));
    root.addEventListener('touchmove', event => { if (state.drag?.armed) event.preventDefault(); }, { passive: false });
    root.addEventListener('keydown', event => { const el = event.target.closest?.('.cr-block[data-id]'); if (el && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openEdit(el.dataset.id); } });
    function shiftDay(step) {
        const next = state.day + step;
        if (next < 1) { state.week = C.addDays(state.week, -7); state.day = 7; }
        else if (next > 7) { state.week = C.addDays(state.week, 7); state.day = 1; }
        else state.day = next;
        render();
    }
    root.addEventListener('click', event => {
        const button = event.target.closest('[data-cr]'); if (!button) return;
        const action = button.dataset.cr;
        if (action === 'prev' || action === 'next') { state.week = C.addDays(state.week, action === 'prev' ? -7 : 7); render(); }
        if (action === 'today') goCurrentWeek();
        if (action === 'day') { state.day = Number(button.dataset.day); render(); }
        if (action === 'new') openEdit(null);
        if (action === 'more') openMore();
        if (action === 'meta') openMeta(button.dataset.id);
    });
    let lastSingle = null;
    addEventListener('resize', () => { const single = oneDay(); if (single !== lastSingle && document.getElementById('cronograma')?.classList.contains('active')) { lastSingle = single; render(); } });

    /* ---------- ligação com o cronômetro e a tela Hoje ---------- */
    function goCurrentWeek() { state.week = C.monday(today()); state.day = C.dayOf(today()); render(); }
    function startBlock(id, weekKey = C.monday(today())) {
        const block = C.findBlock(S(), weekKey, id, today()), mat = subjectOf(block?.subjectId);
        if (!block || !mat) return;
        if (appData.pendingStudySession) return showToast('Há uma sessão sem resumo. Registre ou descarte esse lembrete no painel Hoje.', true);
        if (typeof isRunning !== 'undefined' && isRunning) return showToast('Pause ou conclua o cronômetro atual antes de iniciar outro bloco.', true);
        C.week(S(), weekKey, today()).blocks.filter(item => item.status === 'running').forEach(item => { item.status = 'pending'; });
        block.status = 'running';
        appData.activeScheduleBlock = { weekKey, blockId: block.id };
        const set = (elId, value) => { const el = document.getElementById(elId); if (el) el.value = value; };
        const sel = document.getElementById('activeSubjectSelect'); if (sel) sel.value = String(mat.id);
        set('inputHours', Math.floor(block.duration / 60)); set('inputMinutes', block.duration % 60); set('inputSeconds', 0);
        if (typeof setMode === 'function') setMode('estudo');
        if (typeof atualizarSeletorDeMaterias === 'function') atualizarSeletorDeMaterias();
        if (typeof sincronizarTempo === 'function') sincronizarTempo();
        saveAppData();
        if (!document.getElementById('dashboard')?.classList.contains('active')) showSection('dashboard');
        showToast(`${mat.subject}: ${hm(block.duration)} preparados no cronômetro.`);
    }
    function completeFromSession(pending, details) {
        if (!pending?.scheduleBlockId) return false;
        const block = C.findBlock(S(), pending.scheduleWeekKey || C.monday(today()), pending.scheduleBlockId, today()); if (!block) return false;
        if (String(details?.subjectId || '') !== String(block.subjectId)) return false;
        const generic = details?.atividade === 'estudo' ? details.study || {} : details?.simulado || {};
        const seconds = Number(pending.seconds) || block.duration * 60, completed = seconds >= block.duration * 60;
        block.status = completed ? 'completed' : 'pending'; block.registered = completed;
        block.result = { topic: details?.assunto || block.topic || '', questions: Number(generic.total ?? generic.questoes) || 0, hits: Number(generic.acertos) || 0, errors: Number(generic.erros) || 0, notes: details?.comentario || '', activity: details?.atividade || 'estudo', actualMinutes: Math.round(seconds / 60), completedAt: Date.now(), sessionId: String(pending.id || '') };
        if (pending.scheduleCreditNeeded) {
            appData.totalStudySeconds = Number(appData.totalStudySeconds || 0) + seconds;
            if (pending.scheduleWeekKey === C.monday(today())) appData.weeklyChart[Number(block.day) - 1] = Number(appData.weeklyChart[Number(block.day) - 1] || 0) + seconds;
        }
        if (String(appData.activeScheduleBlock?.blockId) === String(block.id)) appData.activeScheduleBlock = null;
        setTimeout(render, 80);
        return true;
    }
    // Tempo estudado na matéria no dia conclui os blocos dela, na ordem do dia.
    function reconcile() {
        const now = today(), schedule = S();
        let changed = false;
        for (const key of Object.keys(schedule.weeks || {})) {
            if (key > C.monday(now)) continue;
            const groups = new Map();
            for (const block of C.week(schedule, key, now).blocks) {
                const date = C.dateOf(key, block.day);
                if (date > now || !block.subjectId) continue;
                const g = `${date}|${block.subjectId}`;
                if (!groups.has(g)) groups.set(g, { date, subject: subjectOf(block.subjectId), blocks: [] });
                groups.get(g).blocks.push(block);
            }
            for (const group of groups.values()) {
                const mat = group.subject; if (!mat) continue;
                const seconds = (appData.historyItems || []).reduce((sum, item) => {
                    if (dataHistoricoISO(item) !== group.date) return sum;
                    const same = item.subjectId ? String(item.subjectId) === String(mat.id) : String(item.materia || '').trim().toLocaleLowerCase('pt-BR') === String(mat.subject || '').trim().toLocaleLowerCase('pt-BR');
                    return same ? sum + Math.max(0, Number(item.tempoSegundos) || 0) : sum;
                }, 0);
                const sorted = group.blocks.sort((a, b) => C.toMinutes(a.start) - C.toMinutes(b.start)), need = b => Math.max(5, Number(b.duration) || 50) * 60;
                let left = Math.max(0, seconds - sorted.filter(b => b.status === 'completed' && !b.result?.autoCompleted).reduce((s, b) => s + need(b), 0));
                for (const block of sorted) {
                    if (block.status === 'completed' && !block.result?.autoCompleted) continue;
                    if (left >= need(block)) {
                        left -= need(block);
                        if (block.status === 'completed') continue;
                        block.status = 'completed'; block.registered = true;
                        block.result = { ...(block.result || {}), activity: 'estudo', actualMinutes: block.duration, completedAt: Date.now(), autoCompleted: true };
                        changed = true;
                    } else if (block.result?.autoCompleted) { block.status = 'pending'; block.registered = false; delete block.result; changed = true; }
                }
            }
        }
        if (changed) { saveAppData(); render(); }
        return changed;
    }

    window.KingCronograma = { render, gridHtml, blocks, goCurrentWeek };
    window.KingSchedule = {
        render, reconcile, completeFromSession, startBlock, goCurrentWeek,
        openSettings: () => { goCurrentWeek(); showSection('cronograma'); },
        organizeCurrentWeek: () => { goCurrentWeek(); showSection('cronograma'); },
        getVisibleWeek: () => state.week,
    };
    if (document.getElementById('cronograma')?.classList.contains('active')) render();
})();
