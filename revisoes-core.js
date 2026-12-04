/* Sessão do dia: minutos, montagem, previsão e intervalos. Sem tela. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingRevisoesCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const FIRST_INTERVAL = 7, FORGOT_INTERVAL = 3, MASTER_INTERVAL = 60, MAX_INTERVAL = 365, ANSWERS = ['esqueci', 'esforco', 'facil'];
    const MINUTES = { review: 6, error: 4, card: 1 };
    const limit = value => Math.max(5, Math.min(90, Math.round(Number(value) || 20)));
    // Meio dia arredonda para o par: 7 → 18 → 45 → 112.
    function round(value) { const base = Math.floor(value); return value - base === .5 ? base % 2 ? base + 1 : base : Math.round(value); }
    function addDays(iso, days) { const [y, m, d] = iso.split('-').map(Number), date = new Date(y, m - 1, d + days, 12); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
    const daysBetween = (from, to) => Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000);
    const minutes = list => list.reduce((sum, entry) => sum + (entry.minutes ?? MINUTES[entry.kind] ?? 5), 0);
    function next(interval, answer, previous = []) {
        if (!ANSWERS.includes(answer)) throw new Error('Resposta de revisão inválida.');
        const current = Math.max(1, Number(interval) || FIRST_INTERVAL);
        if (answer === 'esqueci') return { interval: FORGOT_INTERVAL, mastered: false, weak: true };
        const mastered = answer === 'facil' && current >= MASTER_INTERVAL && previous.at(-1) === 'facil';
        return { interval: Math.min(MAX_INTERVAL, answer === 'facil' ? round(current * 2.5) : Math.max(FORGOT_INTERVAL, round(current * 1.2))), mastered, weak: false };
    }
    /* Dia cheio: usa o vizinho mais vazio, nunca antes de amanhã. */
    function level(date, load, budget, today) {
        const count = iso => Number(load[iso]) || 0;
        if (count(date) < budget) return date;
        const best = [addDays(date, -1), addDays(date, 1)].filter(iso => iso > today).sort((a, b) => count(a) - count(b))[0];
        return best && count(best) < count(date) ? best : date;
    }
    /* A mais atrasada, depois a de maior peso, depois a de pior acerto. */
    const order = entries => [...entries].sort((a, b) => String(a.due).localeCompare(String(b.due)) || (Number(b.weight) || 0) - (Number(a.weight) || 0) || (a.performance ?? 1) - (b.performance ?? 1) || String(a.key).localeCompare(String(b.key)));
    /* Intercala matérias: uma de cada vez, na ordem de prioridade. Nunca uma fila longa da mesma. */
    function mix(list) {
        const groups = new Map();
        for (const entry of list) { const id = String(entry.subject?.id ?? entry.key); if (!groups.has(id)) groups.set(id, []); groups.get(id).push(entry); }
        const queues = [...groups.values()], out = [];
        while (out.length < list.length) for (const queue of queues) if (queue.length) out.push(queue.shift());
        return out;
    }
    /* Enche a sessão até o limite de minutos. Sempre cabe pelo menos um. */
    function build(entries, { today, budget, spent = 0 }) {
        const due = order(entries.filter(entry => entry.due && entry.due <= today)), list = [], overflow = [];
        let used = Math.max(0, spent);
        for (const entry of due) { const cost = minutes([entry]); if (used + cost <= budget || (!list.length && used < budget)) { list.push(entry); used += cost; } else overflow.push(entry); }
        return { today: mix(list), overflow, due, overdue: due.filter(entry => entry.due < today).length, minutes: minutes(list), overdueMinutes: minutes(due.filter(entry => entry.due < today)) };
    }
    /* O que sobra de hoje já aparece em amanhã. */
    function forecast(entries, { today, budget, spent = 0 }) {
        const queue = build(entries, { today, budget, spent });
        return Array.from({ length: 7 }, (_, i) => {
            const date = addDays(today, i), list = i ? [...entries.filter(entry => entry.due === date), ...(i === 1 ? queue.overflow : [])] : queue.today, total = minutes(list);
            return { date, count: list.length, minutes: total, over: total > budget };
        });
    }
    /* Atrasados acima do dobro do limite por 3 dias seguidos: hora da sessão de limpeza. */
    function backlog(days, today, overdueMinutes, budget) {
        const kept = (Array.isArray(days) ? days : []).filter(day => day !== today && day >= addDays(today, -6)), list = overdueMinutes > budget * 2 ? [...kept, today] : [];
        return { days: list, alert: [0, 1, 2].every(back => list.includes(addDays(today, -back))) };
    }
    const friday = today => { const day = new Date(`${today}T12:00:00`).getDay(); return addDays(today, (5 - day + 7) % 7); };
    return { FIRST_INTERVAL, FORGOT_INTERVAL, MASTER_INTERVAL, ANSWERS, MINUTES, limit, addDays, daysBetween, minutes, next, level, order, mix, build, forecast, backlog, friday };
});
