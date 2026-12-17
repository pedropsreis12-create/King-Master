/* Menu de 5 abas, abas internas e o botão único da IA. */
(() => {
    const GROUPS = {
        dashboard: [['dashboard', 'Hoje'], ['cronograma', 'Cronograma'], ['agendamento', 'Agenda']],
        planejamento: [['planejamento', 'Matérias']],
        'question-timer': [['question-timer', 'Banco'], ['treinar', 'Treinar'], ['listas', 'Listas'], ['simulados', 'Simulados'], ['redacao', 'Redação']],
        // Revisões: uma fila só de conteúdos; erros e flashcards em abas próprias, com um número discreto. O Mapa da memória fica no Desempenho.
        revisoes: [['revisoes', 'Revisões de hoje'], ['caderno-erros', 'Caderno de Erros'], ['flashcards', 'Flashcards'], ['caderno-revisao', 'Caderno de Revisão']],
        historico: [['historico', 'Desempenho'], ['mapa-memoria', 'Mapa da memória']]
    };
    const groupOf = section => Object.keys(GROUPS).find(id => GROUPS[id].some(([name]) => name === section)) || '';
    const bar = document.getElementById('kingSubnav');
    function sync(section) {
        const group = groupOf(section);
        document.querySelectorAll('.nav-tabs .menu-btn[data-section], .dock-btn[data-section]').forEach(button => {
            const active = button.dataset.section === group;
            button.classList.toggle('active', active);
            active ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current');
        });
        document.querySelectorAll('#kingTop [data-section]').forEach(button => button.classList.toggle('active', button.dataset.section === section));
        side.querySelectorAll('.nav-sub [data-sub]').forEach(button => button.dataset.sub === section ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current'));
        setTimeout(drawSide, 0);
        const tabs = GROUPS[group] || [];
        bar.hidden = tabs.length < 2;
        const badge = { revisoes: 'navReviewBadge', 'caderno-erros': 'navErrorBadge', flashcards: 'navCardBadge', agendamento: 'navAgendaBadge' };
        bar.innerHTML = tabs.map(([id, label]) => `<button type="button" data-go="${id}"${id === section ? ' aria-current="page"' : ''}>${label}${badge[id] && !document.getElementById(badge[id])?.hidden ? ` <b${id === 'revisoes' || id === 'agendamento' ? '' : ' class="soft"'}>${document.getElementById(badge[id]).textContent}</b>` : ''}</button>`).join('');
        const label = tabs.find(([id]) => id === section)?.[1];
        if (section === 'perfil') document.title = 'Perfil · King Master';
        if (label) document.title = `${label} · King Master`;
    }
    /* Barra lateral: subitens que recolhem, contadores e rodapé do dia. */
    const CLOSED = 'qg_menu_fechados', B = window.KingBase, side = document.getElementById('mainNavigation');
    let closed; try { closed = new Set(JSON.parse(localStorage.getItem(CLOSED) || '[]')); } catch { closed = new Set(); }
    const COUNT = { revisoes: 'navReviewBadge', 'caderno-erros': 'navErrorBadge', flashcards: 'navCardBadge' };
    side.querySelectorAll('.menu-btn[data-section]').forEach(button => {
        const id = button.dataset.section, tabs = (GROUPS[id] || []).filter(([name]) => name !== 'dashboard');
        if (tabs.length < 2) return;
        const group = document.createElement('div'), label = button.querySelector('strong').textContent;
        group.className = 'nav-group'; group.dataset.group = id;
        button.before(group);
        group.append(button);
        group.insertAdjacentHTML('beforeend', `<button type="button" class="nav-fold" aria-label="Subitens de ${label}" aria-controls="sub-${id}">${B.ph('caret-down')}</button><div class="nav-sub" id="sub-${id}">${tabs.map(([name, text]) => `<button type="button" data-sub="${name}"><span>${text}</span><b hidden></b></button>`).join('')}</div>`);
    });
    function drawFolds() {
        side.querySelectorAll('.nav-group').forEach(group => {
            const shut = closed.has(group.dataset.group);
            group.classList.toggle('shut', shut);
            group.querySelector('.nav-sub').hidden = shut;
            group.querySelector('.nav-fold').setAttribute('aria-expanded', String(!shut));
        });
    }
    const foot = document.createElement('div');
    foot.className = 'nav-foot';
    side.append(foot);
    let footKey = '';
    function drawSide() {
        for (const [name, id] of Object.entries(COUNT)) {
            const node = side.querySelector(`[data-sub="${name}"] b`), badge = document.getElementById(id);
            if (node) { node.textContent = badge.textContent; node.hidden = badge.hidden; }
        }
        if (!window.KingEstudo) return;
        const { hm } = window.KingUI, seconds = window.KingEstudo.todaySeconds(), goal = window.KingEstudo.goal(), streak = calcularSequenciaAtual(), due = window.KingRevisoes?.view().today.length || 0;
        const key = [seconds, goal, streak, due].join();
        if (key === footKey) return;
        footKey = key;
        foot.innerHTML = `<button type="button" data-sub="dashboard" aria-label="Meta do dia">${B.ring(Math.min(100, seconds / goal * 100), 36, '')}<span><b>${hm(seconds)}</b> de ${hm(goal).replace('h00', 'h')}</span></button><button type="button" data-sub="historico" aria-label="Sequência de estudos"><i class="flame">${B.ph('fire-simple')}</i><span><b>${streak}</b> ${streak === 1 ? 'dia seguido' : 'dias seguidos'}</span></button><button type="button" data-sub="revisoes" aria-label="Revisões de hoje"><i>${B.ph('arrows-clockwise')}</i><span><b>${due}</b> ${due === 1 ? 'revisão hoje' : 'revisões hoje'}</span></button>`;
    }
    side.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button?.dataset.sub) showSection(button.dataset.sub);
        if (button?.classList.contains('nav-fold')) {
            const id = button.parentElement.dataset.group;
            closed.has(id) ? closed.delete(id) : closed.add(id);
            try { localStorage.setItem(CLOSED, JSON.stringify([...closed])); } catch { /* vale só nesta visita */ }
            drawFolds();
        }
    });
    drawFolds();
    // Depois de salvar, os contadores são atualizados primeiro; o menu copia em seguida.
    window.addEventListener('king-master-data-changed', () => setTimeout(drawSide, 0));
    setInterval(() => { if (!document.hidden) drawSide(); }, 60000);
    bar.addEventListener('click', event => { const id = event.target.closest('[data-go]')?.dataset.go; if (id) showSection(id); });
    window.addEventListener('king-master-section', event => sync(event.detail));

    /* IA: um botão só, com o que faz sentido na tela atual. Cada ação mostra a prévia antes de salvar. */
    const AI = {
        cronograma: [['Montar a semana', () => window.KingSchedule.organizeCurrentWeek()]],
        agendamento: [['Importar compromissos', () => window.KingAgenda.openImport()]],
        planejamento: [['Ler edital', () => window.KingSubjectLab.openSyllabus()]],
        treinar: [['Importar prova em PDF', () => window.KingExamImport.open()]],
        'question-timer': [['Importar prova em PDF', () => window.KingExamImport.open()]],
        flashcards: [['Criar flashcard', () => window.KingFlashcards?.create()]],
        simulados: [['Criar simulado', () => window.KingMockExams.openSetup()]],
        redacao: [['Criar temas', () => document.querySelector('[data-gerar-temas]')?.click()]]
    };
    const launcher = document.getElementById('aiQgLauncher');
    // As ferramentas de cada tela aparecem como atalhos dentro da própria tela da IA.
    window.KingNavIA = () => AI[document.querySelector('.content-section.active')?.id] || [];
    launcher?.addEventListener('click', () => toggleIaQg());
    /* Claro e escuro */
    const themeBtn = document.getElementById('kingThemeBtn'), themeSelect = document.getElementById('themeModeSelect');
    const drawTheme = () => {
        const dark = window.KingTheme.resolved() === 'dark';
        themeBtn.innerHTML = window.KingBase.ph(dark ? 'sun' : 'moon');
        themeBtn.setAttribute('aria-label', dark ? 'Usar modo claro' : 'Usar modo escuro');
        if (themeSelect) themeSelect.value = window.KingTheme.get();
    };
    themeBtn.addEventListener('click', () => window.KingTheme.toggle());
    themeSelect?.addEventListener('change', () => window.KingTheme.set(themeSelect.value));
    window.addEventListener('king-theme', drawTheme);
    drawTheme();

    /* Avatar */
    const avatar = document.getElementById('kingAvatar');
    function drawAvatar() {
        const name = String(appData.profileName || '').trim(), photo = String(appData.profilePhoto || '');
        avatar.textContent = '';
        if (/^(data:image\/|https:\/\/|blob:)/.test(photo)) { const img = document.createElement('img'); img.src = photo; img.alt = ''; avatar.append(img); }
        else if (name) avatar.textContent = name[0].toUpperCase();
        else avatar.innerHTML = window.KingBase.ph('user');
    }
    window.addEventListener('king-master-data-changed', drawAvatar);
    drawAvatar();

    /* Cronômetro sempre à vista */
    const pill = document.getElementById('qgTimer'), pillText = document.getElementById('qgTimerText');
    function drawTimer() {
        const seconds = Math.floor(Math.max(0, segundosDoBloco() || 0)), active = isRunning || (currentMode === 'estudo' && seconds >= 5);
        const subject = appData.cycleItems.find(item => String(item.id) === document.getElementById('activeSubjectSelect')?.value);
        const label = subject?.subject || 'Estudo';
        const time = [seconds / 3600, seconds / 60 % 60, seconds % 60].map(value => String(Math.floor(value)).padStart(2, '0')).join(':');
        pillText.textContent = active ? `${isRunning ? label : "Pausado"} ${time}` : "Estudar";
        pill.classList.toggle('run', active);
        if (active && currentMode === 'estudo' && subject) window.KingBase.paint(pill, subject.subject, subject.color);
        else { pill.removeAttribute('data-subject-color'); pill.style.removeProperty('--c'); }
        pill.hidden = false;
    }
    pill.addEventListener('click', () => window.KingEstudo.start());
    setInterval(drawTimer, 1000);
    drawTimer();

    window.KingNav = { GROUPS, groupOf, sync };
    sync(document.querySelector('.content-section.active')?.id || 'dashboard');
})();
