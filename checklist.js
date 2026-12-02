/* Aba Matérias: checklist por matéria, tempo por tipo e verificação dos 70%. */
(() => {
    const Core = window.KingChecklistCore, UI = window.KingUI, box = document.getElementById('checklistPanel');
    if (!Core || !UI || !box) return;
    const { esc, hm } = UI;
    const state = { open: new Set(), openTopics: new Set(), search: '' };
    const makeId = Object.assign(prefix => window.KingTopicCore.makeId(prefix), { number: () => Math.max(Date.now(), ...appData.cycleItems.map(item => Number(item.id) || 0)) + 1 });
    const find = (subjectId, topicId) => { const subject = appData.cycleItems.find(item => String(item.id) === String(subjectId)); return { subject, topic: subject?.topicos?.find(item => String(item.id) === String(topicId)) }; };
    const statusOf = (subject, topic, stat) => Core.status(topic, stat.seconds > 0 || stat.questions > 0);

    function topicHtml(subject, topic, index) {
        const stat = Core.stats(appData.historyItems, subject, topic), status = statusOf(subject, topic, stat), items = topic.itens || [];
        const id = `${subject.id}|${topic.id}`, open = state.openTopics.has(id), marked = items.filter(item => item.feito).length;
        return `<details class="ck-topic" data-topic="${esc(id)}"${open ? ' open' : ''}><summary><span class="ck-num">${index + 1}</span><span class="ck-name">${esc(topic.nome)}<small>${hm(stat.seconds)} · ${stat.questions ? `${stat.questions} questões · ${stat.pct}%` : 'sem questões'}${items.length ? ` · ${marked}/${items.length} tópicos` : ''}</small></span><span class="ck-status is-${status}">${Core.STATUS[status]}</span></summary>
            ${open ? `<div class="ck-body"><p class="ck-times"><b>${hm(stat.seconds)}</b> Teoria ${hm(stat.types.teoria)} · Questões ${hm(stat.types.questoes)} · Revisão ${hm(stat.types.revisao)}</p>
            <p class="king-muted">${topic.verificacao ? `Verificação: ${topic.verificacao.pct}% em ${topic.verificacao.questoes} questões.` : `Para concluir: uma verificação com ${Core.GATE}% ou mais.`}</p>
            <ul class="ck-items">${items.map(item => `<li><label><input type="checkbox" data-ck="item" data-item="${esc(item.id)}"${item.feito ? ' checked' : ''}><span>${esc(item.nome)}${item.diagnostico ? ` <small>${item.diagnostico.acertos}/${item.diagnostico.questoes}</small>` : ''}</span></label><button type="button" data-ck="del-item" data-item="${esc(item.id)}" aria-label="Apagar o tópico ${esc(item.nome)}">×</button></li>`).join('')}</ul>
            <form class="king-row" data-ck-form="item"><input class="cycle-input grow" name="nome" maxlength="100" placeholder="Novo tópico" aria-label="Novo tópico"><button class="cycle-btn">Adicionar</button></form>
            <div class="king-row"><button type="button" class="cycle-btn primary" data-ck="study">Estudar agora</button><button type="button" class="cycle-btn" data-ck="check">Fazer verificação</button><button type="button" class="cycle-btn" data-ck="diagnose">Modo diagnóstico</button><button type="button" class="cycle-btn" data-ck="manual-check">Registrar verificação</button><button type="button" class="cycle-btn" data-ck="notebook">Caderno</button>${status === 'concluido' ? '<button type="button" class="cycle-btn" data-ck="master">Marcar dominado</button>' : ''}</div></div>` : ''}</details>`;
    }
    function render(force) {
        if (!force && box.contains(document.activeElement) && document.activeElement.matches('form input')) return;
        const all = window.KingEnemAreas?.matches ? appData.cycleItems.filter(item => window.KingEnemAreas.matches(item)) : appData.cycleItems;
        const query = UI.norm(state.search), total = Core.progress(appData.cycleItems);
        const subjects = all.map(subject => ({ subject, topics: (subject.topicos || []).map((topic, index) => ({ topic, index })).filter(({ topic }) => !query || UI.norm(`${subject.subject} ${topic.nome} ${(topic.itens || []).map(item => item.nome).join(' ')}`).includes(query)) })).filter(entry => !query || entry.topics.length);
        document.getElementById('checklistSummary').innerHTML = `<strong>Conteúdos concluídos: ${total.done} de ${total.total}</strong><div class="king-bar"><i style="width:${total.total ? total.done / total.total * 100 : 0}%"></i></div>`;
        box.innerHTML = subjects.map(({ subject, topics }) => {
            const p = Core.progress([subject]), open = state.open.has(String(subject.id)) || query, next = Core.next(subject);
            return `<details class="ck-subject" data-subject="${esc(subject.id)}" style="--ck-color:${corSegura(subject.color)}"${open ? ' open' : ''}><summary><span class="ck-dot"></span><strong>${esc(subject.subject)}</strong><span>Concluídos: ${p.done} / ${p.total} conteúdos</span><div class="king-bar"><i style="width:${p.total ? p.done / p.total * 100 : 0}%"></i></div></summary>${open ? `${next ? `<p class="ck-next">Próximo: <b>${esc(next.nome)}</b></p>` : ''}${topics.map(({ topic, index }) => topicHtml(subject, topic, index)).join('') || '<p class="ck-next">Nenhum conteúdo ainda.</p>'}<form class="king-row ck-add" data-ck-form="content"><input class="cycle-input grow" name="nome" maxlength="100" placeholder="Novo conteúdo" aria-label="Novo conteúdo"><button class="cycle-btn">Adicionar</button></form>` : ''}</details>`;
        }).join('') || '<div class="workspace-empty"><strong>Comece pelo checklist</strong><p>Carregue o checklist do ENEM de uma vez, já na ordem.</p><button type="button" class="cycle-btn primary" data-ck="load">Carregar checklist</button></div>';
    }
    const save = () => { saveAppData(); render(true); renderizarCiclo(); window.KingToday?.render?.(); };

    function load() {
        const base = Core.parse(globalThis.KingChecklistText);
        const node = UI.modal('checklistLoadModal', 'Carregar checklist', `<p class="king-muted">Entra o que falta, na ordem. Nada seu é apagado.</p>
            <div class="king-chips"><button type="button" data-mode="base" aria-pressed="true">Checklist ENEM pronto</button><button type="button" data-mode="own" aria-pressed="false">Colar o meu</button></div>
            <div data-base class="ck-load">${base.map((entry, i) => `<label class="check"><input type="checkbox" value="${i}" checked> ${esc(entry.name)} <small>${entry.contents.length} conteúdos</small></label>`).join('')}</div>
            <div data-own hidden><label>Seu checklist<textarea class="cycle-input" rows="9" placeholder="# Matemática&#10;Trigonometria&#10;- Razões no triângulo retângulo&#10;- Lei dos senos"></textarea></label><p class="king-muted" data-preview>Use # para matéria, uma linha para cada conteúdo e - para tópicos.</p></div>`, '<button type="button" class="cycle-btn" data-close>Cancelar</button><button type="button" class="cycle-btn primary" data-apply>Carregar</button>');
        let own = false;
        node.addEventListener('click', event => {
            const mode = event.target.closest('[data-mode]');
            if (mode) { own = mode.dataset.mode === 'own'; node.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b === mode))); node.querySelector('[data-base]').hidden = own; node.querySelector('[data-own]').hidden = !own; }
            if (!event.target.closest('[data-apply]')) return;
            const list = own ? Core.parse(node.querySelector('textarea').value) : [...node.querySelectorAll('[data-base] input:checked')].map(input => base[Number(input.value)]);
            if (!list.length) return showToast(own ? 'Não encontrei matérias. Comece cada uma com #.' : 'Escolha ao menos uma matéria.', true);
            if (own) for (const entry of list) for (const content of entry.contents) if (!content.banks.length) content.banks = bankKeys(entry.name, content.name);
            const before = structuredClone(appData.cycleItems), result = Core.merge(appData.cycleItems, list, makeId);
            try { save(); } catch { appData.cycleItems = before; return showToast('Não foi possível salvar o checklist.', true); }
            node.close();
            mostrarDesfazer(`${result.contents} conteúdos e ${result.topics} tópicos adicionados.`, () => { appData.cycleItems = before; save(); });
        });
        node.querySelector('textarea').addEventListener('input', event => { const list = Core.parse(event.target.value); node.querySelector('[data-preview]').textContent = list.length ? `${list.map(entry => `${entry.name}: ${entry.contents.length}`).join(' · ')} — total ${list.reduce((n, entry) => n + entry.contents.length, 0)} conteúdos.` : 'Use # para matéria, uma linha para cada conteúdo e - para tópicos.'; });
    }
    /* Chaves do banco de questões ligadas a um conteúdo, pelo nome. */
    function bankKeys(subjectName, topicName) {
        const A = window.KingQuestoesAssuntos, discs = A && window.KingQuestoesBanco?.discDaMateria({ subject: subjectName }) || [], out = [];
        for (const disc of discs) for (const [theme, data] of Object.entries(A.DISCIPLINAS[disc]?.temas || {})) for (const [sub, label] of Object.entries(data.subs || {})) if ([label?.nome || label, data.nome].some(name => Core.key(name) === Core.key(topicName))) out.push(`${disc}.${theme}.${sub}`);
        if (out.length) return out;
        const guess = discs.map(disc => [disc, A.subtema(disc, topicName)]).find(([, sub]) => sub);
        return guess ? [`${guess[0]}.${guess[1]}`] : [];
    }
    function verifyDone(subject, topic, result) {
        if (!result) return showToast(`A verificação precisa de pelo menos ${Core.MIN_QUESTIONS} questões, com acertos até esse total.`, true);
        const next = Core.next(subject);
        showToast(result.approved ? `${topic.nome}: concluído com ${result.pct}%.${next ? ` Próximo conteúdo: ${next.nome}.` : ''}` : `${result.pct}%. Faltou chegar em ${Core.GATE}%: reestude os tópicos errados e tente de novo.`, !result.approved);
    }
    function manualCheck(subject, topic) {
        const node = UI.modal('manualCheckModal', `Verificação: ${topic.nome}`, '<form id="manualCheckForm" class="eq-grid"><label>Questões feitas<input class="cycle-input" name="q" type="number" min="5" max="200" required></label><label>Acertos<input class="cycle-input" name="h" type="number" min="0" max="200" required></label></form>', '<button type="button" class="cycle-btn" data-close>Cancelar</button><button class="cycle-btn primary" form="manualCheckForm">Salvar</button>');
        node.querySelector('form').addEventListener('submit', event => {
            event.preventDefault();
            const q = Number(event.target.elements.q.value), h = Number(event.target.elements.h.value), result = Core.verify(topic, q, h);
            if (!result) return verifyDone(subject, topic, null);
            const item = Object.assign(criarItemHistoricoRegistro({ materia: subject.subject, assunto: topic.nome, cor: subject.color, comentario: `Verificação: ${result.pct}%` }), { questoes: q, acertos: h, erros: q - h, subjectId: subject.id, topicId: topic.id, tipoEstudo: 'questoes' });
            appData.historyItems.push(item); ajustarQuestoesDaSessao(item, 1);
            node.close(); save(); verifyDone(subject, topic, result);
        });
    }

    box.addEventListener('toggle', event => {
        const node = event.target, subject = node.matches('.ck-subject'), set = subject ? state.open : state.openTopics, id = subject ? node.dataset.subject : node.dataset.topic;
        if (!id || (subject && state.search) || set.has(id) === node.open) return;
        node.open ? set.add(id) : set.delete(id);
        render(true);
        box.querySelector(`[data-${subject ? 'subject' : 'topic'}="${CSS.escape(id)}"] > summary`)?.focus({ preventScroll: true });
    }, true);
    const context = node => { const topic = node.closest('.ck-topic'); return topic ? find(...topic.dataset.topic.split('|')) : find(node.closest('.ck-subject')?.dataset.subject, ''); };
    box.addEventListener('click', event => {
        const button = event.target.closest('button[data-ck]'), action = button?.dataset.ck;
        if (!action) return;
        if (action === 'load') return load();
        const { subject, topic } = context(button);
        if (!subject || !topic) return;
        if (action === 'study') window.KingStudyTimer.study(subject.id, topic.id);
        if (action === 'manual-check') manualCheck(subject, topic);
        if (action === 'notebook') abrirEspacoTopico(subject.id, subject.topicos.indexOf(topic), 'caderno');
        if (action === 'check' || action === 'diagnose') window.KingTrainer?.openTopic(subject.id, topic.id, action);
        if (action === 'master' && Core.canMaster(topic)) { topic.nivelDominio = 3; topic.concluido = true; save(); showToast(`${topic.nome}: dominado.`); }
        if (action === 'del-item') { const before = topic.itens; topic.itens = before.filter(item => item.id !== button.dataset.item); save(); mostrarDesfazer('Tópico apagado.', () => { topic.itens = before; save(); }); }
    });
    box.addEventListener('change', event => {
        if (event.target.dataset.ck !== 'item') return;
        const { topic } = context(event.target), item = topic?.itens?.find(entry => entry.id === event.target.dataset.item);
        if (item) { item.feito = event.target.checked; item.feitoEm = item.feito ? Date.now() : null; save(); }
    });
    box.addEventListener('submit', event => {
        event.preventDefault();
        const form = event.target, name = form.elements.nome.value.trim(), { subject, topic } = context(form), isItem = form.dataset.ckForm === 'item';
        if (!name || !subject) return;
        const list = isItem ? (topic.itens = topic.itens || []) : (subject.topicos = subject.topicos || []);
        if (list.some(entry => Core.key(entry.nome) === Core.key(name))) return showToast('Esse nome já existe aqui.', true);
        list.push(isItem ? { id: makeId('topico'), nome: name, feito: false } : { id: makeId('assunto'), nome: name, temaId: '', concluido: false, itens: [], bancos: bankKeys(subject.subject, name) });
        save();
    });
    document.getElementById('checklistSearch').addEventListener('input', event => { state.search = event.target.value; render(true); });
    document.getElementById('checklistLoad').addEventListener('click', load);
    document.getElementById('checklistManual').addEventListener('click', () => window.KingStudyTimer.manual());
    window.addEventListener('king-master-data-changed', () => { if (document.getElementById('planejamento').classList.contains('active') && !box.contains(document.activeElement)) render(); });
    window.KingChecklist = { render, load, bankKeys, verifyDone, find, save };
    render(true);
})();
