/* Cronômetro: assunto e tipo do estudo, "Trocar assunto" e registro manual com vários assuntos. */
(() => {
    const Core = window.KingChecklistCore, UI = window.KingUI, host = document.getElementById('studySegment');
    if (!Core || !UI || !host) return;
    const { esc, hm } = UI;
    const segment = () => { if (!appData.studySegment || typeof appData.studySegment !== 'object') appData.studySegment = { topicId: '', tipo: 'teoria' }; if (!Core.TYPES[appData.studySegment.tipo]) appData.studySegment.tipo = 'teoria'; return appData.studySegment; };
    const currentSubject = () => appData.cycleItems.find(item => String(item.id) === document.getElementById('activeSubjectSelect').value);
    const topicOptions = (subject, selected) => UI.options([['', 'Assunto (opcional)'], ...(subject?.topicos || []).map(topic => [topic.id, topic.nome])], selected);
    const subjectOptions = selected => UI.options(appData.cycleItems.map(item => [item.id, item.subject]), selected);
    function render() {
        if (host.querySelector('select') === document.activeElement) return;
        const subject = currentSubject(), seg = segment();
        const topicId = subject?.topicos?.some(topic => String(topic.id) === String(seg.topicId)) ? seg.topicId : '';
        const html = currentMode !== 'estudo' ? '' : `${subject ? `<select class="cycle-input" data-seg="topic" aria-label="Assunto">${topicOptions(subject, topicId)}</select>` : ''}<div class="king-chips" role="group" aria-label="Tipo de estudo">${Object.entries(Core.TYPES).map(([id, label]) => `<button type="button" data-seg-type="${id}" aria-pressed="${seg.tipo === id}">${label}</button>`).join('')}</div>${currentSeconds >= 5 ? '<button type="button" class="cycle-btn" data-seg="switch">Trocar assunto</button>' : ''}<button type="button" class="qb-link" data-seg="manual">Estudei sem cronômetro</button>`;
        if (host.dataset.html !== html) { host.dataset.html = html; host.innerHTML = html; }
    }
    function setSegment(subjectId, topicId, tipo) {
        const hidden = document.getElementById('activeSubjectSelect'), subject = appData.cycleItems.find(item => String(item.id) === String(subjectId));
        hidden.value = subject ? String(subject.id) : '';
        atualizarSeletorDeMaterias();
        Object.assign(segment(), { topicId: topicId || '', tipo: Core.TYPES[tipo] ? tipo : segment().tipo });
        saveAppData(); host.dataset.html = ''; render();
    }
    function switchTopic(preset = {}) {
        tickTimer();
        const seg = segment(), subject = currentSubject(), topic = subject?.topicos?.find(item => String(item.id) === String(seg.topicId));
        const node = UI.modal('switchTopicModal', 'Trocar assunto', `<form id="switchTopicForm"><fieldset class="king-card"><h3>Fechando: ${hm(currentSeconds)} · ${Core.TYPES[seg.tipo]}</h3><div class="eq-grid"><label>Matéria<select class="cycle-input" name="fromSubject">${UI.options([['', 'Sem matéria'], ...appData.cycleItems.map(item => [item.id, item.subject])], subject?.id)}</select></label><label>Assunto<input class="cycle-input" name="fromTopic" list="segFrom" maxlength="100" required value="${esc(topic?.nome || '')}"><datalist id="segFrom"></datalist></label></div>
            <div class="eq-grid"${seg.tipo === 'questoes' ? '' : ' hidden'}><label>Questões feitas<input class="cycle-input" name="q" type="number" min="0" value="0"></label><label>Acertos<input class="cycle-input" name="h" type="number" min="0" value="0"></label></div></fieldset>
            <fieldset class="king-card"><h3>Começando</h3><div class="eq-grid"><label>Matéria<select class="cycle-input" name="subject" required>${subjectOptions(preset.subjectId || subject?.id)}</select></label><label>Assunto<select class="cycle-input" name="topic"></select></label><label>Tipo<select class="cycle-input" name="tipo">${UI.options(Object.entries(Core.TYPES), preset.tipo || seg.tipo)}</select></label></div></fieldset></form>`, '<button type="button" class="cycle-btn" data-close>Cancelar</button><button class="cycle-btn primary" form="switchTopicForm">Trocar</button>');
        const form = node.querySelector('form'), el = form.elements;
        const byId = id => appData.cycleItems.find(item => String(item.id) === id);
        const sync = () => { el.topic.innerHTML = topicOptions(byId(el.subject.value), preset.topicId); };
        const syncFrom = () => { node.querySelector('#segFrom').innerHTML = (byId(el.fromSubject.value)?.topicos || []).map(item => `<option value="${esc(item.nome)}"></option>`).join(''); };
        el.subject.addEventListener('change', sync); el.fromSubject.addEventListener('change', syncFrom); sync(); syncFrom();
        form.addEventListener('submit', event => {
            event.preventDefault();
            const q = Math.max(0, Number(el.q.value) || 0), h = Math.max(0, Number(el.h.value) || 0);
            if (h > q) return showToast('Os acertos não podem passar do total de questões.', true);
            tickTimer();
            const seconds = Math.floor(currentSeconds), next = { subjectId: el.subject.value, topicId: el.topic.value, tipo: el.tipo.value };
            currentSeconds = 0;
            const ok = registrarSessao(seconds, { pendingSession: {}, subjectId: el.fromSubject.value, assunto: el.fromTopic.value.trim(), atividade: 'estudo', tipoEstudo: seg.tipo, study: { questoes: q, acertos: h, erros: q - h }, autoReview: Boolean(el.fromSubject.value) && appData.studyLogging.autoReview !== false, reviewDelayDays: appData.studyLogging.reviewDelayDays || 1 });
            if (!ok) { currentSeconds = seconds; return; }
            alarmTriggered = false;
            node.close(); setSegment(next.subjectId, next.topicId, next.tipo); updateProgress(); toggleBotaoStopHistorico();
            showToast('Trecho salvo. O novo assunto já está contando.');
        });
    }
    /* Abre o cronômetro no assunto certo, sem perder o que já está correndo. */
    function study(subjectId, topicId, tipo = 'teoria') {
        showSection('dashboard');
        if (currentMode === 'estudo' && currentSeconds >= 5) return switchTopic({ subjectId, topicId, tipo });
        if (currentMode !== 'estudo') setMode('estudo');
        setSegment(subjectId, topicId, tipo);
        if (!isRunning) toggleTimer();
        document.querySelector('.timer-hero')?.scrollIntoView({ block: 'center' });
    }
    function manual() {
        if (!appData.cycleItems.length) return showToast('Cadastre uma matéria primeiro.', true);
        const rows = [{ subjectId: appData.cycleItems[0].id, topic: '', minutes: 30 }];
        const node = UI.modal('manualStudyModal', 'Estudei sem cronômetro', `<form id="manualStudyForm"><div class="eq-grid"><label>Dia<input class="cycle-input" name="date" type="date" required max="${dataLocalISO()}" value="${dataLocalISO()}"></label><label>Tempo total (min)<input class="cycle-input" name="total" type="number" min="1" max="1080" required value="30"></label><label>Tipo<select class="cycle-input" name="tipo">${UI.options(Object.entries(Core.TYPES), 'teoria')}</select></label><label class="check"><input type="checkbox" name="equal" checked> Dividir o tempo igual</label></div><div data-rows></div><button type="button" class="cycle-btn" data-add>+ Outro assunto</button></form>`, '<button type="button" class="cycle-btn" data-close>Cancelar</button><button class="cycle-btn primary" form="manualStudyForm">Salvar</button>');
        const form = node.querySelector('form'), el = form.elements, list = node.querySelector('[data-rows]');
        const read = () => list.querySelectorAll('[data-f]').forEach(input => { rows[Number(input.closest('[data-row]').dataset.row)][input.dataset.f] = input.value; });
        const draw = () => {
            if (el.equal.checked) { const parts = Core.split(el.total.value, rows.length); rows.forEach((row, i) => { row.minutes = parts[i]; }); }
            list.innerHTML = rows.map((row, i) => `<div class="king-row ck-manual" data-row="${i}"><select class="cycle-input grow" data-f="subjectId" aria-label="Matéria">${subjectOptions(row.subjectId)}</select><input class="cycle-input grow" data-f="topic" list="manualTopics${i}" maxlength="100" required placeholder="Assunto" value="${esc(row.topic)}"><datalist id="manualTopics${i}">${(appData.cycleItems.find(item => String(item.id) === String(row.subjectId))?.topicos || []).map(topic => `<option value="${esc(topic.nome)}"></option>`).join('')}</datalist><input class="cycle-input ck-min" data-f="minutes" type="number" min="1" aria-label="Minutos" value="${row.minutes}"${el.equal.checked ? ' disabled' : ''}>${rows.length > 1 ? '<button type="button" class="cycle-btn" data-remove aria-label="Tirar assunto">×</button>' : ''}</div>`).join('');
        };
        draw();
        node.addEventListener('click', event => {
            const add = event.target.closest('[data-add]'), remove = event.target.closest('[data-remove]');
            if (!add && !remove) return;
            read();
            if (add) rows.push({ subjectId: rows.at(-1).subjectId, topic: '', minutes: 0 });
            else rows.splice(Number(remove.closest('[data-row]').dataset.row), 1);
            draw();
        });
        form.addEventListener('change', event => { if (['total', 'equal'].includes(event.target.name) || event.target.dataset.f === 'subjectId') { read(); draw(); } });
        form.addEventListener('submit', event => {
            event.preventDefault();
            read();
            if (el.equal.checked) { const parts = Core.split(el.total.value, rows.length); rows.forEach((row, i) => { row.minutes = parts[i]; }); }
            const sum = rows.reduce((n, row) => n + Number(row.minutes), 0);
            if (rows.some(row => !(Number(row.minutes) >= 1))) return showToast('Cada assunto precisa de pelo menos 1 minuto.', true);
            if (sum !== Number(el.total.value)) return showToast(`A soma dos assuntos dá ${sum} min. Ajuste para bater com o total.`, true);
            if (!el.date.value || el.date.value > dataLocalISO()) return showToast('Escolha um dia até hoje.', true);
            const keys = ['historyItems', 'cycleItems', 'revisoesItems', 'totalStudySeconds', 'weeklyChart'], before = structuredClone(Object.fromEntries(keys.map(k => [k, appData[k]])));
            const undo = () => { Object.assign(appData, before); saveAppData(); window.KingChecklist?.render(true); renderizarRevisoes(); updateProgress(); };
            for (const row of rows) if (!registrarSessao(Number(row.minutes) * 60, { pendingSession: {}, subjectId: row.subjectId, assunto: String(row.topic).trim(), atividade: 'estudo', tipoEstudo: el.tipo.value, dataISO: el.date.value, externalStudyTime: true, comentario: 'Registro manual.', autoReview: el.date.value === dataLocalISO() && appData.studyLogging.autoReview !== false, reviewDelayDays: appData.studyLogging.reviewDelayDays || 1 })) { undo(); return; }
            node.close(); window.KingChecklist?.render(true); updateProgress();
            mostrarDesfazer(rows.length === 1 ? 'Estudo registrado.' : `${rows.length} assuntos registrados.`, undo);
        });
    }
    host.addEventListener('change', event => {
        if (event.target.dataset.seg !== 'topic') return;
        const id = event.target.value, old = segment().topicId;
        event.target.blur();
        // Com tempo já contado para outro assunto, fecha aquele trecho antes.
        if (currentSeconds >= 5 && old) { host.dataset.html = ''; render(); return switchTopic({ subjectId: currentSubject()?.id, topicId: id }); }
        segment().topicId = id; saveAppData();
    });
    host.addEventListener('click', event => {
        const type = event.target.closest('[data-seg-type]')?.dataset.segType, action = event.target.closest('button[data-seg]')?.dataset.seg;
        if (type && type !== segment().tipo) {
            if (currentSeconds >= 60) return switchTopic({ subjectId: currentSubject()?.id, topicId: segment().topicId, tipo: type });
            segment().tipo = type; saveAppData(); render();
        }
        if (action === 'switch') switchTopic();
        if (action === 'manual') manual();
    });
    setInterval(() => { if (!document.hidden && document.getElementById('dashboard').classList.contains('active')) render(); }, 1000);
    window.KingStudyTimer = { render, study, manual, switchTopic, segment, setSegment };
    render();
})();
