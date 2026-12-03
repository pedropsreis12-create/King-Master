/* Erros vindos das questões: registro automático e causa em um toque. */
(() => {
    const Core = window.KingErrosCore;
    if (!Core) return;
    const items = () => appData.cadernoErrosItems;
    const LETTERS = 'ABCDE';
    function redraw() { renderizarCadernoErros(); renderizarRevisoes(); atualizarIndicadoresNavegacao(); }
    /* Cada questão errada fica uma vez só no caderno enquanto não for superada. */
    function fromQuestion(entry, q, choice, { subject, topic, name } = {}) {
        const open = items().find(item => item.questaoId === entry.id && !Core.won(item));
        if (open) return open.id;
        const text = i => { const alt = q.alternativas[i]; return alt ? `${LETTERS[i]}) ${alt.imagem ? '[imagem]' : alt.texto}` : ''; };
        const id = items().reduce((max, item) => Math.max(max, Number(item.id) || 0), Date.now()) + 1;
        const stem = String(q.contexto || q.introducao || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 240);
        const before = items();
        appData.cadernoErrosItems = [...before, normalizarItemCadernoErro({ id, materia: subject?.subject || Core.NO_SUBJECT, assunto: name || Core.NO_TOPIC, topicId: topic?.id, questaoId: entry.id, dif: entry.dif, origem: q.rotulo || entry.prova, tipo: 'conteudo', causaOk: false, questao: stem, minhaResposta: text(choice).slice(0, 200), respostaCorreta: text(q.correta).slice(0, 200), etapaRevisao: 0, proximaRevisao: dataCadernoErroComDias(Core.DAYS[0]), criadoEm: Date.now() })];
        try { saveAppData(); } catch { appData.cadernoErrosItems = before; showToast('Não foi possível guardar o erro.', true); return 0; }
        redraw();
        return id;
    }
    function setCause(id, cause) {
        const item = items().find(entry => Number(entry.id) === Number(id));
        if (!item || !Core.CAUSE[cause]) return;
        item.tipo = cause; item.causaOk = true; item.atualizadoEm = Date.now();
        saveAppData(); redraw();
    }
    /* Questão refeita fora do ciclo: o erro já existe, então não cria outro. */
    function byQuestion(questionId, right) {
        const item = items().find(entry => entry.questaoId === questionId && !Core.won(entry));
        return item ? { errorId: right ? 0 : item.id } : null;
    }
    window.KingErros = { fromQuestion, setCause, byQuestion };
})();
