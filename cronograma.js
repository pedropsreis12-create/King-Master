/* Tela Cronograma (estilos em cronograma.css): grade da semana (semana-modelo + exceções), arrastar, puxar a borda e editar.
   Mouse, toque e caneta pelo mesmo código (Pointer Events). As regras ficam em cronograma-core.js. */
(() => {
    'use strict';
    const C = window.KingCronogramaCore, F = window.KingFlexCore, B = window.KingBase, UI = window.KingUI, { esc } = UI;
    const root = document.getElementById('cronogramaRoot');
    if (!root || !C || !F) return;
    const Check = () => window.KingChecklistCore;
    const SNAP = 15, DAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
    const today = () => dataLocalISO();
    const S = () => { if (!appData.studySchedule?.template) C.migrate(appData, today()); return F.ensure(appData.studySchedule); };
    const flexMode = () => S().mode === 'flexivel';
    const atvOf = b => b?.atividade ? F.atividade(S(), b.atividade) : null;
    // Cor e ícone de atividade (academia, escola…): cor própria e suave.
    const atvColor = (a, extra = '') => `data-subject-color="atividade" style="${extra}--c:${a?.cor || '#9a8a78'}"`;
    const atvIcon = (a, size) => B.picture(a?.icone || 'spiral-calendar', size);
    const state = { week: C.monday(today()), day: C.dayOf(today()), drag: null, swipe: null };
    const subjectOf = id => (appData.cycleItems || []).find(s => String(s.id) === String(id));
    const nextTopic = subject => (subject?.topicos || []).find(t => !(Check()?.done?.(t) ?? t.concluido));
    // Cor da matéria; extra entra no mesmo style (dois atributos style no mesmo elemento: o segundo é ignorado).
    const color = (subject, extra = '') => (subject ? window.KingMaterias.color(subject) : 'data-subject-color="outra" style="--c:var(--accent-color)"').replace('style="', `style="${extra}`);
    const hm = min => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m}min`; };
    const past = () => state.week < C.monday(today());
    const blocks = () => C.week(S(), state.week, today()).blocks;
    const nameOf = b => b.atividade ? b.label || atvOf(b)?.nome || 'Atividade' : subjectOf(b.subjectId)?.subject || b.label || 'Sem matéria';
    const oneDay = () => matchMedia('(max-width: 899px), (orientation: portrait) and (max-width: 1100px)').matches;

    /* ---------- grade ---------- */
    function range(list) {
        const starts = list.map(b => C.toMinutes(b.start)), ends = list.map(C.end);
        const from = Math.min(7 * 60, ...starts.map(m => Math.floor(m / 60) * 60));
        const to = Math.max(17 * 60, ...ends.map(m => Math.ceil(m / 60) * 60));
        return { from, to };
    }
    function blockHtml(b, from, { changed, still, old } = {}) {
        const a = atvOf(b), subject = a ? null : subjectOf(b.subjectId), topic = subject && b.type !== 'redacao' ? nextTopic(subject) : null, stop = C.end(b);
        if (a || b.atividade) {
            const when = `${b.start}–${C.toClock(stop)}`, cls = ['cr-block', 'atv', b.status === 'completed' ? 'ok' : '', b.duration < 60 ? 'short' : '', changed?.has(String(b.id)) ? (old ? 'was' : 'hot') : ''].filter(Boolean).join(' ');
            return `<div class="${cls}" data-id="${esc(b.id)}" ${atvColor(a, `--top:${C.toMinutes(b.start) - from};--dur:${b.duration};`)} ${still ? '' : 'tabindex="0" role="button"'} aria-label="${esc(`${nameOf(b)}, ${when}, atividade`)}">
            <span class="cr-bi atv-ico">${atvIcon(a, 26)}</span><span class="cr-bt"><b>${esc(nameOf(b))}</b><small>${when}</small></span>
            ${still ? '' : '<span class="cr-grip" data-grip aria-hidden="true"></span>'}${b.status === 'completed' ? `<span class="cr-done">${B.ph('check')}</span>` : ''}</div>`;
        }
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
        const atv = list.filter(b => b.atividade && b.status !== 'skipped').reduce((n, b) => n + Number(b.duration || 0), 0);
        return `<aside class="cr-side"><header><h2>Horas da semana</h2><p class="qg-muted">${hm(total)}${meta ? ` de ${hm(meta)}` : ''}</p>${atv ? `<p class="qg-muted cr-atvsum">+ ${hm(atv)} de atividades (não contam como estudo)</p>` : ''}</header>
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
    // Botão no topo: troca de modo a qualquer momento; cada modo guarda o seu (nada se perde).
    const modeHtml = () => `<div class="cr-mode" role="radiogroup" aria-label="Modo do cronograma">${Object.entries(F.MODES).map(([m, label]) => `<button type="button" role="radio" data-cr="mode" data-mode="${m}" aria-checked="${S().mode === m}">${B.ph(m === 'flexivel' ? 'timer' : 'clock')} ${label}</button>`).join('')}</div>`;
    function headHtml() {
        const [range_, rel] = weekLabel();
        return `<div class="qg-row mt-head cr-head"><h1 class="qg-sp">Cronograma</h1>${modeHtml()}
            <div class="cr-week"><button type="button" class="qg-round" data-cr="prev" aria-label="Semana anterior">${B.ph('caret-left')}</button><button type="button" class="cr-wlabel" data-cr="today"><b>${range_}</b><small>${rel}</small></button><button type="button" class="qg-round" data-cr="next" aria-label="Próxima semana">${B.ph('caret-right')}</button></div>
            ${past() ? '' : `${flexMode() ? `<button type="button" class="qg-btn light" data-cr="spread">${B.ph('sparkle')} Distribuir pela semana</button><button type="button" class="qg-btn light" data-cr="fill">${B.ph('books')} Preencher a semana com o checklist</button>` : ''}<button type="button" class="qg-btn" data-cr="new">${B.ph('plus')} Bloco</button>`}<button type="button" class="qg-round" data-cr="more" aria-label="Mais opções">${B.ph('sliders-horizontal')}</button></div>`;
    }
    const chipsHtml = () => `<div class="cr-chips" role="tablist" aria-label="Dia">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button type="button" role="tab" data-cr="day" data-day="${d}" aria-selected="${d === state.day}"${C.dateOf(state.week, d) === today() ? ' class="now"' : ''}>${DAY_SHORT[d - 1]}<b>${Number(C.dateOf(state.week, d).slice(8))}</b></button>`).join('')}</div>`;
    function render() {
        if (!root.isConnected) return;
        const single = oneDay();
        root.classList.toggle('one-day', single);
        root.classList.toggle('flex', flexMode());
        if (flexMode()) { renderFlex(single); return; }
        const list = blocks();
        root.innerHTML = `${headHtml()}${single ? chipsHtml() : ''}
            <div class="cr-layout"><div class="cr-board${past() ? ' past' : ''}">${gridHtml(list)}</div>${sideHtml(list)}</div>`;
        B.hydrate?.(root);
    }

    /* ---------- modo Flexível: blocos com duração, sem horário ---------- */
    const flexWeek = () => F.week(S(), state.week, today());
    // Matérias e assuntos do checklist, para sugerir e anexar conteúdo aos blocos.
    const ctx = () => ({ subjects: appData.cycleItems || [], itemsOf: t => Check()?.items?.(t) || [] });
    const MAT_ICON = { aula: 'video', pdf: 'file-text', link: 'link-simple', livro: 'book-open' };
    const findFlex = (id, w = flexWeek()) => { for (const d of [1, 2, 3, 4, 5, 6, 7]) { const item = w.days[d].find(x => String(x.id) === String(id)); if (item) return { d, item }; } return null; };
    const topicName = (subject, topicId) => subject?.topicos?.find(t => String(t.id) === String(topicId))?.nome || 'Conteúdo';
    const plural = n => `${n} ${n === 1 ? 'assunto' : 'assuntos'}`;
    function anexoHtml(item) {
        if (!item.conteudos?.length && !item.material) return '';
        const subject = subjectOf(item.subjectId), m = item.material;
        return `<span class="fx-anexo">${(item.conteudos || []).map(c => `<span class="fx-chip">${esc(topicName(subject, c.topicId))} · ${plural(c.assuntos.length)}</span>`).join('')}${m ? `<span class="fx-chip mat" title="${esc(`${F.MATERIAIS[m.tipo]}${m.titulo ? `: ${m.titulo}` : ''}${m.pagina ? `, p. ${m.pagina}` : ''}`)}" aria-label="${esc(F.MATERIAIS[m.tipo])}">${B.ph(MAT_ICON[m.tipo])}</span>` : ''}${item.nota ? `<span class="fx-chip mat" title="${esc(item.nota)}" aria-label="Tem nota">${B.ph('note-pencil')}</span>` : ''}</span>`;
    }
    const studiedWeek = (key = state.week) => F.studiedFromHistory(appData.historyItems || [], appData.cycleItems || [], key, item => dataHistoricoISO(item));
    const flexProgress = () => F.progress(flexWeek(), studiedWeek(), { today: today(), metas: F.metasDaSemana(S(), state.week) });
    function cardHtml(item, day, p) {
        const info = p.itens[item.id] || { feito: 0, falta: item.duration, estado: 'pendente' };
        if (F.isAtividade(item)) {
            const a = F.atividade(S(), item.atividade), done = info.estado === 'feito';
            return `<li class="fx-card atv${done ? ' ok' : ''}" data-id="${esc(item.id)}" data-day="${day}" ${atvColor(a)} tabindex="0" role="button" aria-label="${esc(`${item.label || a?.nome || 'Atividade'}, ${hm(item.duration)}, atividade`)}">
                <span class="fx-ico atv-ico">${atvIcon(a, 34)}</span><span class="fx-txt"><b>${esc(item.label || a?.nome || 'Atividade')}</b><small>${hm(item.duration)} · atividade</small></span>
                <button type="button" class="fx-check" data-fx="toggle" aria-pressed="${done}" aria-label="${done ? 'Desmarcar' : 'Concluir'}">${B.ph('check')}</button></li>`;
        }
        const subject = subjectOf(item.subjectId), pct = Math.min(100, info.feito / item.duration * 100);
        const text = info.estado === 'feito' ? 'Feito' : info.estado === 'faltou' ? `${hm(info.falta)} não feito, volta como sugestão` : info.feito ? `Faltam ${hm(info.falta)}` : '';
        return `<li class="fx-card${info.estado === 'feito' ? ' ok' : ''}${info.estado === 'faltou' ? ' late' : ''}" data-id="${esc(item.id)}" data-day="${day}" ${color(subject)} tabindex="0" role="button" aria-label="${esc(`${subject?.subject || 'Matéria'}, ${hm(item.duration)}${text ? `, ${text}` : ''}${item.conteudos?.length ? `, ${item.conteudos.map(c => topicName(subject, c.topicId)).join(', ')}` : ''}`)}">
            <span class="fx-ico">${subject ? B.icon(subject.subject, 34) : B.picture('books', 34)}</span>
            <span class="fx-txt"><b>${esc(subject?.subject || 'Matéria apagada')}</b><small>${hm(item.duration)}${text ? ` · ${text}` : ''}${item.vemDe ? ` · veio de ${esc(DAY_SHORT[C.dayOf(item.vemDe) - 1].toLowerCase())}` : ''}</small>${anexoHtml(item)}<span class="qg-bar"><i style="width:${pct}%"></i></span></span>
            ${info.estado === 'faltou' && !past() ? `<button type="button" class="qs-link fx-carry" data-fx="carry" data-min="${info.falta}">Passar para outro dia</button>` : ''}</li>`;
    }
    function dayHtml(w, d, p) {
        const date = C.dateOf(state.week, d), list = w.days[d], study = list.filter(x => !F.isAtividade(x)).reduce((n, x) => n + x.duration, 0);
        // Estudou além do planejado nesse dia: uma linha só, com o total e as matérias.
        const more = Object.entries(p.extras[d] || {}), extra = more.length ? `<li class="fx-extra" title="${esc(more.map(([id, min]) => `${subjectOf(id)?.subject || 'outra matéria'}: ${hm(min)}`).join(', '))}">${B.ph('plus')}<span>${hm(more.reduce((n, [, min]) => n + min, 0))} a mais (${esc(more.map(([id]) => subjectOf(id)?.subject || 'outra').join(', '))})</span></li>` : '';
        return `<section class="fx-day${date === today() ? ' now' : ''}${d === 7 ? ' sun' : ''}" data-day="${d}"><header><span>${DAY_SHORT[d - 1]} <b>${Number(date.slice(8))}</b></span><small>${study ? `${hm(study)} de estudo` : (w.limpos || []).map(Number).includes(d) ? 'Dia limpo' : d === 7 ? 'Livre' : 'Sem estudo'}</small>${study && date >= today() ? `<button type="button" class="qs-link fx-clear" data-cr="clear" data-day="${d}" aria-label="Limpar ${esc(DAY_SHORT[d - 1])}" title="Limpar dia">${B.ph('trash')}</button>` : ''}</header>
            <ol class="fx-list" data-day="${d}">${list.map(item => cardHtml(item, d, p)).join('')}${extra}</ol>
            ${past() ? '' : `<button type="button" class="fx-add" data-cr="new" data-day="${d}">${B.ph('plus')} Adicionar</button>`}</section>`;
    }
    function flexSideHtml(p) {
        const metas = F.metasDaSemana(S(), state.week), repo = S().flex.reposicao?.[state.week] || {}, subjects = (appData.cycleItems || []).filter(s => metas[s.id] || p.semana[s.id]);
        const goal = Object.values(metas).reduce((a, b) => a + b, 0), done = Object.values(p.semana).reduce((a, b) => a + b, 0);
        return `<aside class="cr-side"><header><h2>Metas da semana</h2><p class="qg-muted">${hm(done)} de ${hm(goal)}</p></header>
            <div class="cr-metas cards">${subjects.map(s => {
                const g = metas[s.id] || 0, f = Math.round(p.semana[s.id] || 0), pct = g ? Math.min(100, f / g * 100) : 100;
                const selos = `${repo[s.id] ? `<em>+${hm(repo[s.id])} reposição</em>` : ''}${g && f > g ? '<em>acima da meta</em>' : ''}`;
                return `<button type="button" class="cr-meta${g && f >= g ? ' full' : ''}" data-cr="metas" ${color(s)}><span class="cr-mtop">${B.icon(s.subject, 26)}<b class="qg-sp">${esc(s.subject)}</b></span><span class="cr-mbot"><small>${hm(f)} de ${g ? hm(g) : '—'}</small><span class="qg-bar"><i style="width:${pct}%"></i></span></span>${selos ? `<span class="cr-selos">${selos}</span>` : ''}</button>`;
            }).join('') || '<p class="qg-muted">Nenhuma meta ainda.</p>'}</div>
            <button type="button" class="qg-btn light" data-cr="metas">${B.ph('target')} Editar metas</button></aside>`;
    }
    function renderFlex(single) {
        const w = flexWeek(), p = flexProgress(), show = single ? [state.day] : [1, 2, 3, 4, 5, 6, 7];
        root.innerHTML = `${headHtml()}${single ? chipsHtml() : ''}
            <div class="cr-layout"><div class="cr-board fx-board${past() ? ' past' : ''}" style="--cols:${show.length}">${show.map(d => dayHtml(w, d, p)).join('')}</div>${flexSideHtml(p)}</div>`;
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
        const v = flexMode() ? { overlaps: [], sunday: [] } : C.validate(blocks(), []);
        const extra = v.overlaps.length ? ' Atenção: blocos sobrepostos.' : v.sunday.length ? ' Atenção: domingo ocupado.' : '';
        mostrarDesfazer(`${typeof message === 'function' ? message(r) : message}${extra}`, () => { appData.studySchedule = JSON.parse(before); saveAppData(); render(); refreshOthers(); });
    }
    const refreshOthers = () => { window.KingHoje?.render?.(); };
    /* Limpar dia: tira todos os blocos de estudo do dia; o tempo volta para o saldo da semana. Com confirmação e Desfazer. */
    function clearDay(day) {
        const date = C.dateOf(state.week, day);
        const node = UI.modal('crClear', `Limpar ${DAY_SHORT[day - 1].toLowerCase()}?`, '<p>Todos os blocos de estudo desse dia saem. O tempo deles volta para a meta da semana e vai para os outros dias. Nada do que você já estudou é apagado.</p>', '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-clear-ok>Limpar dia</button>');
        node.querySelector('[data-clear-ok]').addEventListener('click', () => {
            const before = JSON.stringify({ sched: appData.studySchedule, plans: appData.dayPlans || [] });
            const r = F.limparDia(S(), { weekKey: state.week, day, today: today(), studied: studiedWeek(), ctx: ctx() });
            node.close();
            if (!r.ok) return showToast(r.message, true);
            appData.dayPlans = (appData.dayPlans || []).filter(plan => plan.id !== date);
            saveAppData(); render(); refreshOthers();
            mostrarDesfazer(`Dia limpo: ${hm(r.minutos)} voltaram para a semana.`, () => { const old = JSON.parse(before); appData.studySchedule = old.sched; appData.dayPlans = old.plans; saveAppData(); render(); refreshOthers(); });
        });
    }

    /* ---------- editar ---------- */
    function openEdit(id, preset = {}) {
        if (past()) return showToast('Semana passada: só para consulta.');
        const b = id ? blocks().find(x => String(x.id) === String(id)) : null;
        const base = b || { day: state.day, start: freeStart(state.day), duration: 60, subjectId: appData.cycleItems?.[0]?.id ?? '', type: 'teoria', ...preset };
        const subjects = [['', 'Sem matéria (revisões, simulado)'], ...(appData.cycleItems || []).map(s => [s.id, s.subject])];
        const canStart = b && b.subjectId && !b.atividade && b.status !== 'completed' && state.week === C.monday(today());
        const chosen = base.atividade ? `a:${base.atividade}` : String(base.subjectId ?? '');
        // Matérias e, num grupo à parte, as atividades do dia a dia (não contam como estudo).
        const choices = `${UI.options(subjects, chosen)}<optgroup label="Atividades (não contam como estudo)">${F.lista(S()).map(a => `<option value="a:${esc(a.id)}"${chosen === `a:${a.id}` ? ' selected' : ''}>${esc(a.nome)}</option>`).join('')}<option value="__nova">+ Nova atividade…</option></optgroup>`;
        const node = UI.modal('crEdit', b ? (b.atividade ? 'Editar atividade' : 'Editar bloco') : 'Novo bloco', `<form class="cr-form">
            <label>Matéria ou atividade<select class="qg-input" name="subjectId">${choices}</select></label>
            <label class="cr-label"${base.subjectId || base.atividade ? ' hidden' : ''}>Nome<input class="qg-input" name="label" maxlength="40" value="${esc(base.label || 'Revisões + questões')}"></label>
            <label class="cr-type"${base.atividade ? ' hidden' : ''}>Tipo<select class="qg-input" name="type">${UI.options(Object.entries(C.TYPES), base.type)}</select></label>
            <label>Dia<select class="qg-input" name="day">${UI.options(C.DAYS.map((d, i) => [i + 1, d]), String(base.day))}</select></label>
            <div class="cr-two"><label>Início<input class="qg-input" type="time" name="start" step="300" value="${esc(base.start)}" required></label>
            <label>Duração<span class="cr-dur"><input class="qg-input" type="number" name="h" min="0" max="12" inputmode="numeric" value="${Math.floor(base.duration / 60)}"> h <input class="qg-input" type="number" name="m" min="0" max="55" step="5" inputmode="numeric" value="${base.duration % 60}"> min</span></label></div>
        </form>`, `${b ? `<button type="button" class="qg-btn light" data-ed="delete">${B.ph('trash')} Apagar</button>` : ''}${b?.atividade && state.week === C.monday(today()) ? `<button type="button" class="qg-btn light" data-ed="done">${B.ph('check')} ${b.status === 'completed' ? 'Desmarcar' : 'Concluir'}</button>` : ''}${canStart ? `<button type="button" class="qg-btn light" data-ed="start">${B.ph('play')} Iniciar</button>` : ''}<button type="button" class="qg-btn" data-ed="save">Salvar</button>`);
        const form = node.querySelector('form');
        let last = chosen;
        form.elements.subjectId.addEventListener('change', () => {
            const v = form.elements.subjectId.value;
            if (v === '__nova') { form.elements.subjectId.value = last; openNovaAtividade(a => { const o = document.createElement('option'); o.value = `a:${a.id}`; o.textContent = a.nome; form.elements.subjectId.querySelector('optgroup').insertBefore(o, form.elements.subjectId.querySelector('[value="__nova"]')); form.elements.subjectId.value = o.value; last = o.value; form.elements.subjectId.dispatchEvent(new Event('change')); }); return; }
            last = v;
            node.querySelector('.cr-label').hidden = Boolean(v);
            node.querySelector('.cr-type').hidden = v.startsWith('a:');
        });
        node.addEventListener('click', async event => {
            const action = event.target.closest('[data-ed]')?.dataset.ed;
            if (!action) return;
            if (action === 'start') { node.close(); startBlock(b.id); return; }
            if (action === 'done') { node.close(); const was = b.status === 'completed'; commit(() => C.setStatus(S(), { weekKey: state.week, id: b.id, status: was ? 'pending' : 'completed', today: today() }), was ? 'Atividade desmarcada.' : 'Atividade concluída.'); if (!was) pop(b.id); return; }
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
            const sub = f.subjectId.value, atividade = sub.startsWith('a:') ? sub.slice(2) : '', subject = sub === '' || atividade ? '' : subjectOf(sub)?.id ?? sub;
            const changes = atividade ? { subjectId: '', atividade, type: 'teoria', day: Number(f.day.value), start: f.start.value, duration, label: '' }
                : { subjectId: subject, atividade: '', type: f.type.value, day: Number(f.day.value), start: f.start.value, duration, label: subject === '' ? f.label.value.trim().slice(0, 40) || 'Revisões + questões' : undefined };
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
    /* ---------- atividades: criar a sua (nome, cor e ícone da galeria Fluent) ---------- */
    function openNovaAtividade(done) {
        let icone = 'star', cor = F.CORES[F.lista(S()).length % F.CORES.length];
        const gallery = termo => F.buscarIcones(termo).map(g => `<button type="button" class="atv-pick${g.icone === icone ? ' on' : ''}" data-icone="${g.icone}" aria-pressed="${g.icone === icone}" title="${esc(g.palavras.split(' ')[0])}">${B.picture(g.icone, 36)}</button>`).join('') || '<p class="qg-muted">Nenhum ícone com esse nome.</p>';
        const node = UI.modal('crAtv', 'Nova atividade', `<form class="cr-form atv-form">
            <label>Nome<input class="qg-input" name="nome" maxlength="30" placeholder="Ex.: Inglês no curso, Futsal" required></label>
            <fieldset class="atv-cores"><legend>Cor</legend>${F.CORES.map(c => `<button type="button" data-cor="${c}" style="--c:${c}" aria-pressed="${c === cor}" aria-label="Cor ${c}"></button>`).join('')}</fieldset>
            <label>Ícone<input class="qg-input" type="search" name="busca" placeholder="Buscar: música, academia, cachorro…" autocomplete="off"></label>
            <div class="atv-gallery" role="group" aria-label="Ícones">${gallery('')}</div></form>`, '<button type="button" class="qg-btn" data-ok>Criar</button>');
        const form = node.querySelector('form'), grid = node.querySelector('.atv-gallery');
        form.elements.busca.addEventListener('input', () => { grid.innerHTML = gallery(form.elements.busca.value); });
        form.addEventListener('submit', event => event.preventDefault());
        node.addEventListener('click', event => {
            const pick = event.target.closest('[data-icone]'), swatch = event.target.closest('[data-cor]');
            if (pick) { icone = pick.dataset.icone; grid.querySelectorAll('[data-icone]').forEach(x => { x.classList.toggle('on', x === pick); x.setAttribute('aria-pressed', x === pick); }); }
            if (swatch) { cor = swatch.dataset.cor; node.querySelectorAll('[data-cor]').forEach(x => x.setAttribute('aria-pressed', x === swatch)); }
            if (event.target.closest('[data-ok]')) {
                const r = F.criarAtividade(S(), { nome: form.elements.nome.value, icone, cor });
                if (!r.ok) return showToast(r.message, true);
                saveAppData(); node.close(); showToast(`Atividade "${r.atividade.nome}" criada.`); done?.(r.atividade);
            }
        });
    }
    // Micro-animação do ícone ao tocar ou concluir (só transform/opacity; o CSS respeita "reduzir movimento").
    function pop(id) {
        requestAnimationFrame(() => root.querySelectorAll(`[data-id="${CSS.escape(String(id))}"] .atv-ico, [data-id="${CSS.escape(String(id))}"] .fx-check`).forEach(el => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }));
    }

    /* ---------- modo Flexível: editar bloco, metas, distribuir, passar o que faltou ---------- */
    function openFlexEdit(id, day = state.day) {
        if (past()) return showToast('Semana passada: só para consulta.');
        const w = flexWeek(), found = id ? [1, 2, 3, 4, 5, 6, 7].map(d => ({ d, item: w.days[d].find(x => String(x.id) === String(id)) })).find(x => x.item) : null;
        const item = found?.item, isAtv = item ? F.isAtividade(item) : false;
        let kind = isAtv ? 'atividade' : 'materia', atv = item?.atividade || F.ATIVIDADES[0].id;
        const base = item || { duration: 60, subjectId: appData.cycleItems?.[0]?.id ?? '' }, info = item ? flexProgress().itens[item.id] : null;
        const canStart = item && !isAtv && info?.estado !== 'feito' && state.week === C.monday(today()) && C.dateOf(state.week, found.d) === today();
        const picks = () => `${F.lista(S()).map(a => `<button type="button" class="atv-pick${a.id === atv ? ' on' : ''}" data-atv="${esc(a.id)}" aria-pressed="${a.id === atv}" ${atvColor(a)}>${atvIcon(a, 32)}<small>${esc(a.nome)}</small></button>`).join('')}<button type="button" class="atv-pick novo" data-atv-new>${B.ph('plus')}<small>Nova</small></button>`;
        const node = UI.modal('crFlexEdit', item ? (isAtv ? 'Editar atividade' : 'Editar bloco') : 'Novo bloco', `<form class="cr-form">
            ${item ? '' : `<div class="cr-mode small" role="radiogroup" aria-label="Tipo"><button type="button" role="radio" data-kind="materia" aria-checked="${kind === 'materia'}">Matéria</button><button type="button" role="radio" data-kind="atividade" aria-checked="${kind === 'atividade'}">Atividade</button></div>`}
            <label class="fx-mat"${kind === 'atividade' ? ' hidden' : ''}>Matéria<select class="qg-input" name="subjectId">${UI.options((appData.cycleItems || []).map(s => [s.id, s.subject]), String(base.subjectId ?? ''))}</select></label>
            <div class="fx-atv atv-grid" role="group" aria-label="Atividade"${kind === 'materia' ? ' hidden' : ''}>${picks()}</div>
            <div class="cr-two"><label>Dia<select class="qg-input" name="day">${UI.options(C.DAYS.map((d, i) => [i + 1, d]), String(found?.d || day))}</select></label>
            <label>Duração<span class="cr-dur"><input class="qg-input" type="number" name="h" min="0" max="16" inputmode="numeric" value="${Math.floor(base.duration / 60)}"> h <input class="qg-input" type="number" name="m" min="0" max="55" step="5" inputmode="numeric" value="${base.duration % 60}"> min</span></label></div>
        </form>`, `${item ? `<button type="button" class="qg-btn light" data-ed="delete">${B.ph('trash')} Apagar</button>` : ''}${canStart ? `<button type="button" class="qg-btn light" data-ed="start">${B.ph('play')} Iniciar</button>` : ''}<button type="button" class="qg-btn" data-ed="save">Salvar</button>`);
        const form = node.querySelector('form'), grid = node.querySelector('.fx-atv');
        node.addEventListener('click', event => {
            const k = event.target.closest('[data-kind]'), a = event.target.closest('[data-atv]');
            if (k) { kind = k.dataset.kind; node.querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-checked', x === k)); node.querySelector('.fx-mat').hidden = kind !== 'materia'; grid.hidden = kind !== 'atividade'; return; }
            if (a) { atv = a.dataset.atv; grid.innerHTML = picks(); grid.querySelector(`[data-atv="${CSS.escape(atv)}"] img`)?.classList.add('pop'); return; }
            if (event.target.closest('[data-atv-new]')) { openNovaAtividade(nova => { atv = nova.id; grid.innerHTML = picks(); }); return; }
            const action = event.target.closest('[data-ed]')?.dataset.ed;
            if (!action) return;
            if (action === 'start') { node.close(); startBlock(item.id); return; }
            if (action === 'delete') { node.close(); commit(() => F.remove(S(), { weekKey: state.week, id: item.id, today: today() }), 'Bloco apagado.'); return; }
            const f = form.elements, duration = (Number(f.h.value) || 0) * 60 + (Number(f.m.value) || 0), d = Number(f.day.value);
            if (duration < 5) return showToast('A duração precisa ter pelo menos 5 minutos.', true);
            if (kind === 'materia' && !f.subjectId.value) return showToast('Escolha a matéria.', true);
            const subjectId = subjectOf(f.subjectId.value)?.id ?? f.subjectId.value;
            node.close();
            if (item) commit(() => F.edit(S(), { weekKey: state.week, id: item.id, changes: { duration, day: d, ...(isAtv ? { atividade: atv } : { subjectId }) }, today: today() }), 'Bloco atualizado.');
            else { state.day = d; commit(() => F.add(S(), { weekKey: state.week, day: d, item: kind === 'atividade' ? { kind, atividade: atv, duration } : { kind, subjectId, duration }, today: today() }), `${kind === 'atividade' ? 'Atividade' : 'Bloco'} adicionado em ${C.DAYS[d - 1].toLowerCase()}.`); }
        });
    }
    /* ---------- anexar conteúdo ao bloco ---------- */
    function openBlock(id) {
        const hit = findFlex(id);
        if (hit && !F.isAtividade(hit.item)) openAnexar(id); else openFlexEdit(id);
    }
    const openUrl = url => { if (/^https?:\/\//i.test(url || '')) window.open(url, '_blank', 'noopener'); };
    function openAnexar(id) {
        if (past()) return showToast('Semana passada: só para consulta.');
        const hit = findFlex(id); if (!hit) return;
        const { item } = hit, subject = subjectOf(item.subjectId), M = window.KingMaterias, chosen = new Map((item.conteudos || []).map(c => [c.topicId, new Set(c.assuntos)]));
        const sug = F.proximo(S(), { weekKey: state.week, id, today: today(), ctx: ctx() }), mat = { tipo: 'aula', titulo: '', url: '', pagina: '', ...(item.material || {}) };
        const info = flexProgress().itens[item.id], canStart = info?.estado !== 'feito' && state.week === C.monday(today()) && C.dateOf(state.week, hit.d) === today();
        const topics = (subject?.topicos || []).map(t => ({ t, items: Check()?.items?.(t) || [] })).filter(x => x.items.length);
        const count = (t, items) => { const n = items.filter(i => chosen.get(String(t.id))?.has(String(i.id))).length; return n ? `${n} de ${items.length}` : plural(items.length); };
        const tree = topics.map(({ t, items }) => `<details class="ax-top" data-t="${esc(t.id)}"${chosen.has(String(t.id)) || sug?.topicId === String(t.id) ? ' open' : ''}><summary>${M?.topicIcon ? M.topicIcon(subject, t, 28) : ''}<b>${esc(t.nome)}</b><small>${count(t, items)}</small></summary>
            <div class="ax-list">${items.map(i => `<label class="ax-item${i.feito ? ' feito' : ''}"><input type="checkbox" data-t="${esc(t.id)}" data-i="${esc(i.id)}"${chosen.get(String(t.id))?.has(String(i.id)) ? ' checked' : ''}><span>${esc(i.nome)}</span>${i.feito ? `<span class="ax-ok" title="Já estudado: pode escolher para revisar">${B.ph('check')}</span>` : ''}</label>`).join('')}</div></details>`).join('');
        const tipos = Object.entries(F.MATERIAIS).map(([k, label]) => `<button type="button" role="radio" data-mt="${k}" aria-checked="${mat.tipo === k}">${B.ph(MAT_ICON[k])} ${label}</button>`).join('');
        const node = UI.modal('crAnexar', 'Anexar conteúdo', `<div class="ax" ${color(subject)}>
            <p class="ax-head">${subject ? B.icon(subject.subject, 30) : ''}<span><b>${esc(subject?.subject || 'Matéria')}</b><small>${hm(item.duration)} · ${C.DAYS[hit.d - 1].toLowerCase()}</small></span></p>
            ${sug ? `<button type="button" class="ax-sug" data-sug>${B.ph('sparkle')}<span><small>Próximo do checklist</small><b>${esc(sug.topicNome)} · ${esc(sug.itemNome)}</b></span><span class="ax-use">Usar</span></button>` : ''}
            ${tree ? `<div class="ax-tree">${tree}</div>` : `<p class="qg-muted">Esta matéria ainda não tem conteúdos no checklist.</p>`}
            <details class="ax-mat"${item.material || item.nota ? ' open' : ''}><summary><b>Material e nota</b><small>opcional</small></summary>
                <div class="cr-mode small ax-tipos" role="radiogroup" aria-label="Tipo de material">${tipos}</div>
                <form class="cr-form ax-form"><label>Título<input class="qg-input" name="titulo" maxlength="80" value="${esc(mat.titulo)}" placeholder="Ex.: Aula 3 do professor"></label>
                <div class="cr-two"><label>Link<input class="qg-input" name="url" type="url" inputmode="url" maxlength="500" value="${esc(mat.url)}" placeholder="https://"></label><label class="ax-pag">Página<input class="qg-input" name="pagina" type="number" min="1" max="99999" inputmode="numeric" value="${esc(mat.pagina)}"></label></div>
                <label>Nota<textarea class="qg-input" name="nota" maxlength="${F.NOTA_MAX}" rows="2" placeholder="Ex.: fazer os exercícios 1 a 10">${esc(item.nota || '')}</textarea><small class="ax-left"></small></label></form>
            </details></div>`, `<button type="button" class="qg-btn light" data-ax="edit">${B.ph('pencil-simple')} Editar bloco</button>${item.conteudos?.length && window.KingCadernos ? `<button type="button" class="qg-btn light" data-ax="caderno">${B.ph('note-pencil')} Abrir caderno</button>` : ''}${mat.url ? `<button type="button" class="qg-btn light" data-ax="material">${B.ph('link-simple')} Abrir material</button>` : ''}${canStart ? `<button type="button" class="qg-btn light" data-ax="start">${B.ph('play')} Iniciar</button>` : ''}<button type="button" class="qg-btn" data-ax="save">Salvar</button>`, true);
        const form = node.querySelector('.ax-form'), left = node.querySelector('.ax-left');
        const showPage = () => { node.querySelector('.ax-pag').hidden = !['pdf', 'livro'].includes(mat.tipo); };
        const showLeft = () => { left.textContent = `${F.NOTA_MAX - form.elements.nota.value.length} caracteres`; };
        showPage(); showLeft();
        form.elements.nota.addEventListener('input', showLeft);
        node.addEventListener('change', event => {
            const box = event.target.closest('input[data-i]'); if (!box) return;
            const t = box.dataset.t, set = chosen.get(t) || new Set();
            if (box.checked) set.add(box.dataset.i); else set.delete(box.dataset.i);
            if (set.size) chosen.set(t, set); else chosen.delete(t);
            const top = topics.find(x => String(x.t.id) === t); node.querySelector(`.ax-top[data-t="${CSS.escape(t)}"] summary small`).textContent = count(top.t, top.items);
        });
        node.addEventListener('click', event => {
            const tipo = event.target.closest('[data-mt]');
            if (tipo) { mat.tipo = tipo.dataset.mt; node.querySelectorAll('[data-mt]').forEach(x => x.setAttribute('aria-checked', x === tipo)); showPage(); return; }
            if (event.target.closest('[data-sug]')) {
                const box = node.querySelector(`input[data-t="${CSS.escape(sug.topicId)}"][data-i="${CSS.escape(sug.itemId)}"]`);
                if (box && !box.checked) { box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
                box?.closest('details')?.setAttribute('open', ''); box?.closest('label')?.scrollIntoView({ block: 'nearest' }); box?.focus();
                event.target.closest('[data-sug]').classList.add('on');
                return;
            }
            const action = event.target.closest('[data-ax]')?.dataset.ax;
            if (!action) return;
            if (action === 'edit') { node.close(); openFlexEdit(id); return; }
            if (action === 'material') { openUrl(mat.url); return; }
            if (action === 'caderno') { const f = F.foco(item, ctx()); node.close(); window.KingCadernos?.abrirSobre(item.subjectId, f.topicId, f.itemId); return; }
            if (action === 'start') { node.close(); startBlock(item.id); return; }
            const f = form.elements, url = f.url.value.trim();
            if (url && !/^https?:\/\/\S+$/i.test(url)) return showToast('O link precisa começar com https://', true);
            // Na ordem do checklist.
            const conteudos = topics.filter(({ t }) => chosen.has(String(t.id))).map(({ t, items }) => ({ topicId: String(t.id), assuntos: items.map(i => String(i.id)).filter(i => chosen.get(String(t.id)).has(i)) }));
            const n = conteudos.reduce((s, c) => s + c.assuntos.length, 0);
            node.close();
            commit(() => F.anexar(S(), { weekKey: state.week, id, today: today(), conteudos, material: { tipo: mat.tipo, titulo: f.titulo.value, url, pagina: f.pagina.value }, nota: f.nota.value }), n ? `${plural(n)} no bloco de ${subject?.subject || 'estudo'}.` : 'Bloco salvo sem conteúdo anexado.');
        });
    }
    /* "Preencher a semana com o checklist": prévia antes de aplicar. */
    function openFill() {
        if (past()) return showToast('Semana passada: só para consulta.');
        const previa = F.preencher(S(), { weekKey: state.week, today: today(), ctx: ctx() });
        if (!previa.ok) return showToast(previa.message, true);
        if (!previa.vazios) return showToast('Todos os blocos de matéria desta semana já têm conteúdo.');
        if (!previa.itens.length) return showToast('O checklist não tem mais assuntos pendentes para esses blocos.');
        const node = UI.modal('crFill', 'Preencher a semana com o checklist', `<p class="qg-muted">Os blocos vazios recebem os próximos assuntos do checklist, na ordem, sem repetir. Blocos que já têm conteúdo não mudam.</p>
            <ul class="ax-prev">${previa.itens.map(x => { const s = subjectOf(x.subjectId); return `<li ${color(s)}>${s ? B.icon(s.subject, 28) : ''}<span><small>${DAY_SHORT[x.day - 1]} · ${esc(s?.subject || 'Matéria')}</small><b>${esc(x.topicNome)}</b><em>${esc(x.assuntos.join(', '))}</em></span></li>`; }).join('')}</ul>
            ${previa.vazios > previa.itens.length ? `<p class="qg-muted">${previa.vazios - previa.itens.length} bloco(s) ficam vazios: a matéria não tem mais assuntos pendentes.</p>` : ''}`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-ok>Aplicar</button>', true);
        node.querySelector('[data-ok]').addEventListener('click', () => { node.close(); commit(() => F.preencher(S(), { weekKey: state.week, today: today(), ctx: ctx(), aplicar: true }), r => `Conteúdo anexado em ${r.itens.length} ${r.itens.length === 1 ? 'bloco' : 'blocos'}.`); });
    }
    function openMetas() {
        const metas = S().flex.metas, subjects = appData.cycleItems || [];
        const node = UI.modal('crMetas', 'Metas da semana', `<p class="qg-muted">Horas de estudo por matéria em cada semana. O cronômetro desconta daqui.</p><form class="fx-metas">${subjects.map(s => { const g = metas[s.id] || 0; return `<div class="fx-mrow" ${color(s)}>${B.icon(s.subject, 28)}<b class="qg-sp">${esc(s.subject)}</b><span class="cr-dur"><input class="qg-input" type="number" name="h-${esc(s.id)}" min="0" max="30" inputmode="numeric" value="${Math.floor(g / 60)}" aria-label="Horas de ${esc(s.subject)}"> h <input class="qg-input" type="number" name="m-${esc(s.id)}" min="0" max="55" step="5" inputmode="numeric" value="${g % 60}" aria-label="Minutos de ${esc(s.subject)}"> min</span></div>`; }).join('')}</form>`, '<button type="button" class="qg-btn" data-ok>Salvar</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => {
            const f = node.querySelector('form').elements;
            const before = JSON.stringify(appData.studySchedule);
            for (const s of subjects) {
                const r = F.setMeta(S(), s.id, (Number(f[`h-${s.id}`].value) || 0) * 60 + (Number(f[`m-${s.id}`].value) || 0));
                if (!r.ok) { appData.studySchedule = JSON.parse(before); return showToast(`${s.subject}: ${r.message}`, true); }
            }
            node.close(); saveAppData(); render(); refreshOthers(); showToast('Metas salvas. Use "Distribuir pela semana" para refazer os blocos.');
        });
    }
    function spread() {
        commit(() => F.rebuild(S(), { weekKey: state.week, today: today(), studied: studiedWeek(), ctx: ctx() }), r => {
            const left = Object.entries(r.sobra || {}).filter(([, m]) => m > 0);
            return left.length ? `Semana distribuída. Não coube: ${left.map(([id, m]) => `${subjectOf(id)?.subject || 'matéria'} ${hm(m)}`).join(', ')} (limite de 5 h por dia e 3 h no sábado).` : 'Semana distribuída (até 5 h por dia, 3 h no sábado).';
        });
    }
    function carryOver(id, falta) {
        commit(() => F.carry(S(), { weekKey: state.week, id, falta, today: today(), ctx: ctx() }), r => r.weekKey === state.week ? `${hm(falta)}${r.item?.conteudos?.length ? ` e ${plural(r.item.conteudos.reduce((n, c) => n + c.assuntos.length, 0))}` : ''} passaram para ${C.DAYS[r.day - 1].toLowerCase()}.` : `${hm(falta)} passaram para a próxima segunda.`);
    }
    function toggleAtv(id) {
        const item = [1, 2, 3, 4, 5, 6, 7].flatMap(d => flexWeek().days[d]).find(x => String(x.id) === String(id));
        if (!item) return;
        commit(() => F.edit(S(), { weekKey: state.week, id, changes: { done: !item.done }, today: today() }), item.done ? 'Atividade desmarcada.' : 'Atividade concluída.');
        if (item.done) pop(id);
    }

    function openMore() {
        const node = UI.modal('crMore', 'Semana', `<div class="qs-lines">
            ${past() || flexMode() ? '' : `<button type="button" class="qs-line" data-mo="model">${B.ph('arrow-counter-clockwise')}<span>Voltar esta semana para a semana-modelo</span></button>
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

    /* ---------- Flexível: arrastar para mudar a ordem ou passar para outro dia ---------- */
    // Solta sobre outra lista (outro dia) ou sobre o chip do dia (celular). A posição é contada pelo meio dos cartões.
    function dropTarget(x, y) {
        const hit = document.elementFromPoint(x, y);
        const list = hit?.closest?.('.fx-day')?.querySelector('.fx-list'), chip = hit?.closest?.('.cr-chips [data-day]');
        if (list) {
            const cards = [...list.querySelectorAll('.fx-card:not(.lift)')];
            return { day: Number(list.dataset.day), index: cards.filter(c => { const r = c.getBoundingClientRect(); return r.top + r.height / 2 < y; }).length, list };
        }
        if (chip) return { day: Number(chip.dataset.day), index: null, chip };
        return null;
    }
    root.addEventListener('pointerdown', event => {
        const el = event.target.closest('.fx-card[data-id]');
        if (!el || event.button > 0 || event.target.closest('button') || past()) return;
        state.fdrag = { el, id: el.dataset.id, day: Number(el.dataset.day), x0: event.clientX, y0: event.clientY, lastY: event.clientY, touch: event.pointerType === 'touch', armed: event.pointerType !== 'touch', moved: false, pan: false };
        try { el.setPointerCapture?.(event.pointerId); } catch { /* ponteiro já solto */ }
        if (state.fdrag.touch) state.fdrag.timer = setTimeout(() => { const d = state.fdrag; if (d && !d.pan) { d.armed = true; el.classList.add('lift'); navigator.vibrate?.(12); } }, 280);
    });
    root.addEventListener('pointermove', event => {
        const d = state.fdrag; if (!d) return;
        const dx = event.clientX - d.x0, dy = event.clientY - d.y0;
        if (!d.armed) {
            if (Math.hypot(dx, dy) > 8) { clearTimeout(d.timer); d.pan = true; }
            if (d.pan && Math.abs(dy) > Math.abs(dx)) window.scrollBy(0, d.lastY - event.clientY);
            d.lastY = event.clientY;
            return;
        }
        if (!d.moved && Math.hypot(dx, dy) < 6) return;
        d.moved = true; d.el.classList.add('lift'); event.preventDefault();
        d.el.style.transform = `translate(${dx}px, ${dy}px)`;
        root.querySelectorAll('.drop').forEach(n => n.classList.remove('drop'));
        d.target = dropTarget(event.clientX, event.clientY);
        (d.target?.list || d.target?.chip)?.classList.add('drop');
    });
    function finishFlex(event, cancelled) {
        const d = state.fdrag; state.fdrag = null;
        clearTimeout(d.timer);
        root.querySelectorAll('.drop').forEach(n => n.classList.remove('drop'));
        if (cancelled) return render();
        if (d.pan) { const dx = event.clientX - d.x0, dy = event.clientY - d.y0; if (oneDay() && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftDay(dx < 0 ? 1 : -1); return; }
        if (!d.moved) { d.el.classList.remove('lift'); pop(d.id); openBlock(d.id); return; }
        const t = d.target;
        if (!t) return render();
        const list = flexWeek().days[d.day], from = list.findIndex(x => String(x.id) === String(d.id));
        if (t.day === d.day && (t.index === from || t.index === null)) return render();
        commit(() => F.move(S(), { weekKey: state.week, id: d.id, day: t.day, index: t.index ?? undefined, today: today() }), t.day === d.day ? 'Ordem do dia mudou.' : `Bloco passou para ${C.DAYS[t.day - 1].toLowerCase()}.`);
    }

    /* ---------- arrastar e puxar a borda (mouse, toque e caneta) ---------- */
    root.addEventListener('pointerdown', event => {
        const el = event.target.closest('.cr-block[data-id]');
        if (event.button > 0 || event.target.closest('.fx-card')) return;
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
        if (state.fdrag) return finishFlex(event, cancelled);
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
    root.addEventListener('touchmove', event => { if (state.drag?.armed || state.fdrag?.armed) event.preventDefault(); }, { passive: false });
    root.addEventListener('keydown', event => {
        if (event.target.closest?.('button')) return;
        const el = event.target.closest?.('.cr-block[data-id], .fx-card[data-id]');
        if (el && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); if (el.classList.contains('fx-card')) openBlock(el.dataset.id); else openEdit(el.dataset.id); }
    });
    function shiftDay(step) {
        const next = state.day + step;
        if (next < 1) { state.week = C.addDays(state.week, -7); state.day = 7; }
        else if (next > 7) { state.week = C.addDays(state.week, 7); state.day = 1; }
        else state.day = next;
        render();
    }
    root.addEventListener('click', event => {
        const fx = event.target.closest('[data-fx]');
        if (fx) { const id = fx.closest('[data-id]')?.dataset.id; if (fx.dataset.fx === 'toggle') toggleAtv(id); if (fx.dataset.fx === 'carry') carryOver(id, Number(fx.dataset.min)); return; }
        const button = event.target.closest('[data-cr]'); if (!button) return;
        const action = button.dataset.cr;
        if (action === 'prev' || action === 'next') { state.week = C.addDays(state.week, action === 'prev' ? -7 : 7); render(); }
        if (action === 'today') goCurrentWeek();
        if (action === 'clear') clearDay(Number(button.dataset.day));
        if (action === 'day') { state.day = Number(button.dataset.day); render(); }
        if (action === 'new') { if (flexMode()) openFlexEdit(null, Number(button.dataset.day) || state.day); else openEdit(null); }
        if (action === 'more') openMore();
        if (action === 'meta') openMeta(button.dataset.id);
        if (action === 'metas') openMetas();
        if (action === 'spread') spread();
        if (action === 'fill') openFill();
        if (action === 'mode' && button.dataset.mode !== S().mode) {
            const m = button.dataset.mode;
            commit(() => F.setMode(S(), m), m === 'flexivel' ? 'Modo Flexível: blocos com duração, sem horário. A semana com horário continua guardada.' : 'Modo Com horário. Os blocos flexíveis continuam guardados.');
        }
    });
    let lastSingle = null;
    addEventListener('resize', () => { const single = oneDay(); if (single !== lastSingle && document.getElementById('cronograma')?.classList.contains('active')) { lastSingle = single; render(); } });

    /* ---------- ligação com o cronômetro e a tela Hoje ---------- */
    function goCurrentWeek() { state.week = C.monday(today()); state.day = C.dayOf(today()); render(); }
    // Flexível: o cronômetro recebe o que falta do bloco; o tempo estudado desconta sozinho (pelo histórico).
    function startFlex(id, weekKey) {
        const w = F.week(S(), weekKey, today()), item = [1, 2, 3, 4, 5, 6, 7].flatMap(d => w.days[d]).find(x => String(x.id) === String(id)), mat = subjectOf(item?.subjectId);
        if (!item || !mat) return;
        if (appData.pendingStudySession) return showToast('Há uma sessão sem resumo. Registre ou descarte esse lembrete no painel Hoje.', true);
        if (typeof isRunning !== 'undefined' && isRunning) return showToast('Pause ou conclua o cronômetro atual antes de iniciar outro bloco.', true);
        const left = Math.max(5, F.progress(w, studiedWeek(weekKey), { today: today() }).itens[item.id]?.falta || item.duration);
        const set = (elId, value) => { const el = document.getElementById(elId); if (el) el.value = value; };
        const sel = document.getElementById('activeSubjectSelect'); if (sel) sel.value = String(mat.id);
        set('inputHours', Math.floor(left / 60)); set('inputMinutes', left % 60); set('inputSeconds', 0);
        if (typeof setMode === 'function') setMode('estudo');
        if (typeof atualizarSeletorDeMaterias === 'function') atualizarSeletorDeMaterias();
        if (typeof sincronizarTempo === 'function') sincronizarTempo();
        // Conteúdo anexado: o cronômetro já abre no primeiro assunto que falta, com a lista do bloco.
        const E = window.KingEstudo, f = F.foco(item, ctx());
        if (E?.segment) {
            E.segment().bloco = item.conteudos?.length ? { id: item.id, subjectId: String(mat.id), conteudos: item.conteudos.map(c => ({ topicId: c.topicId, assuntos: [...c.assuntos] })), material: item.material ? { ...item.material } : null, nota: item.nota || '' } : null;
            if (f) E.setSegment(mat.id, f.topicId, f.itemId);
        }
        saveAppData();
        if (!document.getElementById('dashboard')?.classList.contains('active')) showSection('dashboard');
        showToast(`${mat.subject}: ${hm(left)} preparados no cronômetro${item.conteudos?.length ? `, com ${plural(item.conteudos.reduce((n, c) => n + c.assuntos.length, 0))}` : ''}.`);
        return f;
    }
    function startBlock(id, weekKey = C.monday(today())) {
        if (flexMode()) return startFlex(id, weekKey);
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
        const seconds = Number(pending.blocoSegundos || pending.seconds) || block.duration * 60, completed = seconds >= block.duration * 60;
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
