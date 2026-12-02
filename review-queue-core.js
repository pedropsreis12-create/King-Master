/* Regras da Fila de hoje: limite diário, intervalos adaptativos e nivelamento. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.KingReviewQueueCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
    const FIRST_INTERVAL = 7, FORGOT_INTERVAL = 3, MASTER_INTERVAL = 60, MAX_INTERVAL = 365, MINUTES = 10, MAX_MINUTES = 15;
    const ANSWERS = ['esqueci', 'esforco', 'facil'];
    const limit = value => Math.max(3, Math.min(12, Math.round(Number(value) || 6)));
    // Meio dia arredonda para o par: 7 → 18 → 45 → 112.
    function round(value) {
        const base = Math.floor(value);
        if (value - base === 0.5) return base % 2 ? base + 1 : base;
        return Math.round(value);
    }
    function addDays(iso, days) {
        const [y, m, d] = iso.split('-').map(Number);
        const date = new Date(y, m - 1, d + days, 12);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }
    const daysBetween = (from, to) => Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000);
    function next(interval, answer, previousAnswers = []) {
        if (!ANSWERS.includes(answer)) throw new Error('Resposta de revisão inválida.');
        const current = Math.max(1, Number(interval) || FIRST_INTERVAL);
        if (answer === 'esqueci') return { interval: FORGOT_INTERVAL, mastered: false, weak: true };
        const mastered = answer === 'facil' && current >= MASTER_INTERVAL && previousAnswers.at(-1) === 'facil';
        const raw = answer === 'facil' ? round(current * 2.5) : Math.max(FORGOT_INTERVAL, round(current * 1.2));
        return { interval: Math.min(MAX_INTERVAL, raw), mastered, weak: false };
    }
    // Dia cheio: usa o vizinho mais vazio (um dia antes ou depois), nunca antes de amanhã.
    function level(date, counts, dayLimit, today) {
        const count = iso => Number(counts[iso]) || 0;
        if (count(date) < dayLimit) return date;
        const best = [addDays(date, -1), addDays(date, 1)].filter(iso => iso > today).sort((a, b) => count(a) - count(b))[0];
        return best && count(best) < count(date) ? best : date;
    }
    // A mais atrasada, depois a de maior peso, depois a de pior desempenho.
    function order(entries) {
        return [...entries].sort((a, b) => String(a.due).localeCompare(String(b.due))
            || (Number(b.weight) || 0) - (Number(a.weight) || 0)
            || (a.performance ?? 1) - (b.performance ?? 1)
            || String(a.key).localeCompare(String(b.key)));
    }
    function build(entries, { today, dayLimit, doneToday = 0 }) {
        const due = order(entries.filter(entry => entry.due && entry.due <= today));
        const slots = Math.max(0, dayLimit - doneToday);
        return { today: due.slice(0, slots), overflow: due.slice(slots), overdue: due.filter(entry => entry.due < today).length };
    }
    // O excedente de hoje já aparece em amanhã, para o acúmulo ser visto antes de acontecer.
    function forecast(entries, { today, dayLimit, doneToday = 0 }) {
        const queue = build(entries, { today, dayLimit, doneToday });
        return Array.from({ length: 7 }, (_, index) => {
            const date = addDays(today, index);
            const count = index === 0 ? queue.today.length : entries.filter(entry => entry.due === date).length + (index === 1 ? queue.overflow.length : 0);
            return { date, count, over: count > dayLimit };
        });
    }
    function backlog(days, today, overdue, dayLimit) {
        const kept = (Array.isArray(days) ? days : []).filter(day => day !== today && day >= addDays(today, -6));
        const list = overdue > dayLimit * 2 ? [...kept, today] : [];
        return { days: list, alert: [0, 1, 2].every(back => list.includes(addDays(today, -back))) };
    }
    return { FIRST_INTERVAL, FORGOT_INTERVAL, MINUTES, MAX_MINUTES, ANSWERS, limit, addDays, daysBetween, next, level, order, build, forecast, backlog };
});
