/* Plano do dia: cronograma × checklist, pendências e resumo. Sem tela. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingTodayCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const key = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim();
    const MAX_ITEMS = 8;
    /* blocks: blocos do cronograma do dia; isDone(topic): conteúdo já concluído. */
    function build({ date, blocks = [], subjects = [], carried = [], isDone }) {
        const items = [], used = new Set();
        const add = (subject, topic, extra) => {
            if (!subject || items.length >= MAX_ITEMS) return;
            items.push({ id: `${date}-${items.length}-${subject.id}-${topic?.id || 'livre'}`, subjectId: subject.id, topicId: topic?.id || '', nome: topic?.nome || subject.subject, tipo: 'teoria', min: 50, estado: 'pendente', ...extra });
            if (topic) used.add(String(topic.id));
        };
        for (const item of carried.slice(0, 3)) {
            const subject = subjects.find(s => String(s.id) === String(item.subjectId)), topic = subject?.topicos?.find(t => String(t.id) === String(item.topicId));
            if (subject && (!item.topicId || (topic && !used.has(String(topic.id))))) add(subject, topic, { nome: item.nome, tipo: item.tipo || 'teoria', min: item.min || 50, vemDe: item.vemDe || item.date || '' });
        }
        const next = subject => (subject.topicos || []).find(t => !isDone(t) && !used.has(String(t.id)));
        for (const block of [...blocks].sort((a, b) => String(a.start).localeCompare(String(b.start)))) {
            const subject = subjects.find(s => String(s.id) === String(block.subjectId));
            if (!subject) continue;
            const named = (subject.topicos || []).find(t => key(t.nome) === key(block.topic) && !isDone(t));
            const again = items.find(i => String(i.subjectId) === String(subject.id) && !i.blockId);
            if (again) { again.blockId = block.id; again.inicio = block.start; again.min = Number(block.duration) || again.min; continue; }
            add(subject, named || next(subject), { min: Number(block.duration) || 50, inicio: block.start || '', blockId: block.id, tipo: ['questoes', 'revisao'].includes(block.type) ? block.type : 'teoria' });
        }
        if (!blocks.length) {
            const share = s => { const t = s.topicos || []; return t.length ? t.filter(isDone).length / t.length : 1; };
            for (const subject of [...subjects].filter(s => next(s)).sort((a, b) => share(a) - share(b) || (Number(b.schedule?.priority) || 0) - (Number(a.schedule?.priority) || 0))) if (items.length < 3 && !items.some(i => String(i.subjectId) === String(subject.id))) add(subject, next(subject));
        }
        return { id: date, itens: items };
    }
    function done(item, history) {
        if (item.estado === 'feito') return true;
        const seconds = history.filter(h => item.topicId ? String(h.topicId) === String(item.topicId) : String(h.subjectId) === String(item.subjectId)).reduce((n, h) => n + (Number(h.tempoSegundos) || 0), 0);
        return seconds >= (Number(item.min) || 50) * 60 * .8;
    }
    const pending = (plan, history) => (plan?.itens || []).filter(item => item.estado !== 'adiado' && !done(item, history));
    function summary({ history = [], errors = [], reviews = 0 }) {
        const topics = {}, types = { teoria: 0, questoes: 0, revisao: 0 };
        let seconds = 0, questions = 0, hits = 0;
        for (const h of history) {
            const s = Math.max(0, Number(h.tempoSegundos) || 0), q = Math.max(0, Number(h.questoes) || 0), a = Math.max(0, Number(h.acertos) || 0);
            seconds += s; questions += q; hits += a;
            types[types[h.tipoEstudo] !== undefined ? h.tipoEstudo : q ? 'questoes' : 'teoria'] += s;
            const name = h.assunto || h.materia || 'Sem assunto', t = topics[`${h.materia}|${name}`] ||= { subject: h.materia || '', name, seconds: 0, questions: 0, hits: 0 };
            t.seconds += s; t.questions += q; t.hits += a;
        }
        return { seconds, types, questions, hits, wrong: questions - hits, pct: questions ? Math.round(hits / questions * 100) : null, topics: Object.values(topics).sort((a, b) => b.seconds - a.seconds), errors, reviews };
    }
    return { build, done, pending, summary, MAX_ITEMS };
});
