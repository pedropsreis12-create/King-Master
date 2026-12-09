/* Ajustes em 4 grupos: Aparência, Estudo, Notificações, Dados e conta. */
(() => {
    const panel = document.getElementById('settingsPanel'), UI = window.KingUI;
    if (!panel || !UI) return;
    const prefs = () => appData.preferences && typeof appData.preferences === 'object' ? appData.preferences : (appData.preferences = {});
    const groups = {};
    for (const [id, name] of [['look', 'Aparência'], ['study', 'Estudo'], ['alerts', 'Notificações'], ['data', 'Dados e conta']]) {
        const node = document.createElement('details');
        node.className = 'ks-group'; node.innerHTML = `<summary>${name}</summary><div></div>`;
        groups[id] = node.lastElementChild; panel.append(node);
    }
    const row = node => node?.closest('.settings-select-row, .settings-theme-toggle') || node;
    const move = (group, ...ids) => ids.forEach(id => { const node = row(document.getElementById(id)); if (node) groups[group].append(node); });
    // Aparência
    for (const selector of ['.theme-options', '.custom-color-picker']) { const node = panel.querySelector(selector); if (node) groups.look.append(node); }
    const colors = groups.look.querySelector('.theme-options');
    move('look', 'themeModeSelect');
    if (colors) groups.look.prepend(row(document.getElementById('themeModeSelect')), colors);
    move('look', 'fontScaleSelect', 'contrastToggleBtn', 'dyslexiaToggleBtn', 'motionModeSelect', 'chartMotionSelect');
    // Estudo
    const studyForm = document.createElement('div');
    studyForm.className = 'ks-form';
    groups.study.append(studyForm);
    move('study', 'autoReviewToggleBtn', 'autoErrorFlashcardsToggleBtn');
    const notebookColors = panel.querySelector('.notebook-color-settings');
    if (notebookColors) groups.study.append(notebookColors);
    function drawStudy() {
        if (studyForm.contains(document.activeElement)) return;
        const p = appData.studentPlan || {}, mix = prefs().difficultyMix || window.KingTrainerCore.MIX, field = (label, html) => `<label>${label}${html}</label>`;
        studyForm.innerHTML = `${field('Data da prova', `<input class="cycle-input" type="date" data-k="examDate" value="${UI.esc(p.examDate || '')}">`)}${field('Curso alvo', `<input class="cycle-input" data-k="course" maxlength="80" value="${UI.esc(p.course || '')}">`)}${field('Meta de tempo por questão (min)', `<input class="cycle-input" type="number" min="0.5" max="15" step="0.5" data-k="time" value="${(prefs().questionTargetSec || 180) / 60}">`)}${field('Marcar o assunto sozinho a partir de (min)', `<input class="cycle-input" type="number" min="1" max="240" step="1" data-k="auto" value="${Number(prefs().autoMarkMin) || 15}">`)}<fieldset><legend>Mistura de dificuldade (%)</legend><div class="king-row">${[[1, 'Fácil'], [2, 'Médio'], [3, 'Difícil']].map(([n, label]) => field(label, `<input class="cycle-input ck-min" type="number" min="0" max="100" data-k="mix${n}" value="${mix[n]}">`)).join('')}</div></fieldset>${(() => { const fc = window.KingFlashcardsCore?.config(appData); return fc ? `<fieldset><legend>Flashcards</legend><div class="king-row">${field('Meta de lembrança (%)', `<input class="cycle-input ck-min" type="number" min="80" max="95" step="1" data-k="fcRet" value="${Math.round(fc.retention * 100)}">`)}${field('Novos por dia', `<input class="cycle-input ck-min" type="number" min="0" max="200" step="1" data-k="fcNew" value="${fc.newPerDay}">`)}</div></fieldset>` : ''; })()}<button type="button" class="cycle-btn" data-hours>Horários de estudo</button><button type="button" class="cycle-btn" data-review-days>Dias de revisão</button>`;
    }
    studyForm.addEventListener('change', event => {
        const k = event.target.dataset.k, value = event.target.value;
        if (k === 'examDate' || k === 'course') appData.studentPlan = { ...appData.studentPlan, [k]: value.trim() };
        else if (k === 'time') prefs().questionTargetSec = Math.round(Math.min(15, Math.max(.5, Number(value) || 3)) * 60);
        else if (k === 'auto') event.target.value = prefs().autoMarkMin = Math.round(Math.min(240, Math.max(1, Number(value) || 15)));
        else if (k === 'fcRet' || k === 'fcNew') {
            const box = window.KingFlashcardsCore.ensure(appData), cfg = window.KingFlashcardsCore.config(appData);
            if (k === 'fcRet') event.target.value = Math.round((cfg.retention = Math.min(0.95, Math.max(0.8, (Number(value) || 90) / 100))) * 100);
            else event.target.value = cfg.newPerDay = Math.round(Math.min(200, Math.max(0, Number(value) || 0)));
            box.config = cfg;
            window.KingFlashcards?.render?.(); window.renderizarRevisoes?.();
        }
        else if (k) {
            const read = n => Math.max(0, Math.min(100, Number(studyForm.querySelector(`[data-k=mix${n}]`).value) || 0)), next = { 1: read(1), 2: read(2), 3: read(3) };
            if (next[1] + next[2] + next[3] !== 100) return showToast(`A soma está em ${next[1] + next[2] + next[3]}%. Ajuste para 100% e ela será salva.`, true);
            prefs().difficultyMix = next;
        }
        saveAppData(); window.KingHoje?.render(); window.KingMaterias?.render(); showToast('Ajuste salvo.');
    });
    studyForm.addEventListener('click', event => { if (event.target.closest('[data-review-days]')) { toggleSettings(); showSection('revisoes'); window.KingRevisoes?.openAgenda(); return; } if (event.target.closest('[data-hours]')) { toggleSettings(); showSection('cronograma'); window.KingSchedule?.openSettings(); } });
    // Notificações
    move('alerts', 'reminderTime', 'reminderToggleBtn');
    const alerts = document.createElement('div');
    alerts.className = 'ks-form';
    groups.alerts.append(alerts);
    function drawAlerts() { const p = prefs(); if (alerts.contains(document.activeElement)) return; alerts.innerHTML = `<label class="check"><input type="checkbox" data-k="closeDayReminder"${p.closeDayReminder ? ' checked' : ''}> Lembrar de fechar o dia</label><label>Horário<input class="cycle-input" type="time" data-k="closeDayTime" value="${UI.esc(p.closeDayTime || '21:30')}"></label><label class="check"><input type="checkbox" data-k="overdueReminder"${p.overdueReminder ? ' checked' : ''}> Avisar revisões vencidas</label><p class="king-muted">Os avisos chegam com o site aberto, mesmo em segundo plano.</p>`; }
    alerts.addEventListener('change', async event => {
        const k = event.target.dataset.k, on = event.target.checked;
        if (event.target.type === 'checkbox' && on) {
            if (!('Notification' in window) || await Notification.requestPermission() !== 'granted') { event.target.checked = false; return showToast('O navegador não permitiu as notificações.', true); }
        }
        prefs()[k] = event.target.type === 'checkbox' ? on : event.target.value;
        saveAppData();
    });
    // Dados e conta
    const account = panel.querySelector('.cloud-account-group');
    if (account) groups.data.append(account);
    move('data', 'aiRetentionSelect');
    const clear = panel.querySelector('[onclick="limparConversaIa()"]');
    if (clear) groups.data.append(clear);
    const tools = document.createElement('div');
    tools.className = 'ks-form';
    tools.innerHTML = '<button type="button" class="cycle-btn" data-do="recalc">Recalcular totais</button><button type="button" class="cycle-btn" data-do="ranking">Sair do ranking público</button>';
    groups.data.append(tools);
    move('data', 'installAppBtn');
    tools.addEventListener('click', async event => {
        const action = event.target.closest('[data-do]')?.dataset.do;
        if (action === 'recalc') { recalcularTotaisEstudo(); saveAppData(); updateDashboardStats(); renderizarCiclo(); showToast('Totais recalculados pelas sessões.'); }
        if (action === 'ranking') {
            if (!window.confirm('Apagar seu registro do ranking público?')) return;
            try { await window.KingPublicRanking.leave(); showToast('Registro apagado do ranking público.'); } catch (error) { showToast(error?.message || 'Entre na sua conta para sair do ranking.', true); }
        }
    });
    // O que sobrou dos grupos antigos: cópias de segurança e exportação vêm de outros arquivos.
    const tidy = () => { panel.querySelectorAll(':scope > .settings-group').forEach(node => { if (node.querySelector('button, input, select')) groups.data.append(node); else node.hidden = true; }); };
    tidy();
    new MutationObserver(tidy).observe(panel, { childList: true });
    const draw = () => { drawStudy(); drawAlerts(); };
    draw();
    panel.querySelector('.ks-group').open = true;
    window.addEventListener('king-master-data-changed', draw);
    document.getElementById('kingSettingsBtn')?.addEventListener('click', event => { event.stopPropagation(); draw(); });
})();
