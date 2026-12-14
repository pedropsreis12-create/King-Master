/* Desempenho: Quanto estudei? Estou acertando? Onde estou fraco? O resto fica em Detalhes. */
(() => {
    const Core = window.KingDesempenhoCore, Check = window.KingChecklistCore, Q = window.KingQuestoesCore, Err = window.KingErrosCore, UI = window.KingUI, B = window.KingBase, box = document.getElementById('desempenhoRoot');
    if (!Core || !UI || !box) return;
    const { esc, hm } = UI, TARGET = Q.TARGET;
    const state = { period: sessionStorage.getItem('kingPeriodo') || 'semana', allTopics: false, signature: '' };
    if (!Core.PERIODS[state.period]) state.period = 'semana';
    const subjectBy = name => appData.cycleItems.find(subject => subject.subject === name);
    const shade = name => corSegura(B.SUBJECTS[B.key(name)]?.[1] || subjectBy(name)?.color);
    const color = name => subjectBy(name) ? window.KingMaterias.color(subjectBy(name)) : `data-subject-color="${B.key(name) || 'outra'}" style="--c:${shade(name)}"`;
    const typeOf = item => ['teoria', 'questoes', 'revisao'].includes(item.tipoEstudo) ? item.tipoEstudo : Number(item.questoes) > 0 ? 'questoes' : 'teoria';
    const entries = () => appData.historyItems.map(item => ({ date: dataHistoricoISO(item), subject: item.materia || '', topic: item.assunto || '', topicId: item.topicId, seconds: Math.max(0, Number(item.tempoSegundos) || 0), type: typeOf(item), questions: Math.max(0, Number(item.questoes) || 0), hits: Math.max(0, Number(item.acertos) || 0) })).filter(e => e.date);
    const PREV = { semana: 'que a semana passada', mes: 'que o mês passado' }, NOW = { semana: 'nesta semana', mes: 'neste mês', tudo: 'no total' };
    const arrow = (diff, text) => diff === null ? '' : `<span class="dp-diff ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}">${diff > 0 ? B.ph('arrow-up') : diff < 0 ? B.ph('arrow-down') : ''}${text}</span>`;

    function studiedHtml(all, r) {
        const s = Core.studied(all, r), cols = Core.columns(all, r, state.period), max = Math.max(3600, ...cols.map(c => c.seconds)), top = Math.max(1, ...s.subjects.map(x => x.seconds)), types = s.types.filter(t => t.seconds), many = cols.length > 14;
        const answer = !s.seconds ? `Nenhum estudo registrado ${NOW[state.period]}.` : `Você estudou ${hm(s.seconds)} ${NOW[state.period]}${s.diff === null || !s.before ? '' : Math.abs(s.diff) < 300 ? ', o mesmo ritmo do período anterior' : `, ${hm(Math.abs(s.diff))} a ${s.diff > 0 ? 'mais' : 'menos'} ${PREV[state.period]} até aqui`}.`;
        const label = c => state.period === 'tudo' ? new Date(`${c.key}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : state.period === 'mes' ? Number(c.key.slice(8)) : new Date(`${c.key}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
        return `<section class="dp-q"><div class="qg-row"><p class="qg-kick qg-sp">Quanto estudei?</p>${all.length ? `<button type="button" class="qs-link" data-dp="history">${B.ph('pencil-simple')} Editar ou apagar sessões</button>` : ''}</div><h2>${answer}</h2>${s.seconds ? `<div class="dp-cols${many ? ' many' : ''}" role="img" aria-label="Tempo de estudo por ${state.period === 'tudo' ? 'mês' : 'dia'}">${cols.map((c, i) => `<div class="${c.future ? 'future' : ''}"><b>${c.seconds && !many ? hm(c.seconds) : ''}</b><span>${c.parts.map(p => `<i tabindex="0" data-tip="${esc(p.subject || 'Sem matéria')}|${hm(p.seconds)}, ${Math.round(p.seconds / c.seconds * 100)}% de ${label(c)} (${hm(c.seconds)})" style="height:${p.seconds / max * 100}%;background:${shade(p.subject)}"></i>`).join('')}</span><small>${!many || i % 5 === 0 || i === cols.length - 1 ? label(c) : ''}</small></div>`).join('')}</div>
            <div class="dp-two"><div class="dp-rows">${s.subjects.map(x => `<div class="dp-row" data-tip="${esc(x.name || 'Sem matéria')}|${hm(x.seconds)}, ${Math.round(x.seconds / s.seconds * 100)}% do seu tempo ${NOW[state.period]}" ${color(x.name)}>${B.icon(x.name, 30)}<span class="dp-name">${esc(x.name || 'Sem matéria')}</span><span class="dp-track"><i style="width:${x.seconds / top * 100}%"></i></span><b>${hm(x.seconds)}</b>${arrow(x.diff, x.diff ? hm(Math.abs(x.diff)) : '=')}</div>`).join('')}</div>
            <div class="dp-types">${types.map(t => `<div data-tip="${t.name}|${hm(t.seconds)}, ${Math.round(t.seconds / s.seconds * 100)}% do seu tempo" data-tip-plain><span>${t.name}</span><b>${hm(t.seconds)}</b><div class="qg-bar"><i style="width:${t.seconds / s.seconds * 100}%"></i></div></div>`).join('')}</div></div>` : ''}</section>`;
    }
    function line(points) {
        if (points.length < 2) return '';
        const W = 600, H = 150, x = i => 24 + i * (W - 48) / (points.length - 1), y = v => 16 + (100 - v) / 100 * (H - 40), text = points.map((p, i) => `${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`).join(' ');
        return `<h3>Evolução do acerto por semana</h3><svg class="dp-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Acerto por semana: ${points.map(p => `${p.pct}%`).join(', ')}">${[0, 50, 100].map(v => `<line x1="24" x2="${W - 24}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}<polyline points="${text}"/>${points.map((p, i) => `<g><circle cx="${x(i)}" cy="${y(p.pct)}" r="6" tabindex="0" data-tip="Semana de ${UI.br(p.from).slice(0, 5)}|${p.pct}% de acerto em ${p.questions} questões"></circle>${i === 0 || i === points.length - 1 || points.length <= 6 ? `<text x="${x(i)}" y="${y(p.pct) - 11}">${p.pct}%</text>` : ''}<text class="dim" x="${x(i)}" y="${H - 4}">${points.length <= 8 || i % 2 === 0 ? UI.br(p.from).slice(0, 5) : ''}</text></g>`).join('')}</svg>`;
    }
    function rightHtml(all, r) {
        const s = Core.right(all, r), answered = window.KingQuestoesBanco?.banco().respondidas || {}, since = Date.parse(`${r.from}T00:00:00`);
        const discs = window.KingQuestoesAssuntos?.DISCIPLINAS || {}, nameOf = (id, row) => { const entry = row.m && appData.cycleItems.find(x => String(x.id) === String(row.m)); return entry?.subject || subjectOfDisc(row.d) || discs[row.d]?.nome || ''; };
        const times = Q.averages(Object.fromEntries(Object.entries(answered).filter(([, row]) => (row.em || 0) >= since)), nameOf), maxTime = Math.max(TARGET * 1.3, ...times.map(t => t.average));
        const answer = !s.questions ? `Nenhuma questão respondida ${NOW[state.period]}.` : `Você acertou ${s.pct}% de ${s.questions} questões${s.diff === null ? '' : s.diff === 0 ? ', igual ao período anterior' : `, ${Math.abs(s.diff)} ${Math.abs(s.diff) === 1 ? 'ponto' : 'pontos'} a ${s.diff > 0 ? 'mais' : 'menos'} ${PREV[state.period]}`}.`;
        const topics = state.allTopics ? s.topics : s.topics.slice(0, 5);
        return `<section class="dp-q"><p class="qg-kick">Estou acertando?</p><h2>${answer}</h2>${s.questions ? `<div class="dp-rows">${s.subjects.map(x => `<div class="dp-row" data-tip="${esc(x.name)}|${x.hits} certas de ${x.questions}: ${x.pct}%. São ${Math.round(x.questions / s.questions * 100)}% das suas questões." ${color(x.name)}>${B.icon(x.name, 30)}<span class="dp-name">${esc(x.name)}</span><span class="dp-track"><i style="width:${x.pct}%"></i></span><b>${x.pct}%</b><small>${x.hits} de ${x.questions}</small></div>`).join('')}</div>` : ''}${line(Core.evolution(all, dataLocalISO()))}
            ${times.length ? `<h3>Tempo por questão</h3><div class="dp-rows dp-times" style="--goal:${TARGET / maxTime * 100}%">${times.map(t => `<div class="dp-row" data-tip="${esc(t.name)}|Média de ${Q.clock(t.average)} por questão. Meta: ${Q.clock(TARGET)}." ${color(t.name)}>${B.icon(t.name, 30)}<span class="dp-name">${esc(t.name)}</span><span class="dp-track"><i class="${Q.level(t.average)}" style="width:${t.average / maxTime * 100}%"></i></span><b>${Q.clock(t.average)}</b></div>`).join('')}</div><p class="qg-muted qg-sm">Linha: meta de 3 minutos.</p>` : ''}
            ${topics.length ? `<h3>Por conteúdo</h3><div class="dp-rows">${topics.map(x => `<div class="dp-row" data-tip="${esc(x.name)}|${esc(x.subject)}: ${x.hits} certas de ${x.questions} (${x.pct}%)" ${color(x.subject)}>${B.icon(x.subject, 26)}<span class="dp-name">${esc(x.name)}</span><span class="dp-track"><i style="width:${x.pct}%"></i></span><b>${x.pct}%</b><small>${x.hits} de ${x.questions}</small></div>`).join('')}</div>${s.topics.length > 5 ? `<button type="button" class="qs-link" data-dp="topics">${state.allTopics ? 'Mostrar menos' : `Ver os ${s.topics.length}`}</button>` : ''}` : ''}</section>`;
    }
    /* ---------- metas do Flexível: análise da semana e do mês ---------- */
    const F = () => window.KingFlexCore, CC = () => window.KingCronogramaCore;
    const flexReady = () => F() && CC() && appData.studySchedule?.flex && Object.keys(appData.studySchedule.flex.metas || {}).length;
    const studiedOf = key => F().studiedFromHistory(appData.historyItems || [], appData.cycleItems || [], key, item => dataHistoricoISO(item));
    const nameOfId = id => appData.cycleItems.find(x => String(x.id) === String(id))?.subject || 'Matéria apagada';
    const mins = m => hm(Math.round(m) * 60);
    function metaRows(a) {
        return `<div class="dp-rows dp-metas">${a.linhas.filter(l => l.meta).map(l => { const name = nameOfId(l.id), pct = l.meta ? Math.min(100, l.feito / l.meta * 100) : 100; return `<div class="dp-row${l.bateu ? ' ok' : ''}" data-tip="${esc(name)}|${mins(l.feito)} de ${l.meta ? mins(l.meta) : 'sem meta'}${l.reposicao ? `, com ${mins(l.reposicao)} de reposição` : ''}" ${color(name)}>${B.icon(name, 26)}<span class="dp-name">${esc(name)}</span><div class="dp-track"><i style="width:${pct}%"></i></div><b>${mins(l.feito)} / ${l.meta ? mins(l.meta) : '–'}</b><small class="dp-meta-tag">${l.bateu ? (l.acima ? `acima da meta (+${mins(l.acima)})` : 'meta batida') : l.meta ? `faltam ${mins(l.falta)}` : 'sem meta'}${l.repoeProxima ? ` · repõe ${mins(l.repoeProxima)}` : ''}${l.perdoado ? ` · ${mins(l.perdoado)} perdoado` : ''}</small></div>`; }).join('')}</div>`;
    }
    /* Folha de distrações e modo foco: blocos com mais pensamentos anotados e o tempo fora do site, à parte. */
    function distracoesHtml(r) {
        if (state.period === 'tudo' || !Check?.resumoFora) return '';
        const opts = { from: r.from, to: r.to, dateOf: item => dataHistoricoISO(item) }, t = Check.resumoFora(appData.historyItems, opts);
        if (!t.blocos) return '';
        const top = Check.blocosDistraidos(appData.historyItems, { ...opts, limit: 3 }), dia = iso => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
        const min = s => `${Math.max(1, Math.round(s / 60))} min`;
        return `<section class="dp-q"><p class="qg-kick">Blocos com mais distrações</p><h2>${t.distracoes} ${t.distracoes === 1 ? 'pensamento anotado' : 'pensamentos anotados'} em ${t.blocos} ${t.blocos === 1 ? 'bloco' : 'blocos'}${t.fora ? `, ${min(t.fora)} fora do site` : ''}.</h2>${t.descontado ? `<p class="qg-muted">${min(t.descontado)} foram descontados do tempo de estudo.</p>` : ''}<ol class="dp-dist">${top.map(h => `<li><b>${esc(h.materia || 'Estudo')}</b><small>${esc(dia(dataHistoricoISO(h)))} · ${Number(h.distracoes) || 0} ${Number(h.distracoes) === 1 ? 'anotação' : 'anotações'}${Number(h.foraSegundos) ? ` · ${min(h.foraSegundos)} fora` : ''}</small></li>`).join('')}</ol></section>`;
    }
    function metasHtml(today) {
        if (!flexReady() || state.period === 'tudo') return '';
        if (state.period === 'semana') {
            const key = CC().monday(today), a = F().analiseSemana(appData.studySchedule, key, studiedOf(key)), pend = Object.entries(appData.studySchedule.flex.reposicao?.[key] || {});
            if (!a.linhas.length) return '';
            return `<section class="dp-q"><p class="qg-kick">Bati as metas da semana?</p><h2>${a.linhas.filter(l => l.bateu).length} de ${a.linhas.filter(l => l.meta).length} matérias com a meta batida (${mins(a.feitoMetas)} de ${mins(a.meta)}).</h2>${metaRows(a)}
                <div class="dp-facts">${a.mais ? `<span>Mais estudada: <b>${esc(nameOfId(a.mais.id))}</b></span>` : ''}${a.menos && a.menos.id !== a.mais?.id ? `<span>Menos estudada: <b>${esc(nameOfId(a.menos.id))}</b></span>` : ''}${a.linhas.some(l => !l.meta) ? `<span>Sem meta: ${a.linhas.filter(l => !l.meta).map(l => `<b>${esc(nameOfId(l.id))}</b> ${mins(l.feito)}`).join(", ")}</span>` : ""}${pend.length ? `<span>Reposição desta semana: ${pend.map(([id, m]) => `<b>${esc(nameOfId(id))}</b> ${mins(m)}`).join(', ')}</span>` : ''}</div></section>`;
        }
        const assuntos = appData.cycleItems.reduce((n, s) => n + (s.topicos || []).reduce((k, t) => k + window.KingChecklistCore.items(t).filter(i => i.feito && i.feitoEm && dataLocalISO(new Date(i.feitoEm)).slice(0, 7) === today.slice(0, 7)).length, 0), 0);
        const m = F().analiseMes(appData.studySchedule, { mes: today.slice(0, 7), studiedOf, assuntos, nomes: Object.fromEntries(appData.cycleItems.map(s => [s.id, s.subject])), today });
        if (!m.semanas.length) return '';
        const short = key => new Date(`${key}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
        return `<section class="dp-q"><p class="qg-kick">Como foi o mês?</p><h2>${mins(m.minutos)} de estudo e ${m.assuntos} ${m.assuntos === 1 ? 'assunto concluído' : 'assuntos concluídos'}.</h2>
            <ul class="dp-resumo">${m.resumo.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
            <h3>Semanas lado a lado</h3><div class="dp-semanas">${m.semanas.map(w => `<div><b>${short(w.weekKey)}</b><span class="qg-bar"><i style="width:${w.meta ? Math.min(100, w.feitoMetas / w.meta * 100) : 0}%"></i></span><small>${mins(w.feitoMetas)} de ${mins(w.meta)} da meta</small><small>${w.linhas.filter(l => l.bateu).length}/${w.linhas.filter(l => l.meta).length} metas</small></div>`).join('')}</div>
            <h3>Semanas com a meta batida</h3><div class="dp-rows">${m.materias.map(r => { const name = nameOfId(r.id); return `<div class="dp-row" data-tip="${esc(name)}|Meta batida em ${r.batidas} de ${r.semanas} semanas" ${color(name)}>${B.icon(name, 26)}<span class="dp-name">${esc(name)}</span><div class="dp-track"><i style="width:${r.pct}%"></i></div><b>${r.pct}%</b></div>`; }).join('')}</div></section>`;
    }
    const subjectOfDisc = disc => disc && appData.cycleItems.find(subject => window.KingQuestoesBanco.discDaMateria(subject).includes(disc))?.subject;
    function weakRows() {
        const rows = [];
        for (const subject of appData.cycleItems) for (const topic of subject.topicos || []) { const stat = Check.stats(appData.historyItems, subject, topic), memory = window.KingRevisoes?.strength(topic) ?? null; if (stat.questions >= 5 || memory !== null) rows.push({ subject, topic, questions: stat.questions, pct: stat.pct, memory, flag: Boolean(topic.fraco) }); }
        return Core.weak(rows);
    }
    /* Conteúdos com o selo "Pronto", por matéria e no total. */
    function readyHtml() {
        const { rows, ready, total } = window.KingRevisoesCore?.readyCount(appData.cycleItems) || { rows: [], ready: 0, total: 0 };
        if (!total) return '';
        return `<section class="dp-q dp-ready"><p class="qg-kick">O que já está pronto?</p><h2>${ready ? `${ready} de ${total} conteúdos ${ready === 1 ? 'está pronto' : 'estão prontos'} (${Math.round(ready / total * 100)}%).` : `Nenhum conteúdo pronto ainda, de ${total}.`}</h2><p class="qg-muted">Fica pronto quem acerta 75% ou mais em questões novas, em 2 revisões seguidas.</p><div class="dp-rows">${[...rows].sort((a, b) => b.ready / b.total - a.ready / a.total || b.ready - a.ready).map(x => `<div class="dp-row" data-tip="${esc(x.name)}|${x.ready} de ${x.total} conteúdos prontos" ${color(x.name)}>${B.icon(x.name, 30)}<span class="dp-name">${esc(x.name)}</span><span class="dp-track"><i style="width:${x.ready / x.total * 100}%"></i></span><b>${x.ready}</b><small>de ${x.total}</small></div>`).join('')}</div></section>`;
    }
    function weakHtml(r) {
        const rows = weakRows(), errors = (appData.cadernoErrosItems || []).filter(item => item.causaOk !== false && dataLocalISO(new Date(item.criadoEm || 0)) >= r.from), total = errors.length, causes = Err.CAUSES.map(([id, name]) => ({ id, name, count: errors.filter(item => item.tipo === id).length })).filter(c => c.count).sort((a, b) => b.count - a.count);
        const answer = rows.length ? `O mais fraco agora é ${rows[0].topic.nome}.` : 'Ainda não há dados suficientes.';
        return `<section class="dp-q"><p class="qg-kick">Onde estou fraco?</p><h2>${esc(answer)}</h2>${rows.length ? `<div class="dp-weak">${rows.map(row => `<button type="button" data-dp="topic" data-subject="${esc(row.subject.id)}" data-topic="${esc(row.topic.id)}" ${window.KingMaterias.color(row.subject)}>${window.KingMaterias.topicIcon(row.subject, row.topic, 44)}<span><b>${esc(row.topic.nome)}</b><small>${esc(row.subject.subject)}</small></span><span class="dp-num"><b>${row.questions >= 5 ? `${row.pct}%` : '–'}</b><small>acerto</small></span><span class="dp-num"><b>${row.memory === null ? '–' : `${row.memory}%`}</b><small>memória</small></span></button>`).join('')}</div><button type="button" class="qg-btn" data-dp="train">${B.ph('lightning')} Treinar os ${rows.length === 1 ? 'mais fracos' : `${rows.length} mais fracos`}</button>` : ''}
            ${total ? `<h3>Por que você erra</h3><div class="dp-rows">${causes.map(c => `<div class="dp-row" data-tip="${c.name}|${c.count} de ${total} erros: ${Math.round(c.count / total * 100)}%" data-tip-plain>${B.ph(Err.CAUSE_ICON[c.id])}<span class="dp-name">${c.name}</span><span class="dp-track"><i style="width:${c.count / causes[0].count * 100}%"></i></span><b>${Math.round(c.count / total * 100)}%</b><small>${c.count} ${c.count === 1 ? 'erro' : 'erros'}</small></div>`).join('')}</div>` : ''}</section>`;
    }
    function render() {
        if (!document.getElementById('historico').classList.contains('active')) return;
        const all = entries(), today = dataLocalISO(), first = all.reduce((min, e) => e.date < min ? e.date : min, today), r = Core.range(state.period, today, first);
        const html = `<div class="qg-row dp-top"><h1 class="qg-sp">Desempenho</h1><div class="qs-seg" role="group" aria-label="Período">${Object.entries(Core.PERIODS).map(([id, label]) => `<button type="button" data-dp="period" data-id="${id}" aria-pressed="${id === state.period}">${label}</button>`).join('')}</div></div>${studiedHtml(all, r)}${metasHtml(today)}${distracoesHtml(r)}${rightHtml(all, r)}${readyHtml()}${weakHtml(r)}`;
        if (html === state.signature) return;
        state.signature = html; box.innerHTML = html; B.hydrate(box);
    }
    async function train() {
        const rows = weakRows(), QB = window.KingQuestoesBanco, Pick = window.KingTrainerCore;
        showToast('Separando as questões…');
        try {
            const pools = await Promise.all(rows.map(row => window.KingTreino.poolFor([{ subject: row.subject, topic: row.topic, item: null }]))), list = pools.flatMap(pool => Pick.pick(pool, { count: 3, answered: QB.banco().respondidas }));
            window.KingTreino.start(Pick.shuffle([...new Map(list.map(e => [e.id, e])).values()]), { title: 'Os mais fracos' });
        } catch (error) { showToast(error.message || 'Não foi possível buscar as questões.', true); }
    }
    box.addEventListener('click', event => {
        const button = event.target.closest('[data-dp]'), action = button?.dataset.dp;
        if (action === 'period') { state.period = button.dataset.id; sessionStorage.setItem('kingPeriodo', state.period); render(); }
        if (action === 'history') document.getElementById('historicoSessoes').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        if (action === 'topics') { state.allTopics = !state.allTopics; render(); }
        if (action === 'topic') { showSection('planejamento'); window.KingMaterias.open(button.dataset.subject, button.dataset.topic); }
        if (action === 'train') train();
    });
    window.addEventListener('king-master-section', event => { if (event.detail === 'historico') render(); });
    window.addEventListener('king-master-data-changed', render);
    window.addEventListener('king-theme', render);
    window.KingDesempenho = { render, weakRows };
    render();
})();
