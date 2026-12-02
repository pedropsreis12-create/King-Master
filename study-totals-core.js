/* A lista de sessões é a única fonte da verdade: todos os totais de tempo saem dela. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.KingStudyTotals = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
    function monday(value) {
        const date = new Date(value);
        date.setDate(date.getDate() - (date.getDay() + 6) % 7);
        return date.toDateString();
    }
    // entries: [{ seconds, date, subjectKey }] com as sessões salvas, as que aguardam registro e o cronômetro aberto.
    function compute(entries, now = new Date()) {
        const result = { total: 0, weekStart: monday(now), week: [0, 0, 0, 0, 0, 0, 0], subjects: {} };
        for (const entry of entries || []) {
            const value = Math.max(0, Number(entry?.seconds) || 0);
            if (!value) continue;
            result.total += value;
            if (entry.subjectKey) result.subjects[entry.subjectKey] = (result.subjects[entry.subjectKey] || 0) + value;
            const date = entry.date instanceof Date ? entry.date : null;
            if (date && !Number.isNaN(date.getTime()) && monday(date) === result.weekStart) result.week[(date.getDay() + 6) % 7] += value;
        }
        return result;
    }
    return { compute, monday };
});
