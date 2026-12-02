/* Matérias no formato de checklist: leitura do checklist, tempos, status e portão dos 70%. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingChecklistCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const key = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim();
    const GATE = 70, MIN_QUESTIONS = 5;
    const TYPES = { teoria: 'Teoria', questoes: 'Questões', revisao: 'Revisão' };
    const STATUS = { pendente: 'Pendente', estudo: 'Em estudo', concluido: 'Concluído', dominado: 'Dominado' };
    /* "# Matéria|área|cor", "Conteúdo @banco: t1; t2" e, no checklist colado, "- tópico" em linhas próprias. */
    function parse(text) {
        const subjects = []; let subject = null, content = null;
        for (const raw of String(text || '').split(/\r?\n/)) {
            const line = raw.trim();
            if (!line) continue;
            if (line.startsWith('#')) { const [name, area = '', color = ''] = line.replace(/^#+/, '').split('|').map(part => part.trim()); subject = name ? { name: name.slice(0, 50), area, color, contents: [] } : null; if (subject) subjects.push(subject); content = null; continue; }
            if (!subject) continue;
            const item = /^(?:[-•*–]|\[[ xX]?\]|☐)\s*(.+)$/.exec(line);
            if (item && content) { content.topics.push(item[1].trim().slice(0, 100)); continue; }
            const match = /^(.*?)(?:\s+@([\w.,]+))?(?::\s*(.*;.*|[^:]*))?$/.exec(item ? item[1] : line);
            let name = match[1], rest = match[3];
            // "Geometria espacial: prismas @x: a; b" — os dois-pontos do nome ficam no nome.
            if (!match[2] && line.includes('@')) { const at = /^(.*)\s+@([\w.,]+)(?::\s*(.*))?$/.exec(line); if (at) { name = at[1]; match[2] = at[2]; rest = at[3]; } }
            content = { name: name.trim().slice(0, 100), banks: match[2] ? match[2].split(',').filter(Boolean) : [], topics: String(rest || '').split(';').map(part => part.trim().slice(0, 100)).filter(Boolean) };
            if (content.name) subject.contents.push(content);
        }
        return subjects.filter(entry => entry.contents.length);
    }
    /* Junta sem apagar: cria o que falta e põe na ordem do checklist; o que é do aluno fica no fim. */
    function merge(cycleItems, list, makeId) {
        const added = { subjects: 0, contents: 0, topics: 0 };
        for (const entry of list) {
            let subject = cycleItems.find(item => key(item.subject) === key(entry.name));
            if (!subject) {
                subject = { id: makeId.number(), color: entry.color || '#1c7ed6', subject: entry.name, area: entry.area || '', schedule: { icon: '●', priority: 2, weeklyBlocks: 0, consecutive: false }, targetMin: 0, executedMin: 0, temas: [], topicos: [], questoes: 0, acertos: 0, erros: 0 };
                cycleItems.push(subject); added.subjects++;
            }
            subject.topicos = Array.isArray(subject.topicos) ? subject.topicos : [];
            const ordered = [];
            for (const content of entry.contents) {
                let topic = subject.topicos.find(item => key(item.nome) === key(content.name));
                if (!topic) { topic = { id: makeId('assunto'), nome: content.name, temaId: '', concluido: false }; added.contents++; }
                topic.itens = Array.isArray(topic.itens) ? topic.itens : [];
                for (const name of content.topics) if (!topic.itens.some(item => key(item.nome) === key(name))) { topic.itens.push({ id: makeId('topico'), nome: name, feito: false }); added.topics++; }
                if (content.banks.length && !topic.bancos?.length) topic.bancos = content.banks;
                if (!ordered.includes(topic)) ordered.push(topic);
            }
            subject.topicos = [...ordered, ...subject.topicos.filter(item => !ordered.includes(item))];
        }
        return added;
    }
    const level = topic => Math.max(0, Math.min(3, Number(topic?.nivelDominio) || (topic?.concluido ? 3 : 0)));
    const passed = topic => Number(topic?.verificacao?.pct) >= GATE;
    function status(topic, studied = false) {
        if (level(topic) === 3) return 'dominado';
        if (passed(topic)) return 'concluido';
        return studied || level(topic) > 0 || Number(topic?.vezesEstudado) > 0 || (topic?.itens || []).some(item => item.feito) ? 'estudo' : 'pendente';
    }
    const done = topic => ['concluido', 'dominado'].includes(status(topic));
    const canMaster = topic => passed(topic) || level(topic) === 3;
    /* Guarda a verificação; a aprovada (≥70%, com pelo menos 5 questões) nunca é perdida. */
    function verify(topic, questions, hits, now = Date.now()) {
        const total = Math.floor(Number(questions) || 0), right = Math.floor(Number(hits) || 0);
        if (total < MIN_QUESTIONS || right < 0 || right > total) return null;
        const entry = { pct: Math.round(right / total * 100), questoes: total, acertos: right, em: now };
        const first = !done(topic) && right / total * 100 >= GATE;
        topic.verificacoes = [...(topic.verificacoes || []), entry].slice(-10);
        if (right / total * 100 >= GATE) {
            if (!passed(topic) || entry.pct >= topic.verificacao.pct) topic.verificacao = { ...entry, primeiraEm: topic.verificacao?.primeiraEm || now };
            topic.nivelDominio = Math.max(2, level(topic));
            topic.concluido = topic.nivelDominio === 3;
        }
        return { ...entry, approved: right / total * 100 >= GATE, first };
    }
    const typeOf = item => TYPES[item?.tipoEstudo] ? item.tipoEstudo : Number(item?.questoes) > 0 ? 'questoes' : 'teoria';
    function belongs(item, subject, topic) {
        if (item.topicId) return String(item.topicId) === String(topic.id);
        return key(item.materia) === key(subject.subject) && key(item.assunto) === key(topic.nome);
    }
    function stats(history, subject, topic) {
        const out = { seconds: 0, types: { teoria: 0, questoes: 0, revisao: 0 }, questions: 0, hits: 0, pct: null };
        for (const item of history || []) {
            if (!belongs(item, subject, topic)) continue;
            const seconds = Math.max(0, Number(item.tempoSegundos) || 0);
            out.seconds += seconds; out.types[typeOf(item)] += seconds;
            out.questions += Math.max(0, Number(item.questoes) || 0); out.hits += Math.max(0, Number(item.acertos) || 0);
        }
        if (out.questions) out.pct = Math.round(out.hits / out.questions * 100);
        return out;
    }
    const progress = subjects => (subjects || []).reduce((sum, subject) => { const topics = subject.topicos || []; return { done: sum.done + topics.filter(done).length, total: sum.total + topics.length }; }, { done: 0, total: 0 });
    const next = subject => (subject?.topicos || []).find(topic => !done(topic)) || null;
    /* Divide minutos inteiros sem perder o resto. */
    function split(total, count) {
        const minutes = Math.max(0, Math.floor(Number(total) || 0)), n = Math.max(1, Math.floor(count) || 1);
        return Array.from({ length: n }, (_, i) => Math.floor(minutes / n) + (i < minutes % n ? 1 : 0));
    }
    return { GATE, MIN_QUESTIONS, TYPES, STATUS, key, parse, merge, status, done, canMaster, verify, typeOf, belongs, stats, progress, next, split };
});
