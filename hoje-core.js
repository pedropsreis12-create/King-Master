/* Tela Hoje: plano do dia (cronograma × checklist), pendências, resumo, semana e insight. Sem tela. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingHojeCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const key = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim();
    const MAX_ITEMS = 8;
    /* blocks: blocos do cronograma do dia; isDone(topic): conteúdo já concluído.
       Sem cronograma na semana (generic): as matérias giram pelo dia da semana e as estudadas ontem (avoid) ficam para depois. */
    function build({ date, blocks = [], subjects = [], carried = [], generic = true, isDone, avoid = [] }) {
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
            // Bloco sem matéria (ex.: revisões + questões misturadas) entra com o nome do bloco.
            if (!subject) { if (!block.subjectId && block.label && items.length < MAX_ITEMS) items.push({ id: `${date}-${items.length}-livre-${block.id}`, subjectId: '', topicId: '', nome: block.label, tipo: ['questoes', 'revisao'].includes(block.type) ? block.type : 'revisao', min: Number(block.duration) || 50, inicio: block.start || '', blockId: block.id, estado: block.status === 'completed' ? 'feito' : 'pendente' }); continue; }
            const named = (subject.topicos || []).find(t => key(t.nome) === key(block.topic) && !isDone(t));
            const again = items.find(i => String(i.subjectId) === String(subject.id) && !i.blockId);
            if (again && block.status !== 'completed') { again.blockId = block.id; again.inicio = block.start; again.min = Number(block.duration) || again.min; continue; }
            add(subject, named || next(subject), { min: Number(block.duration) || 50, inicio: block.start || '', blockId: block.id, ...(block.status === 'completed' ? { estado: 'feito' } : {}), tipo: ['questoes', 'revisao'].includes(block.type) ? block.type : 'teoria' });
        }
        if (!blocks.length && generic) {
            for (const subject of rotation(date, subjects.filter(s => next(s)), avoid)) if (items.length < 3 && !items.some(i => String(i.subjectId) === String(subject.id))) add(subject, next(subject));
        }
        return { id: date, itens: items };
    }
    /* Ordem das matérias num dia sem cronograma: começa num ponto diferente a cada dia da semana
       (segunda = 0, terça = 3, ...) e deixa por último as estudadas ontem. */
    function rotation(date, subjects, avoid = []) {
        if (!subjects.length) return [];
        const weekday = (new Date(`${date}T12:00:00`).getDay() + 6) % 7, start = (weekday * 3) % subjects.length;
        const turned = [...subjects.slice(start), ...subjects.slice(0, start)], skip = new Set(avoid.map(String));
        return [...turned.filter(s => !skip.has(String(s.id))), ...turned.filter(s => skip.has(String(s.id)))];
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
    // O Inep ainda não publicou o edital de 2027: datas previstas pelo padrão de 2026.
    const ENEM = Object.freeze({ ano: 2027, dia1: '2027-11-07', dia2: '2027-11-14' });
    const clockAdd = (time, minutes) => { const [h, m] = String(time).split(':').map(Number), t = h * 60 + m + (Number(minutes) || 0); return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
    const add = (iso, days) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
    /* Tempo por dia, dividido pelas matérias. */
    function week(entries, dates) {
        return dates.map(date => {
            const parts = {};
            for (const e of entries) if (e.date === date && e.seconds > 0) parts[e.subject || ''] = (parts[e.subject || ''] || 0) + e.seconds;
            return { date, seconds: Object.values(parts).reduce((a, b) => a + b, 0), parts: Object.entries(parts).map(([subject, seconds]) => ({ subject, seconds })).sort((a, b) => b.seconds - a.seconds) };
        });
    }
    /* Uma frase por dia, só com fatos dos registros. */
    function insight({ today, history = [], faint = null, won = 0, ahead = null }) {
        const out = [], yesterday = add(today, -1), topics = {};
        for (const h of history) if (h.date === yesterday && h.questions > 0 && h.name) { const t = topics[h.name] ||= { q: 0, h: 0 }; t.q += h.questions; t.h += h.hits; }
        const best = Object.entries(topics).filter(([, t]) => t.q >= 5).map(([name, t]) => ({ name, pct: Math.round(t.h / t.q * 100) })).sort((a, b) => b.pct - a.pct)[0];
        if (best?.pct >= 70) out.push({ text: `Ontem você acertou ${best.pct}% em ${best.name}` });
        if (faint && faint.value < 45) out.push({ text: `${faint.name} está esfriando: revise hoje`, subjectId: faint.subjectId, topicId: faint.topicId });
        const monday = add(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7)), sum = (from, to) => history.filter(h => h.date >= from && h.date <= to).reduce((n, h) => n + h.seconds, 0);
        const now = sum(monday, yesterday), before = sum(add(monday, -7), add(yesterday, -7)), diff = Math.round((now - before) / 3600);
        if (now && before && diff >= 1) out.push({ text: `Você está ${diff} h à frente da semana passada` });
        if (won) out.push({ text: `Você superou ${won} ${won === 1 ? 'erro' : 'erros'} nos últimos 7 dias` });
        if (ahead) out.push({ text: `Você está ${ahead.extra} ${ahead.extra === 1 ? 'conteúdo' : 'conteúdos'} à frente em ${ahead.name}` });
        return out.length ? out[Math.floor(Date.parse(`${today}T12:00:00Z`) / 86400000) % out.length] : null;
    }
    return { build, rotation, done, pending, summary, week, insight, clockAdd, ENEM, MAX_ITEMS };
});
