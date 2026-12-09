/* Árvore matéria → conteúdo → assunto: leitura do checklist, migração, tempos, situação e portão dos 70%.
   O conteúdo guarda só o que o aluno mudou; nomes, ícones e bancos vêm de checklist-data.js. */
(function (root, factory) { const api = factory(root); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingChecklistCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, root => {
    const key = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim();
    const GATE = 70, MIN_QUESTIONS = 5, VERSION = 3;
    const TYPES = { teoria: 'Teoria', questoes: 'Questões', revisao: 'Revisão' };
    const STATUS = { pendente: 'Pendente', estudo: 'Em estudo', concluido: 'Concluído', dominado: 'Dominado' };
    /* id, nome, cor, área, nomes que entram nesta matéria */
    const SUBJECTS = [
        ['matematica', 'Matemática', '#1d5fd1', 'matematica', /matem|algebra|geometria/], ['fisica', 'Física', '#ee4130', 'natureza', /^fisica/],
        ['quimica', 'Química', '#7b3fd1', 'natureza', /quimica/], ['biologia', 'Biologia', '#1f9d4d', 'natureza', /biolog/],
        ['historia', 'História', '#bf7a1c', 'humanas', /histor/], ['geografia', 'Geografia', '#e0437d', 'humanas', /geogra/],
        // Filosofia e Sociologia viraram uma matéria só (dez/2026); os conteúdos de cada uma continuam com o próprio código.
        ['filosofia', 'Filo/Socio', '#ee7a1a', 'humanas', /filoso|sociol|filo\/socio/],
        ['linguagens', 'Linguagens', '#f2b705', 'linguagens', /lingua|portugues|literat|gramat|ingles|espanhol|^artes?$|interpreta|educacao fisica/], ['redacao', 'Redação', '#9a45c9', 'linguagens', /redac/]
    ];
    function subjectKey(name) {
        const text = key(name);
        if (/educacao fisica/.test(text)) return 'linguagens';
        return SUBJECTS.find(entry => entry[4].test(text))?.[0] || '';
    }
    const hash = text => { let x = 5381; for (const c of key(text)) x = (x * 33 ^ c.codePointAt(0)) >>> 0; return x.toString(36); };

    function parse(text) {
        const subjects = []; let subject = null;
        for (const raw of String(text || '').split(/\r?\n/)) {
            const line = raw.trim();
            if (!line) continue;
            if (line.startsWith('#')) {
                const name = line.replace(/^#+/, '').trim(), sameKey = subjectKey(name);
                // Dois títulos da mesma matéria (Filosofia e Sociologia) entram juntos; cada um numera os próprios conteúdos.
                subject = subjects.find(entry => entry.key && entry.key === sameKey) || null;
                if (!subject) { subject = { name, contents: [], key: sameKey }; subjects.push(subject); }
                subject.prefix = key(name).replace(/[^a-z]/g, '').slice(0, 3); subject.counts ||= {};
                continue;
            }
            let [name, icon = '', banks = '', topics = ''] = line.split('|').map(part => part.trim());
            // "+ Nome": Extra ENEM. Numeração própria (x01, x02…) para não mudar o código dos conteúdos de sempre.
            const extra = name.startsWith('+');
            if (extra) name = name.slice(1).trim();
            if (!subject || !name) continue;
            const counter = extra ? (subject.extras ||= {}) : subject.counts;
            counter[subject.prefix] = (counter[subject.prefix] || 0) + 1;
            const base = `${subject.prefix}-${extra ? 'x' : ''}${String(counter[subject.prefix]).padStart(2, '0')}`;
            subject.contents.push({ base, name, icon, extra, banks: banks ? banks.split(',') : [], items: topics.split(';').map(part => part.trim()).filter(Boolean).map((item, i) => ({ id: `${base}.${i + 1}`, nome: item })) });
        }
        return subjects;
    }
    let cached = null, cachedText = null;
    function list() {
        if (cachedText !== root.KingChecklistText) { cachedText = root.KingChecklistText; cached = parse(cachedText); list.byBase = new Map(cached.flatMap(subject => subject.contents.map(content => [content.base, content]))); }
        return cached || [];
    }
    const base = topic => { list(); return topic?.base ? list.byBase?.get(topic.base) : null; };
    const icon = topic => base(topic)?.icon || '';
    // Extra ENEM: marcado no checklist com "+" (ou guardado no próprio conteúdo).
    const isExtra = topic => Boolean(base(topic)?.extra || topic?.extra === true);
    const banks = topic => base(topic)?.banks || topic?.bancos || [];
    /* Sessões e tempo mínimo vêm do site; aqui tudo é calculado na hora, nada é guardado. */
    const AUTO_MIN = 15;
    let source = () => ({ history: [], minutes: AUTO_MIN });
    const useSessions = fn => { source = fn; };
    const autoSeconds = () => { const n = Number(source().minutes); return (n >= 1 && n <= 240 ? n : AUTO_MIN) * 60; };
    /* Escolha do aluno: true, false ou nenhuma. Marcações antigas contam como feitas à mão. */
    function manual(item) {
        if (typeof item.marca === 'boolean') return item.marca;
        if (item.feito === true) return true;
        return item.feito === false && item.feitoEm === null ? false : null;
    }
    /* A escolha manual sempre vence; sem ela, vale o tempo somado das sessões. */
    function marked(topic, list) {
        const { history } = source(), limit = autoSeconds(), time = new Map();
        if (topic?.id !== undefined) for (const entry of history || []) {
            const seconds = Math.max(0, Number(entry?.tempoSegundos) || 0);
            if (!seconds || !entry.itemId || String(entry.topicId) !== String(topic.id)) continue;
            const row = time.get(String(entry.itemId)) || { seconds: 0, count: 0, whole: 0 };
            row.seconds += seconds; row.count++; row.whole = Math.max(row.whole || 0, Number(entry.trechoSegundos) || 0);
            time.set(String(entry.itemId), row);
        }
        return list.map(item => {
            const row = time.get(String(item.id)) || { seconds: 0, count: 0, whole: 0 }, choice = manual(item), enough = row.seconds >= limit || row.whole >= limit;
            return { ...item, feito: choice ?? enough, auto: choice === null && enough, tempo: row.seconds, sessoes: row.count };
        });
    }
    /* Estudo no conteúdo inteiro, sem escolher assunto. */
    const wholeSeconds = topic => topic?.id === undefined ? 0 : (source().history || []).reduce((n, entry) => n + (!entry.itemId && String(entry.topicId) === String(topic.id) ? Math.max(0, Number(entry.tempoSegundos) || 0) : 0), 0);
    /* Assuntos do conteúdo: os prontos, na ordem, mais os do aluno. */
    function items(topic) {
        const saved = topic?.itens || [], ready = base(topic)?.items || [], ids = new Set(ready.map(item => item.id));
        return marked(topic, [...ready.map(item => ({ ...item, ...saved.find(entry => entry.id === item.id), nome: item.nome, pronto: true })), ...saved.filter(item => !ids.has(item.id))]);
    }
    function setItem(topic, id, changes) {
        const item = items(topic).find(entry => entry.id === id);
        if (!item) return null;
        topic.itens = Array.isArray(topic.itens) ? topic.itens : [];
        let saved = topic.itens.find(entry => entry.id === id);
        if (!saved) { saved = { id, nome: item.nome }; topic.itens.push(saved); }
        return Object.assign(saved, changes);
    }

    /* Marca ou desmarca à mão. */
    const mark = (topic, id, on, now = Date.now()) => setItem(topic, id, { marca: Boolean(on), feito: Boolean(on), feitoEm: on ? now : null });

    /* ---------- migração ---------- */
    const DATA_FIELDS = ['notas', 'contexto', 'trilha', 'ficha', 'caderno', 'verificacao', 'verificacoes', 'desempenhoRecentes', 'nivelDominio', 'vezesEstudado', 'ultimoEstudoEm', 'questoes', 'acertos', 'erros', 'temaId', 'fraco'];
    const filled = value => Array.isArray(value) ? value.length > 0 : value && typeof value === 'object' ? Object.keys(value).length > 0 : Boolean(value);
    function walk(node, visit) { if (!node || typeof node !== 'object') return; if (!Array.isArray(node)) visit(node); for (const child of Object.values(node)) walk(child, visit); }
    function remap(data, subjects, topics) {
        if (!subjects.size && !topics.size) return;
        const names = new Map([...subjects.values()].map(entry => [key(entry.oldName), entry.newName]));
        const one = value => { const hit = subjects.get(String(value)); return hit ? typeof value === 'number' ? hit.id : String(hit.id) : value; };
        for (const [field, part] of Object.entries(data)) {
            if (field === 'cycleItems') continue;
            walk(part, node => {
                for (const name of ['subjectId', 'materiaId']) if (node[name] != null && subjects.has(String(node[name]))) node[name] = one(node[name]);
                for (const name of ['subjectIds', 'materiaIds']) if (Array.isArray(node[name])) node[name] = [...new Set(node[name].map(one))];
                for (const name of ['materia', 'subject']) if (typeof node[name] === 'string' && names.has(key(node[name]))) node[name] = names.get(key(node[name]));
                if (node.topicId != null && topics.has(String(node.topicId))) node.topicId = topics.get(String(node.topicId));
            });
        }
        for (const bag of [data.autopilot?.subjectWeights, data.subjectContentModules, data.studySchedule?.settings?.subjectWeights]) if (bag && typeof bag === 'object') for (const [old, entry] of subjects) {
            if (bag[old] === undefined || old === String(entry.id)) continue;
            if (Array.isArray(bag[old])) bag[entry.id] = [...(bag[entry.id] || []), ...bag[old]]; else bag[entry.id] ??= bag[old];
            delete bag[old];
        }
    }
    function keepItems(topic, content, oldSet) {
        const out = [];
        for (const item of topic.itens || []) {
            const same = content.items.find(entry => key(entry.nome) === key(item.nome));
            if (same) { if (item.feito || item.diagnostico || manual(item) !== null) out.push({ ...item, id: same.id, nome: same.nome }); }
            else if (item.feito || item.diagnostico || manual(item) !== null || !oldSet.has(hash(item.nome))) out.push(item);
        }
        return out;
    }
    /* Junta um conteúdo antigo no novo sem jogar nada fora. */
    function absorb(topic, old) {
        for (const field of ['questoes', 'acertos', 'erros', 'vezesEstudado']) if (old[field]) topic[field] = (Number(topic[field]) || 0) + Number(old[field]);
        for (const field of ['verificacoes', 'desempenhoRecentes']) if (old[field]?.length) topic[field] = [...(topic[field] || []), ...old[field]].sort((a, b) => (a.em || 0) - (b.em || 0)).slice(-40);
        topic.itens = [...(topic.itens || []), ...(old.itens || []).filter(item => !(topic.itens || []).some(entry => entry.id === item.id))];
        if (old.caderno?.paginas?.length) topic.caderno = { ...topic.caderno, paginas: [...(topic.caderno?.paginas || []), ...old.caderno.paginas] };
        const last = Math.max(Number(topic.ultimoEstudoEm) || 0, Number(old.ultimoEstudoEm) || 0);
        if (last) topic.ultimoEstudoEm = last;
        // Dois conteúdos viraram um: fica em estudo; aprovado só se o principal já estava.
        if (old.nivelDominio || old.concluido) topic.nivelDominio = Math.max(Number(topic.nivelDominio) || 0, 1);
        const rest = {};
        for (const field of ['notas', 'contexto', 'trilha', 'ficha', 'verificacao', 'temaId']) if (filled(old[field])) { if (!filled(topic[field]) && ['notas', 'contexto', 'trilha', 'ficha'].includes(field)) topic[field] = old[field]; else rest[field] = old[field]; }
        if (Object.keys(rest).length || old.nivelDominio) topic.anteriores = [...(topic.anteriores || []), { nome: old.nome, nivelDominio: old.nivelDominio || 0, ...rest }];
    }
    /* Deixa a conta com as 10 matérias e os 167 conteúdos, levando para dentro deles tudo o que já existia. */
    function upgrade(data) {
        if (!data || !root.KingChecklistText || !Array.isArray(data.cycleItems)) return 0;
        const ready = list();
        const same = data.checklistVersion === VERSION && !data.cycleItems.some(item => !item.base && subjectKey(item.subject)) && ready.every(entry => { const subject = data.cycleItems.find(item => item.base === entry.key), bases = new Set((subject?.topicos || []).map(topic => topic.base)); return subject && entry.contents.every(content => bases.has(content.base)); });
        if (same) return 0;
        const aliases = new Map(), oldSet = new Set(String(root.KingChecklistOldSet || '').split(' '));
        for (const line of String(root.KingChecklistOld || '').split('\n')) { const match = /^(.*?)>(.*)=(.*)$/.exec(line.trim()); if (match) for (const old of match[3].split(';')) aliases.set(`${subjectKey(match[1])}|${key(old)}`, key(match[2])); }
        const outside = JSON.stringify({ ...data, cycleItems: undefined });
        const used = topic => DATA_FIELDS.some(field => filled(topic[field])) || topic.concluido || (topic.id && outside.includes(`"${topic.id}"`)) || (topic.itens || []).some(item => item.feito || item.diagnostico || manual(item) !== null);
        const subjectMap = new Map(), topicMap = new Map();
        ready.forEach((entry, index) => {
            const info = SUBJECTS.find(subject => subject[0] === entry.key);
            const valid = new Set(SUBJECTS.map(subject => subject[0]));
            const group = data.cycleItems.filter(item => item.base === entry.key || ((!item.base || !valid.has(item.base)) && subjectKey(item.subject) === entry.key));
            let subject = group.find(item => item.base === entry.key) || group.find(item => key(item.subject) === key(entry.name) || key(item.subject) === key(info[1])) || group[0];
            if (!subject) { subject = { id: 900001 + index, schedule: { icon: '●', priority: 2, weeklyBlocks: 0, consecutive: false }, targetMin: 0, executedMin: 0, temas: [], topicos: [], questoes: 0, acertos: 0, erros: 0 }; data.cycleItems.push(subject); }
            for (const other of group) {
                if (other !== subject || key(other.subject) !== key(info[1])) subjectMap.set(String(other.id), { id: subject.id, oldName: other.subject, newName: info[1] });
                if (other === subject) continue;
                subject.topicos = [...(subject.topicos || []), ...(other.topicos || [])]; subject.temas = [...(subject.temas || []), ...(other.temas || [])];
                for (const field of ['targetMin', 'executedMin', 'questoes', 'acertos', 'erros']) subject[field] = (Number(subject[field]) || 0) + (Number(other[field]) || 0);
                if (subject.schedule && other.schedule) subject.schedule.weeklyBlocks = (Number(subject.schedule.weeklyBlocks) || 0) + (Number(other.schedule.weeklyBlocks) || 0);
                data.cycleItems = data.cycleItems.filter(item => item !== other);
            }
            Object.assign(subject, { base: entry.key, subject: info[1], color: info[2], area: info[3] });
            const pool = (subject.topicos || []).filter(topic => topic && typeof topic === 'object'), taken = new Set(), result = [];
            for (const content of entry.contents) {
                const mine = pool.filter(topic => !taken.has(topic) && (topic.base === content.base || (!topic.base && (key(topic.nome) === key(content.name) || aliases.get(`${entry.key}|${key(topic.nome)}`) === key(content.name)))));
                mine.forEach(topic => taken.add(topic));
                const topic = mine.find(item => item.base) || mine.find(item => key(item.nome) === key(content.name) && used(item)) || mine.find(used) || { id: content.base, concluido: false };
                // Vários conteúdos antigos viraram este: a aprovação em um deles não vale para o todo.
                if (!topic.base && key(topic.nome) !== key(content.name) && [...aliases.values()].filter(name => name === key(content.name)).length > 1 && (topic.verificacao || level(topic) > 1)) {
                    topic.anteriores = [...(topic.anteriores || []), { nome: topic.nome, nivelDominio: level(topic), ...(topic.verificacao ? { verificacao: topic.verificacao } : {}) }];
                    topic.nivelDominio = 1; topic.concluido = false; delete topic.verificacao;
                }
                for (const old of mine) {
                    if (!old.base) old.itens = keepItems(old, content, oldSet);
                    if (old === topic) continue;
                    if (used(old) || old.itens?.length) absorb(topic, old);
                    if (old.id && String(old.id) !== String(topic.id)) topicMap.set(String(old.id), topic.id);
                }
                Object.assign(topic, { nome: content.name, base: content.base });
                delete topic.bancos;
                result.push(topic);
            }
            // O que é do aluno fica no fim; o pronto antigo, nunca usado, sai.
            subject.topicos = [...result, ...pool.filter(topic => !taken.has(topic) && (used(topic) || !oldSet.has(hash(topic.nome)) || (topic.itens || []).some(item => !oldSet.has(hash(item.nome)))))];
        });
        const order = new Map(ready.map((entry, i) => [entry.key, i]));
        data.cycleItems = [...data.cycleItems].sort((a, b) => (order.get(a.base) ?? 99) - (order.get(b.base) ?? 99));
        remap(data, subjectMap, topicMap);
        data.checklistVersion = VERSION;
        return 1;
    }

    /* ---------- situação ---------- */
    const level = topic => Math.max(0, Math.min(3, Number(topic?.nivelDominio) || (topic?.concluido ? 3 : 0)));
    const passed = topic => Number(topic?.verificacao?.pct) >= GATE;
    /* Em estudo: algum assunto marcado, ou o tempo mínimo estudado no conteúdo inteiro. */
    function status(topic) {
        if (level(topic) === 3) return 'dominado';
        if (passed(topic)) return 'concluido';
        return level(topic) > 1 || topic?.anteriores?.length || items(topic).some(item => item.feito) || wholeSeconds(topic) >= autoSeconds() ? 'estudo' : 'pendente';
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

    /* ---------- tempo e acerto ---------- */
    const typeOf = item => TYPES[item?.tipoEstudo] ? item.tipoEstudo : Number(item?.questoes) > 0 ? 'questoes' : 'teoria';
    function belongs(item, subject, topic) {
        if (item.topicId) return String(item.topicId) === String(topic.id);
        return key(item.materia) === key(subject.subject) && key(item.assunto) === key(topic.nome);
    }
    const ofSubject = (item, subject) => item.subjectId ? String(item.subjectId) === String(subject.id) : key(item.materia) === key(subject.subject);
    function sum(entries) {
        const out = { seconds: 0, types: { teoria: 0, questoes: 0, revisao: 0 }, questions: 0, hits: 0, pct: null };
        for (const item of entries) {
            const seconds = Math.max(0, Number(item.tempoSegundos) || 0);
            out.seconds += seconds; out.types[typeOf(item)] += seconds;
            out.questions += Math.max(0, Number(item.questoes) || 0); out.hits += Math.max(0, Number(item.acertos) || 0);
        }
        if (out.questions) out.pct = Math.round(out.hits / out.questions * 100);
        return out;
    }
    const stats = (history, subject, topic) => sum((history || []).filter(item => belongs(item, subject, topic)));
    const subjectStats = (history, subject) => sum((history || []).filter(item => ofSubject(item, subject)));
    const itemStats = (history, topic, itemId) => sum((history || []).filter(item => item.itemId === itemId && String(item.topicId) === String(topic.id)));
    const progress = subjects => (subjects || []).reduce((total, subject) => { const topics = (subject.topicos || []).filter(topic => !isExtra(topic)); return { done: total.done + topics.filter(done).length, total: total.total + topics.length }; }, { done: 0, total: 0 });
    const next = subject => (subject?.topicos || []).find(topic => !done(topic)) || null;
    /* Divide minutos inteiros sem perder o resto. */
    function split(total, count) {
        const minutes = Math.max(0, Math.floor(Number(total) || 0)), n = Math.max(1, Math.floor(count) || 1);
        return Array.from({ length: n }, (_, i) => Math.floor(minutes / n) + (i < minutes % n ? 1 : 0));
    }
    /* Vários assuntos (teoria, questões ou revisão): um trecho por assunto, com os segundos divididos igualmente (a soma fecha exata).
       marcados: [{ topicId, itemId }] (itemId vazio = o conteúdo inteiro), podem ser de conteúdos diferentes da mesma matéria.
       itens: formato antigo (só revisão, assuntos do mesmo conteúdo). Cada pedaço leva trechoSegundos (o trecho inteiro). */
    function splitReview(entry) {
        const { itens, marcados, ...base } = entry || {}, total = Math.floor(Number(base.seconds) || 0), seen = new Set();
        const old = base.tipoEstudo === 'revisao' ? (Array.isArray(itens) ? itens : []).map(String).filter(Boolean).map(itemId => ({ topicId: String(base.topicId || ''), itemId })) : [];
        const list = (Array.isArray(marcados) && marcados.length ? marcados.map(m => ({ topicId: String(m?.topicId || base.topicId || ''), itemId: String(m?.itemId || '') })) : old).filter(m => m.topicId && !seen.has(`${m.topicId}|${m.itemId}`) && seen.add(`${m.topicId}|${m.itemId}`));
        if (list.length < 2 || total < list.length * 5) return [{ ...base, ...(list[0] ? { topicId: list[0].topicId, itemId: list[0].itemId || base.itemId || '' } : {}) }];
        const grupo = base.grupo || `grupo-${base.id}`, each = Math.floor(total / list.length), extra = total - each * list.length;
        // Só o primeiro trecho fica ligado ao bloco do cronograma, levando o tempo inteiro para conferir se o bloco foi cumprido.
        return list.map((m, i) => ({ ...base, id: i ? `${base.id}-${i + 1}` : base.id, topicId: m.topicId, ...(m.topicId === String(base.topicId) ? {} : { topic: '' }), itemId: m.itemId, seconds: each + (i < extra ? 1 : 0), grupo, trecho: base.id, trechoSegundos: total, divididoEm: list.length, ...(i ? { scheduleBlockId: '', scheduleWeekKey: '' } : base.scheduleBlockId ? { blocoSegundos: total } : {}) }));
    }
    /* Modo foco: quanto tempo fora da aba conta como "saída" (abaixo disso, nem pergunta). */
    const SAIDA_MIN = 30;
    function saida(segundosFora) {
        const s = Math.max(0, Math.round(Number(segundosFora) || 0));
        return s < SAIDA_MIN ? null : { segundos: s, texto: s < 60 ? `${s} s` : `${Math.round(s / 60)} min` };
    }
    /* "Descontar do tempo": tira o tempo fora do que está contando (nunca fica negativo). */
    function descontar(atual, fora) {
        const agora = Math.max(0, Math.floor(Number(atual) || 0)), tira = Math.min(agora, Math.max(0, Math.round(Number(fora) || 0)));
        return { segundos: agora - tira, tirado: tira };
    }
    /* Análise: blocos com mais pensamentos anotados (e tempo fora do site), no período. */
    const dentro = (h, from, to, dateOf) => { const d = dateOf(h); return d >= from && d <= to; };
    function blocosDistraidos(history, { from, to, dateOf = h => h.dataISO, limit = 3 } = {}) {
        return (history || []).filter(h => (Number(h.distracoes) > 0 || Number(h.foraSegundos) > 0) && dentro(h, from, to, dateOf))
            .sort((a, b) => (Number(b.distracoes) || 0) - (Number(a.distracoes) || 0) || (Number(b.foraSegundos) || 0) - (Number(a.foraSegundos) || 0)).slice(0, limit);
    }
    function resumoFora(history, { from, to, dateOf = h => h.dataISO } = {}) {
        const lista = (history || []).filter(h => (Number(h.distracoes) > 0 || Number(h.foraSegundos) > 0) && dentro(h, from, to, dateOf));
        const soma = campo => lista.reduce((n, h) => n + Math.max(0, Number(h[campo]) || 0), 0);
        return { blocos: lista.length, distracoes: soma('distracoes'), fora: soma('foraSegundos'), descontado: soma('foraDescontado') };
    }
    /* Questões de um trecho dividido: acertos no total, repartidos igualmente (acerto nunca passa das questões). */
    function splitHits(questions, hits, count) {
        const q = split(questions, count), h = split(Math.min(hits, questions), count);
        return q.map((n, i) => ({ questoes: n, acertos: Math.min(n, h[i]) }));
    }
    /* Busca por conteúdo ou assunto: o que começa com o texto vem antes. */
    function search(subjects, text, limit = 30) {
        const query = key(text), out = [];
        if (!query) return out;
        const score = name => { const k = key(name); return k.startsWith(query) ? 0 : k.split(/[^a-z0-9]+/).some(word => word.startsWith(query)) ? 1 : k.includes(query) ? 2 : 9; };
        for (const subject of subjects || []) for (const topic of subject.topicos || []) {
            const own = score(topic.nome);
            if (own < 9) out.push({ subject, topic, item: null, score: own });
            for (const item of items(topic)) { const s = score(item.nome); if (s < 9) out.push({ subject, topic, item, score: s + .5 }); }
        }
        return out.sort((a, b) => a.score - b.score).slice(0, limit);
    }
    return { SAIDA_MIN, saida, descontar, blocosDistraidos, resumoFora, splitHits, isExtra, absorb, AUTO_MIN, useSessions, mark, GATE, MIN_QUESTIONS, VERSION, TYPES, STATUS, SUBJECTS, key, subjectKey, parse, list, base, icon, banks, items, setItem, upgrade, status, done, canMaster, level, verify, typeOf, belongs, ofSubject, sum, stats, subjectStats, itemStats, progress, next, split, splitReview, search };
});
