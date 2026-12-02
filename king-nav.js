/* Menu de 5 abas, abas internas e o botão único da IA. */
(() => {
    const GROUPS = {
        dashboard: [['dashboard', 'Hoje'], ['cronograma', 'Cronograma'], ['agendamento', 'Agenda'], ['metas', 'Metas']],
        planejamento: [['planejamento', 'Checklist'], ['question-timer', 'Questões']],
        revisoes: [['revisoes', 'Fila'], ['caderno-erros', 'Erros'], ['flashcards', 'Flashcards']],
        simulados: [['simulados', 'Simulados'], ['redacao', 'Redação']],
        historico: [['historico', 'Desempenho']]
    };
    const EXTRA = { 'topic-workspace': 'planejamento', 'caderno-central': 'planejamento' };
    const groupOf = section => Object.keys(GROUPS).find(id => GROUPS[id].some(([name]) => name === section)) || EXTRA[section] || '';
    const bar = document.getElementById('kingSubnav');
    function sync(section) {
        const group = groupOf(section);
        document.querySelectorAll('.nav-tabs .menu-btn[data-section], .dock-btn[data-section]').forEach(button => {
            const active = button.dataset.section === group;
            button.classList.toggle('active', active);
            active ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current');
        });
        document.querySelectorAll('#kingTop [data-section]').forEach(button => button.classList.toggle('active', button.dataset.section === section));
        const tabs = GROUPS[group] || [];
        bar.hidden = tabs.length < 2;
        const badge = { revisoes: 'navReviewBadge', 'caderno-erros': 'navErrorBadge', agendamento: 'navAgendaBadge' };
        bar.innerHTML = tabs.map(([id, label]) => `<button type="button" data-go="${id}"${id === section ? ' aria-current="page"' : ''}>${label}${badge[id] && !document.getElementById(badge[id])?.hidden ? ` <b>${document.getElementById(badge[id]).textContent}</b>` : ''}</button>`).join('');
        const label = tabs.find(([id]) => id === section)?.[1];
        if (section === 'perfil') document.title = 'Perfil · King Master';
        if (label) document.title = `${label} · King Master`;
    }
    bar.addEventListener('click', event => { const id = event.target.closest('[data-go]')?.dataset.go; if (id) showSection(id); });
    window.addEventListener('king-master-section', event => sync(event.detail));

    /* IA: um botão só, com o que faz sentido na tela atual. Cada ação mostra a prévia antes de salvar. */
    const AI = {
        cronograma: [['Montar a semana', () => window.KingSchedule.organizeCurrentWeek()]],
        agendamento: [['Importar compromissos', () => window.KingAgenda.openImport()]],
        planejamento: [['Ler edital', () => window.KingSubjectLab.openSyllabus()]],
        'topic-workspace': [['Treinar 10 questões', () => iniciarTreinoEspacoTopico()], ['Resumir o caderno', () => { alternarAbaEspacoTopico('caderno'); gerarResumoCaderno(); }]],
        'question-timer': [['Importar prova em PDF', () => window.KingExamImport.open()]],
        flashcards: [['Criar flashcards', () => document.getElementById('flashGenerateOpen').click()]],
        simulados: [['Criar simulado', () => window.KingMockExams.openSetup()]],
        redacao: [['Criar temas', () => document.querySelector('[data-gerar-temas]')?.click()]]
    };
    const launcher = document.getElementById('aiQgLauncher');
    function open() {
        const section = document.querySelector('.content-section.active')?.id || '', actions = AI[section] || [];
        if (!actions.length) return toggleIaQg();
        const label = Object.values(GROUPS).flat().find(([id]) => id === section)?.[1] || document.getElementById('topicWorkspaceTitle')?.textContent || '';
        const node = window.KingUI.modal('aiHubModal', `IA · ${label}`, `<div class="ai-hub">${actions.map(([name], i) => `<button type="button" class="cycle-btn" data-i="${i}">${window.KingUI.esc(name)}</button>`).join('')}<button type="button" class="cycle-btn" data-chat>Conversar</button></div><p class="king-muted">Você confere tudo antes de salvar.</p>`);
        node.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (button?.dataset.i !== undefined) { node.close(); actions[Number(button.dataset.i)][1](); }
            if (button?.hasAttribute('data-chat')) { node.close(); toggleIaQg(true); }
        });
    }
    if (launcher) { launcher.removeAttribute('onclick'); launcher.addEventListener('click', open); }
    window.KingNav = { GROUPS, groupOf, sync };
    sync(document.querySelector('.content-section.active')?.id || 'dashboard');
})();
