/* Caderno por assunto: perguntas e respostas, resumo curto e fonte. */
(() => {
    const UI = window.KingUI, panel = document.getElementById('topicWorkspaceNotebook');
    if (!UI || !panel) return;
    const { esc } = UI, MAX_SUMMARY = 1200;
    const box = document.createElement('section');
    box.className = 'king-card tn-box'; box.id = 'topicNotes';
    panel.prepend(box);
    const ficha = topic => { if (!topic.ficha || typeof topic.ficha !== 'object') topic.ficha = { perguntas: [], resumo: '', fonte: '' }; if (!Array.isArray(topic.ficha.perguntas)) topic.ficha.perguntas = []; return topic.ficha; };
    let shown = '';
    function render(force) {
        const { topico } = localizarEspacoTopico();
        if (!topico || (!force && shown === String(topico.id) && box.contains(document.activeElement))) return;
        shown = String(topico.id);
        const f = topico.ficha || { perguntas: [], resumo: '', fonte: '' };
        box.innerHTML = `<h2>Caderno</h2><h3>Perguntas e respostas</h3>${(f.perguntas || []).map(q => `<details class="tn-qa" data-id="${esc(q.id)}"><summary>${esc(q.p)}</summary><p>${esc(q.r)}</p><div class="king-row">${cardOf(q) ? '<span class="king-muted">Já é flashcard.</span>' : '<button type="button" class="cycle-btn" data-tn="card">Virar flashcard</button>'}<button type="button" class="cycle-btn" data-tn="delete">Apagar</button></div></details>`).join('')}
            <form class="tn-form"><input class="cycle-input" name="p" maxlength="300" required placeholder="Pergunta" aria-label="Pergunta"><textarea class="cycle-input" name="r" maxlength="900" rows="2" required placeholder="Resposta com as suas palavras" aria-label="Resposta"></textarea><button class="cycle-btn primary">Guardar</button></form>
            <label>Resumo (até meia página)<textarea class="cycle-input" data-tn-field="resumo" rows="6" maxlength="${MAX_SUMMARY}">${esc(f.resumo || '')}</textarea></label><p class="king-muted" data-count>${(f.resumo || '').length} de ${MAX_SUMMARY}</p>
            <label>Fonte (opcional)<input class="cycle-input" data-tn-field="fonte" maxlength="200" value="${esc(f.fonte || '')}" placeholder="Livro, aula ou link"></label>`;
    }
    const cardOf = q => q.cardId && (appData.flashcards?.cards || []).some(card => card.id === q.cardId);
    const store = () => { saveAppData(); render(true); };
    function toCard(subject, topic, q) {
        const candidate = window.KingFlashcardsCore?.normalizeCandidate({ front: q.p, back: q.r });
        if (!candidate) return showToast('A pergunta e a resposta precisam ser diferentes.', true);
        const { decks, cards } = appData.flashcards;
        let deck = decks.find(item => String(item.subjectId) === String(subject.id) && String(item.topicId) === String(topic.id));
        if (!deck) { deck = { id: window.KingTopicCore.makeId('deck'), name: `${subject.subject} · ${topic.nome}`.slice(0, 80), subjectId: String(subject.id), subjectIds: [String(subject.id)], topic: topic.nome, topicId: topic.id, createdAt: Date.now(), updatedAt: Date.now() }; decks.push(deck); }
        const same = cards.find(card => card.deckId === deck.id && window.KingFlashcardsCore.key(card.front) === window.KingFlashcardsCore.key(candidate.front));
        const card = same || { id: window.KingTopicCore.makeId('card'), deckId: deck.id, ...candidate, sourceLabel: 'Caderno do assunto', createdAt: Date.now(), updatedAt: Date.now() };
        if (!same) cards.push(card);
        q.cardId = card.id; store(); showToast('Flashcard criado.');
    }
    box.addEventListener('submit', event => {
        event.preventDefault();
        const { topico } = localizarEspacoTopico(), el = event.target.elements, p = el.p.value.trim(), r = el.r.value.trim();
        if (!topico || !p || !r) return;
        ficha(topico).perguntas.push({ id: UI.uid('qa'), p, r });
        store(); box.querySelector('[name=p]').focus();
    });
    box.addEventListener('click', event => {
        const action = event.target.closest('[data-tn]')?.dataset.tn, { materia, topico } = localizarEspacoTopico();
        if (!action || !topico) return;
        const f = ficha(topico), id = event.target.closest('[data-id]').dataset.id, q = f.perguntas.find(item => item.id === id);
        if (action === 'card' && q) toCard(materia, topico, q);
        if (action === 'delete') { const before = f.perguntas; f.perguntas = before.filter(item => item.id !== id); store(); mostrarDesfazer('Pergunta apagada.', () => { f.perguntas = before; store(); }); }
    });
    box.addEventListener('input', event => { if (event.target.dataset.tnField === 'resumo') box.querySelector('[data-count]').textContent = `${event.target.value.length} de ${MAX_SUMMARY}`; });
    box.addEventListener('change', event => { const field = event.target.dataset.tnField, { topico } = localizarEspacoTopico(); if (field && topico) { ficha(topico)[field] = event.target.value.trim(); saveAppData(); } });
    window.addEventListener('king-master-section', event => { if (event.detail === 'topic-workspace') render(); });
    document.getElementById('topicWorkspaceTabNotebook')?.addEventListener('click', () => render());
    window.KingTopicNotes = { render };
})();
