/* Tela de Matérias: regras sem tela (áreas, Extras ENEM, contagens, próximo conteúdo, em andamento e endereço #materias/...).
   Usa o KingChecklistCore (status, assuntos, Extra ENEM). Nada aqui grava dados. */
(function (root, factory) {
    const api = factory(root);
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.KingMateriasCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, root => {
    const Core = () => root.KingChecklistCore;
    const AREAS = Object.freeze([['', 'Todas'], ['matematica', 'Exatas'], ['natureza', 'Natureza'], ['humanas', 'Humanas'], ['linguagens', 'Linguagens']]);
    const AREA_NAMES = { matematica: 'Exatas', natureza: 'Ciências da Natureza', humanas: 'Ciências Humanas', linguagens: 'Linguagens' };
    // Área da matéria: a guardada ou a da lista do checklist (pelo nome).
    function areaOf(subject) {
        if (AREA_NAMES[subject?.area]) return subject.area;
        const key = Core()?.subjectKey?.(subject?.subject) || '';
        return Core()?.SUBJECTS?.find(entry => entry[0] === key)?.[3] || '';
    }
    const isExtra = topic => Boolean(Core()?.isExtra?.(topic));
    const topicsOf = (subject, { extras = true } = {}) => (subject?.topicos || []).filter(topic => extras || !isExtra(topic));
    /* "X/Y conteúdos": só os de sempre; os Extras ENEM contam à parte (selo "+N extra", só quando visíveis). */
    function count(subject, { extras = true } = {}) {
        const all = subject?.topicos || [], main = all.filter(topic => !isExtra(topic)), extra = all.filter(isExtra);
        return { done: main.filter(Core().done).length, total: main.length, extra: extras ? extra.length : 0, extraDone: extras ? extra.filter(Core().done).length : 0 };
    }
    const pct = c => c.total ? Math.round(c.done / c.total * 100) : 0;
    // Próximo: o primeiro conteúdo não concluído, na ordem do checklist (Extras só quando visíveis).
    const next = (subject, opts) => topicsOf(subject, opts).find(topic => !Core().done(topic)) || null;
    const inProgress = (subject, opts) => topicsOf(subject, opts).filter(topic => Core().status(topic) === 'estudo');
    /* Conteúdo atual (selo "Em andamento"): o em estudo estudado por último; sem histórico, o primeiro em estudo. */
    function current(subject, history = [], opts) {
        const list = inProgress(subject, opts);
        if (list.length < 2) return list[0] || null;
        let best = null, when = -1;
        for (const entry of history || []) {
            const hit = list.find(topic => String(entry.topicId) === String(topic.id)), at = Number(entry.id) || Date.parse(entry.data || entry.date || '') || 0;
            if (hit && at >= when) { best = hit; when = at; }
        }
        return best || list[0];
    }
    // Assunto em estudo de um conteúdo: o do cronômetro, senão o último estudado, senão o primeiro que falta.
    function focusItem(topic, { segment = {}, history = [] } = {}) {
        const items = Core().items(topic);
        if (String(segment.topicId || '') === String(topic.id) && items.some(i => String(i.id) === String(segment.itemId))) return String(segment.itemId);
        let last = '', when = -1;
        for (const entry of history || []) if (entry.itemId && String(entry.topicId) === String(topic.id)) { const at = Number(entry.id) || 0; if (at >= when) { last = String(entry.itemId); when = at; } }
        if (last && items.some(i => String(i.id) === last)) return last;
        return String(items.find(i => !i.feito)?.id || '');
    }
    const itemsDone = topic => { const items = Core().items(topic); return { done: items.filter(i => i.feito).length, total: items.length }; };

    /* ---------- endereço: #materias, #materias/quimica, #materias/quimica/<conteúdo> ---------- */
    const slug = subject => String(subject?.base || subject?.id || '');
    function parseHash(hash) {
        const m = /^#materias(?:\/([^/?#]+))?(?:\/([^/?#]+))?(\/detalhes)?\/?$/.exec(String(hash || ''));
        if (!m) return null;
        return { subject: m[1] ? decodeURIComponent(m[1]) : '', topic: m[2] ? decodeURIComponent(m[2]) : '', ...(m[3] && m[2] ? { detail: true } : {}) };
    }
    // .../detalhes: a página completa do conteúdo (resumo, memória, erros, anotações).
    const hashOf = (subject, topic, detail = false) => `#materias${subject ? `/${encodeURIComponent(slug(subject))}` : ''}${subject && topic ? `/${encodeURIComponent(String(topic.id))}${detail ? '/detalhes' : ''}` : ''}`;
    const findBySlug = (subjects, value) => (subjects || []).find(s => slug(s) === String(value)) || (subjects || []).find(s => String(s.id) === String(value)) || null;

    /* Busca: cada resultado leva à matéria com o conteúdo aberto (e o assunto destacado). */
    function search(subjects, text, { extras = true, limit = 24 } = {}) {
        return Core().search(subjects, text, limit * 2).filter(hit => extras || !isExtra(hit.topic)).slice(0, limit)
            .map(hit => ({ ...hit, hash: hashOf(hit.subject, hit.topic), itemId: hit.item ? String(hit.item.id) : '' }));
    }

    return { AREAS, AREA_NAMES, areaOf, isExtra, topicsOf, count, pct, next, inProgress, current, focusItem, itemsDone, slug, parseHash, hashOf, findBySlug, search };
});
