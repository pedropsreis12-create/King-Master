/* Recursos de rotina: onboarding, missões, desempenho adaptativo, acessibilidade e PWA. */
(() => {
    let installPrompt = null;
    let runtimeMotionOverride = null;
    let motionSampled = false;
    let motionObserver = null;
    const todayIso = () => dataLocalISO(new Date());
    const weekdayIndex = () => { const day = new Date().getDay(); return day === 0 ? 6 : day - 1; };
    const completedToday = () => appData.historyItems.filter(item => dataHistoricoISO(item) === todayIso() && Number(item.tempoSegundos) > 0);

    function renderDailyMissions() {
        const grid = document.getElementById('dailyMissionsGrid');
        if (!grid) return;
        const seconds = Number(appData.weeklyChart[weekdayIndex()] || 0);
        const todaySessions = completedToday();
        const sessions = todaySessions.length;
        const operationMinutes = Math.min(120, Math.max(30, Number(appData.dailyGoalMinutes || 60)));
        const questions = todaySessions.reduce((sum, item) => sum + (Number(item.questoes) || 0), 0);
        const reviews = (appData.revisoesItems || []).filter(item => item.status === 'revisado' && dataLocalISO(new Date(Number(item.revisadoEm || 0))) === todayIso()).length;
        const errors = (appData.cadernoErrosItems || []).filter(item => dataLocalISO(new Date(Number(item.criadoEm || 0))) === todayIso()).length;
        const notes = (appData.quickNotes || []).filter(item => dataLocalISO(new Date(Number(item.createdAt || 0))) === todayIso()).length;
        const distinctSubjects = new Set(todaySessions.map(item => item.materia).filter(Boolean)).size;
        const missions = [
            { icon: '⚡', title: 'Quebrar a inércia', copy: '10 minutos de foco', value: seconds, goal: 600 },
            { icon: '✓', title: 'Bloco concluído', copy: 'Finalizar uma sessão', value: sessions, goal: 1 },
            { icon: '◆', title: 'Operação do dia', copy: `${operationMinutes} minutos estudados`, value: seconds, goal: operationMinutes * 60 },
            { icon: '◎', title: 'Praticar de verdade', copy: 'Resolver 15 questões', value: questions, goal: 15, unit: 'questões' },
            { icon: '↻', title: 'Memória em dia', copy: 'Concluir uma revisão', value: reviews, goal: 1, unit: 'revisão' },
            { icon: '⌁', title: 'Aprender com o erro', copy: 'Registrar um erro', value: errors, goal: 1, unit: 'erro' },
            { icon: '▦', title: 'Ampliar o repertório', copy: 'Estudar duas matérias', value: distinctSubjects, goal: 2, unit: 'matérias' },
            { icon: '✎', title: 'Capturar uma ideia', copy: 'Guardar uma nota rápida', value: notes, goal: 1, unit: 'nota' }
        ];
        // A seleção depende apenas da data local: progresso e recargas não trocam as missões do dia.
        const [year, month, day] = todayIso().split('-').map(Number);
        const daySeed = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
        const varied = missions.slice(3);
        const dailyMissions = [
            missions[daySeed % 3],
            varied[daySeed % varied.length],
            varied[(daySeed + 2) % varied.length]
        ];
        document.getElementById('dailyMissionsScore').textContent = `${dailyMissions.filter(item => item.value >= item.goal).length}/${dailyMissions.length}`;
        grid.innerHTML = dailyMissions.map(item => {
            const complete = item.value >= item.goal;
            const percent = Math.min(100, item.value / item.goal * 100);
            const progress = item.unit ? `${Math.min(item.value, item.goal)}/${item.goal} ${item.unit}` : item.goal === 1 ? `${Math.min(item.value, 1)}/1 sessão` : `${Math.floor(item.value / 60)}/${Math.floor(item.goal / 60)} min`;
            return `<article class="daily-mission${complete ? ' completed' : ''}"><span class="daily-mission-icon" aria-hidden="true">${complete ? '✓' : item.icon}</span><div><strong>${item.title}</strong><small>${item.copy}</small><div class="daily-mission-progress"><i style="width:${percent}%"></i></div><em>${complete ? 'Concluída' : progress}</em></div></article>`;
        }).join('');
    }

    function detectedMotionLevel() {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'reduced';
        const cores = Number(navigator.hardwareConcurrency) || 0;
        const memory = Number(navigator.deviceMemory) || 0;
        const saveData = Boolean(navigator.connection?.saveData);
        const compactTouch = window.matchMedia?.('(max-width: 820px) and (pointer: coarse)').matches;
        if ((memory && memory <= 2) || (cores && cores <= 2)) return 'off';
        const pressure = Number(saveData) + Number(memory > 0 && memory <= 4) + Number(cores > 0 && cores <= 4) + Number(compactTouch && cores > 0 && cores <= 8);
        return pressure >= 2 ? 'reduced' : 'full';
    }

    function resolvedMotionLevel() {
        const choice = appData.accessibility.motionMode || 'auto';
        return choice === 'auto' ? (runtimeMotionOverride || detectedMotionLevel()) : choice;
    }

    function motionLevelLabel(level) {
        return { full: 'Efeitos completos neste aparelho', reduced: 'Efeitos leves para manter a navegação fluida', off: 'Efeitos decorativos desativados' }[level] || '';
    }

    function refreshMotionSurfaces() {
        if (!('IntersectionObserver' in window)) return;
        if (!motionObserver) motionObserver = new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle('motion-outside-view', !entry.isIntersecting)), { rootMargin: '180px 0px' });
        document.querySelectorAll('.profile-hero,.profile-rank-scene,.frame-vault,.widget,.ai-qg-panel').forEach(element => {
            if (element.dataset.motionObserved) return;
            element.dataset.motionObserved = 'true';
            motionObserver.observe(element);
        });
    }

    function applyAccessibility() {
        const prefs = appData.accessibility;
        const motionLevel = resolvedMotionLevel();
        document.documentElement.dataset.fontScale = prefs.fontScale;
        document.documentElement.dataset.motionChoice = prefs.motionMode;
        document.documentElement.dataset.motionLevel = motionLevel;
        document.documentElement.dataset.chartMotion = ['none', 'low', 'high'].includes(prefs.chartMotion) ? prefs.chartMotion : 'low';
        document.documentElement.classList.toggle('high-contrast', prefs.highContrast);
        document.documentElement.classList.toggle('dyslexia-friendly', prefs.dyslexiaMode === true);
        document.documentElement.classList.toggle('reduce-motion', motionLevel !== 'full');
        document.documentElement.classList.toggle('motion-off', motionLevel === 'off');
        const scale = document.getElementById('fontScaleSelect');
        if (scale) scale.value = prefs.fontScale;
        document.getElementById('contrastToggleBtn')?.setAttribute('aria-pressed', String(prefs.highContrast));
        document.getElementById('dyslexiaToggleBtn')?.setAttribute('aria-pressed', String(prefs.dyslexiaMode === true));
        const motionSelect = document.getElementById('motionModeSelect');
        if (motionSelect) motionSelect.value = prefs.motionMode;
        const chartMotionSelect = document.getElementById('chartMotionSelect');
        if (chartMotionSelect) chartMotionSelect.value = document.documentElement.dataset.chartMotion;
        const chartMotionHint = document.getElementById('chartMotionHint');
        if (chartMotionHint) chartMotionHint.textContent = prefs.motionMode === 'off'
            ? 'Ative os efeitos gerais para animar os gráficos.'
            : window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
                ? 'Seu aparelho pediu movimento reduzido; os gráficos ficam parados.'
                : 'A prévia abaixo mostra a intensidade selecionada.';
        const hint = document.getElementById('motionModeHint');
        if (hint) hint.textContent = prefs.motionMode === 'auto' ? `Automático: ${motionLevelLabel(motionLevel).toLocaleLowerCase('pt-BR')}` : motionLevelLabel(motionLevel);
        refreshMotionSurfaces();
    }

    function savePreference(key, value) {
        appData.accessibility[key] = value;
        if (key === 'motionMode') runtimeMotionOverride = null;
        applyAccessibility();
        saveAppData();
    }

    function syncStudySettingsUi() {
        document.getElementById('autoReviewToggleBtn')?.setAttribute('aria-pressed', String(appData.studyLogging.autoReview !== false));
        document.getElementById('autoErrorFlashcardsToggleBtn')?.setAttribute('aria-pressed', String(appData.autopilot?.autoErrorFlashcards !== false));
        const retention = document.getElementById('aiRetentionSelect');
        if (retention) retention.value = String(appData.aiSettings.retentionDays || 7);
    }

    function sampleMotionPerformance() {
        if (motionSampled || appData.accessibility.motionMode !== 'auto' || document.hidden) return;
        motionSampled = true;
        let frames = 0;
        let start = 0;
        const frame = timestamp => {
            if (!start) start = timestamp;
            frames += 1;
            const elapsed = timestamp - start;
            if (elapsed < 1800) return requestAnimationFrame(frame);
            const fps = frames / (elapsed / 1000);
            if (fps < 24) runtimeMotionOverride = 'off';
            else if (fps < 46 && resolvedMotionLevel() === 'full') runtimeMotionOverride = 'reduced';
            if (runtimeMotionOverride) applyAccessibility();
        };
        requestAnimationFrame(frame);
    }

    function scheduleMotionSample() {
        const start = () => sampleMotionPerformance();
        if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 });
        else setTimeout(start, 1600);
    }

    async function maybeShowOnboarding() {
        if (appData.onboardingCompleted) return;
        const hasData = Number(appData.totalStudySeconds || 0) > 0 || ['cycleItems','historyItems','agendamentoItems','simuladosItems','redacaoItems','revisoesItems'].some(key => appData[key]?.length);
        if (hasData) { appData.onboardingCompleted = true; saveAppData(); return; }
        await window.KingAbas?.carregar();
        if (appData.onboardingCompleted) return;
        if (window.KingStudyEvolution?.openProfile) window.KingStudyEvolution.openProfile();
        else document.getElementById('onboardingModal')?.classList.add('active');
    }

    function completeOnboarding(addSubject) {
        appData.onboardingCompleted = true;
        saveAppData();
        fecharModal('onboardingModal');
        if (addSubject) { showSection('planejamento'); }
    }

    async function registerPwa() {
        if (!('serviceWorker' in navigator)) return null;
        try { return await navigator.serviceWorker.register('./sw.js?v=20260929-offline-v5'); }
        catch { return null; }
    }

    // Guarda os arquivos do site só depois que a tela apareceu, para não disputar a internet com ela.
    function agendarPwa() {
        if (!('serviceWorker' in navigator)) return;
        let registrado = false;
        const registrar = () => { if (registrado) return; registrado = true; registerPwa(); };
        window.KingAbas?.carregadas.then(registrar);
        const reserva = () => setTimeout(registrar, 8000);
        if (document.readyState === 'complete') reserva(); else window.addEventListener('load', reserva, { once: true });
        // Saiu uma versão nova: entra sozinha só se ninguém mexeu na página ainda; senão, avisa.
        if (!navigator.serviceWorker.controller) return;
        let mexeu = false, trocou = false;
        for (const tipo of ['pointerdown', 'keydown']) window.addEventListener(tipo, () => { mexeu = true; }, { capture: true, passive: true });
        navigator.serviceWorker.addEventListener('controllerchange', async () => {
            if (trocou) return;
            trocou = true;
            // A página já pode ser a nova (veio da rede): aí não há o que trocar.
            const versao = document.querySelector('script[src^="abertura.js"]')?.src.split('?v=')[1];
            if (versao && await caches.has(`king-master-${versao}`).catch(() => false)) return;
            const ocupado = mexeu || window.kingMasterCloudBridge?.timerRunning?.() || document.querySelector('dialog[open], .modal-overlay.active');
            if (!ocupado) return location.reload();
            showToast('Saiu uma versão nova do King Master. Ela entra quando você recarregar a página.');
        });
    }

    function syncReminderUi() {
        const reminder = appData.reminder;
        const time = document.getElementById('reminderTime');
        if (time) time.value = reminder.time;
        document.getElementById('reminderToggleBtn')?.setAttribute('aria-pressed', String(reminder.enabled));
        const hint = document.getElementById('reminderHint');
        if (hint) hint.textContent = reminder.enabled ? `Aviso diário às ${reminder.time}` : 'Notificações desativadas';
    }

    async function setReminderEnabled() {
        if (!('Notification' in window)) return showToast('Este navegador não oferece notificações.', true);
        if (!appData.reminder.enabled) {
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') return showToast('A permissão de notificações não foi concedida.', true);
            const registration = await registerPwa();
            try { await registration?.periodicSync?.register('king-master-daily-reminder', { minInterval: 24 * 60 * 60 * 1000 }); } catch { /* Fallback abaixo enquanto o app está aberto. */ }
            appData.reminder.enabled = true;
        } else appData.reminder.enabled = false;
        syncReminderUi(); saveAppData();
    }

    async function checkReminder() {
        const reminder = appData.reminder;
        if (!('Notification' in window)) return;
        if (!reminder.enabled || Notification.permission !== 'granted' || reminder.lastShown === todayIso()) return;
        const now = new Date();
        if (`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}` < reminder.time) return;
        const registration = await navigator.serviceWorker?.ready;
        if (registration) await registration.showNotification('King Master', { body: 'Sua próxima missão de estudos está esperando.', icon: './assets/app-icon-192.png', badge: './assets/app-icon-192.png', tag: `king-master-${todayIso()}` });
        reminder.lastShown = todayIso(); saveAppData();
    }

    window.concluirOnboarding = completeOnboarding;

    document.getElementById('fontScaleSelect')?.addEventListener('change', event => savePreference('fontScale', event.target.value));
    document.getElementById('contrastToggleBtn')?.addEventListener('click', () => savePreference('highContrast', !appData.accessibility.highContrast));
    document.getElementById('dyslexiaToggleBtn')?.addEventListener('click', () => savePreference('dyslexiaMode', appData.accessibility.dyslexiaMode !== true));
    document.getElementById('motionModeSelect')?.addEventListener('change', event => savePreference('motionMode', event.target.value));
    document.getElementById('chartMotionSelect')?.addEventListener('change', event => {
        if (['none', 'low', 'high'].includes(event.target.value)) savePreference('chartMotion', event.target.value);
    });
    document.getElementById('autoReviewToggleBtn')?.addEventListener('click', () => { appData.studyLogging.autoReview = !appData.studyLogging.autoReview; syncStudySettingsUi(); saveAppData(); });
    document.getElementById('autoErrorFlashcardsToggleBtn')?.addEventListener('click', () => {
        if (!appData.autopilot || typeof appData.autopilot !== 'object') appData.autopilot = {};
        appData.autopilot.autoErrorFlashcards = appData.autopilot.autoErrorFlashcards === false;
        syncStudySettingsUi(); saveAppData();
    });
    document.getElementById('aiRetentionSelect')?.addEventListener('change', event => { appData.aiSettings.retentionDays = Number(event.target.value) || 7; window.aplicarRetencaoConversaIa?.(); syncStudySettingsUi(); saveAppData(); });
    document.getElementById('reminderTime')?.addEventListener('change', event => { appData.reminder.time = event.target.value || '19:00'; syncReminderUi(); saveAppData(); });
    document.getElementById('reminderToggleBtn')?.addEventListener('click', setReminderEnabled);
    window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; document.getElementById('installAppBtn').hidden = false; });
    document.getElementById('installAppBtn')?.addEventListener('click', async () => { if (!installPrompt) return; await installPrompt.prompt(); installPrompt = null; document.getElementById('installAppBtn').hidden = true; });
    window.addEventListener('appinstalled', () => { installPrompt = null; document.getElementById('installAppBtn').hidden = true; showToast('✓ King Master instalado'); });
    window.addEventListener('king-master-data-changed', () => { renderDailyMissions(); applyAccessibility(); syncReminderUi(); syncStudySettingsUi(); });
    window.addEventListener('king-master-auth-ready', () => setTimeout(maybeShowOnboarding, 250));
    window.addEventListener('resize', () => { if (window.innerWidth > 1100) fecharMenuMovel(); }, { passive: true });
    window.addEventListener('orientationchange', fecharMenuMovel, { passive: true });
    document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('motion-page-hidden', document.hidden));
    agendarPwa(); applyAccessibility(); syncReminderUi(); syncStudySettingsUi(); renderDailyMissions(); checkReminder(); scheduleMotionSample();
    setInterval(checkReminder, 30000);
})();
