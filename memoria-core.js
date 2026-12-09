/* Força da memória: cai depressa no começo e devagar depois de cada revisão bem feita. Sem tela. */
(function (root, factory) { const api = factory(root); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingMemoriaCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, root => {
    const DAY = 86400000, FIRST = 1, STRONG = 70, WEAK = 45;
    const START = { facil: 1, esforco: .92, esqueci: .6 };
    const at = iso => iso ? new Date(`${String(iso).slice(0, 10)}T12:00:00`).getTime() : 0;
    /* Último contato de verdade: sessão com pelo menos 1 minuto ou questões, ou revisão respondida. Data solta de conteúdo antigo não conta. */
    function last(topic, reviews = [], history = [], cards = {}) {
        const mine = reviews.filter(item => String(item.topicId || '') === String(topic.id));
        let review = null;
        for (const item of mine) for (const entry of item.historicoRevisoes || []) if (START[entry.acao] && entry.em > (review?.em || 0)) review = { em: entry.em, answer: entry.acao, interval: Number(entry.proximo) || Number(item.intervaloDias) || FIRST };
        // Acertar flashcards do conteúdo conta como uma revisão leve.
        const cardAt = Number(cards?.[topic.id]) || 0;
        if (cardAt > (review?.em || 0)) review = { em: cardAt, answer: 'esforco', interval: Math.max(1, review?.interval || FIRST), light: true };
        let study = 0;
        for (const item of history) if (String(item.topicId || '') === String(topic.id) && (Number(item.tempoSegundos) >= 60 || Number(item.questoes) > 0)) study = Math.max(study, at(item.dataISO) || Number(item.timestamp) || Number(item.id) || 0);
        return { review, study, moment: Math.max(review?.em || 0, study) };
    }
    /* t = dias desde o contato; S = intervalo. No dia da revisão a força está em 70%. */
    const curve = (days, interval) => 1 / (1 + .43 * Math.max(0, days) / Math.max(1, interval));
    function strength(topic, { reviews = [], history = [], cards = {}, now = Date.now() } = {}) {
        const { review, study, moment } = last(topic, reviews, history, cards);
        // Tirado do mapa pelo aluno: só volta quando houver estudo novo.
        if (!moment || moment <= (Number(topic.foraDoMapa) || 0)) return null;
        const questions = Number(topic.questoes) || 0, accuracy = questions ? Math.min(1, (Number(topic.acertos) || 0) / questions) : .75;
        // Estudar de novo depois da revisão recupera parte do que se perdeu. Sem questões feitas, começa em 100%.
        const start = review && review.em >= study - DAY ? START[review.answer] * (.85 + .15 * accuracy) : questions ? .65 + .35 * accuracy : 1;
        // No dia da revisão a força marca 70%: a primeira vem em 1 dia; Esqueci também volta para 1 dia.
        const interval = review ? review.answer === 'esqueci' ? 1 : Math.max(1, review.interval) : FIRST;
        return Math.round(Math.max(0, Math.min(1, start * curve((now - moment) / DAY, interval))) * 100);
    }
    const band = value => value == null ? '' : value >= STRONG ? 'forte' : value >= WEAK ? 'esfriando' : 'esquecendo';
    /* Próxima revisão marcada para o conteúdo. */
    const due = (topic, reviews = []) => reviews.filter(item => String(item.topicId || '') === String(topic.id) && ['pendente', 'fraco'].includes(item.status) && item.dataAlvo).map(item => item.dataAlvo).sort()[0] || '';
    return { STRONG, WEAK, FIRST, curve, strength, band, due, last };
});
