/* Cronograma: modo Flexível (blocos com duração, sem horário) e atividades do dia a dia. Sem tela.
   studySchedule.mode = 'horario' | 'flexivel' (trocar de modo não apaga nada: cada modo guarda o seu).
   studySchedule.flex = { metas: { [subjectId]: minutos }, seeded, weeks: { [segunda]: { key, days: { 1..7: [item] } } } }
   Item: { id, kind: 'materia' | 'atividade', subjectId | atividade, duration (min), done (só atividade), vemDe (dia de origem) }
   studySchedule.atividades = atividades criadas pelo usuário: [{ id, nome, icone, cor }]
   Atividades nunca contam como estudo: não entram em metas, tempo estudado nem no Foguinho. */
(function (root, factory) {
    const api = factory(root.KingCronogramaCore || (typeof require === 'function' ? require('./cronograma-core.js') : null));
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.KingFlexCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, C => {
    const MODES = { horario: 'Com horário', flexivel: 'Flexível' };
    // Ícones 3D do Fluent Emoji (MIT) em assets/icones; cores suaves.
    const ATIVIDADES = Object.freeze([
        ['academia', 'Academia', 'flexed-biceps', '#e07a5f'], ['casa', 'Tarefas de casa', 'broom', '#c9a227'], ['escola', 'Escola', 'school', '#5b8def'],
        ['refeicao', 'Refeição', 'fork-and-knife-with-plate', '#e9a03b'], ['descanso', 'Descanso', 'couch-and-lamp', '#8fae7b'], ['sono', 'Sono', 'bed', '#7b83c9'],
        ['banho', 'Banho', 'shower', '#4fb3c8'], ['transporte', 'Transporte', 'bus', '#d08c4f'], ['leitura', 'Leitura livre', 'open-book', '#a57fc9'],
        ['lazer', 'Lazer', 'video-game', '#d36fa0'], ['igreja', 'Igreja', 'church', '#9a8a78'], ['compromisso', 'Compromisso', 'spiral-calendar', '#6f9fb0'],
    ].map(([id, nome, icone, cor]) => Object.freeze({ id, nome, icone, cor })));
    // Galeria para atividades próprias: arquivo em assets/icones + palavras em português para a busca.
    const GALERIA = Object.freeze([
        ['flexed-biceps', 'academia treino musculação força'], ['running-shoe', 'corrida correr tênis caminhada'], ['person-swimming', 'natação nadar piscina'],
        ['goggles', 'natação óculos piscina'], ['bicycle', 'bicicleta pedalar ciclismo'], ['person-in-lotus-position', 'yoga meditação respirar'], ['footprints', 'caminhada andar passeio'],
        ['soccer-ball', 'futebol bola jogo'], ['basketball', 'basquete bola'], ['volleyball', 'vôlei volei bola'], ['tennis', 'tênis raquete'], ['ping-pong', 'ping pong tênis de mesa'],
        ['skateboard', 'skate'], ['bowling', 'boliche'], ['trophy', 'competição campeonato prêmio'],
        ['broom', 'faxina limpeza vassoura casa arrumar'], ['sponge', 'lavar louça limpeza esponja'], ['basket', 'roupa lavanderia cesto'], ['soap', 'sabonete lavar'],
        ['house', 'casa lar'], ['potted-plant', 'planta jardim regar'], ['shopping-cart', 'mercado compras supermercado'], ['shopping-bags', 'compras loja shopping'],
        ['fork-and-knife-with-plate', 'refeição almoço jantar comida'], ['woman-cook', 'cozinhar cozinha comida'], ['hamburger', 'lanche hambúrguer'], ['green-salad', 'salada dieta comida'],
        ['pizza', 'pizza comida'], ['hot-beverage', 'café chá manhã'], ['cup-with-straw', 'suco bebida água'], ['ice-cream', 'sorvete doce'], ['birthday-cake', 'aniversário bolo festa'],
        ['bed', 'sono dormir cama'], ['zzz', 'sono dormir cochilo soneca'], ['couch-and-lamp', 'descanso sofá relaxar'], ['shower', 'banho chuveiro'], ['bathtub', 'banho banheira'],
        ['toothbrush', 'escovar dentes higiene'], ['alarm-clock', 'acordar despertador'], ['sun', 'manhã sol dia'], ['crescent-moon', 'noite lua'],
        ['bus', 'transporte ônibus'], ['automobile', 'carro transporte carona'], ['locomotive', 'trem metrô transporte'], ['airplane', 'viagem avião'],
        ['school', 'escola aula colégio'], ['open-book', 'leitura livro ler'], ['books', 'livros biblioteca estudo'], ['memo', 'anotar lista tarefa'], ['pen', 'escrever caneta'],
        ['laptop', 'computador notebook trabalho'], ['mobile-phone', 'celular telefone'], ['telephone-receiver', 'ligação telefonema'], ['briefcase', 'trabalho emprego estágio'],
        ['handshake', 'reunião encontro'], ['spiral-calendar', 'compromisso agenda evento'], ['bell', 'lembrete aviso'], ['round-pushpin', 'compromisso lugar'],
        ['church', 'igreja missa culto'], ['folded-hands', 'oração rezar fé'],
        ['video-game', 'lazer videogame jogo game'], ['game-die', 'jogo tabuleiro dado'], ['television', 'tv televisão série'], ['popcorn', 'filme cinema pipoca'],
        ['clapper-board', 'filme cinema vídeo'], ['musical-notes', 'música cantar'], ['headphone', 'música fone podcast'], ['guitar', 'violão guitarra música'], ['drum', 'bateria tambor música'],
        ['microphone', 'cantar karaokê microfone'], ['paintbrush', 'pintar desenho arte'], ['artist-palette', 'arte pintura desenho'], ['camera', 'foto fotografia'],
        ['party-popper', 'festa comemoração lazer'], ['beach-with-umbrella', 'praia férias'], ['tent', 'acampar camping'], ['fishing-pole', 'pescar pesca'], ['palm-tree', 'férias praia'],
        ['dog-face', 'cachorro pet passear'], ['cat-face', 'gato pet'], ['teddy-bear', 'criança cuidar irmão'], ['baby-bottle', 'bebê cuidar'],
        ['pill', 'remédio medicamento'], ['hospital', 'médico consulta hospital'], ['tooth', 'dentista dente'], ['stopwatch', 'tempo cronômetro'], ['star', 'outro especial'], ['sparkles', 'outro especial'],
    ].map(([icone, palavras]) => Object.freeze({ icone, palavras })));
    const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const buscarIcones = termo => { const t = semAcento(termo); return t ? GALERIA.filter(g => semAcento(g.palavras).includes(t) || g.icone.includes(t)) : GALERIA; };
    const CORES = ['#e07a5f', '#e9a03b', '#c9a227', '#8fae7b', '#4fb3c8', '#5b8def', '#7b83c9', '#a57fc9', '#d36fa0', '#9a8a78'];
    // Estudo por dia no "Distribuir pela semana": até 5 h de segunda a sexta, 3 h no sábado, domingo livre.
    const LIMITES = Object.freeze({ 1: 300, 2: 300, 3: 300, 4: 300, 5: 300, 6: 180, 7: 0 });
    const PEDACO = 150, PASSO = 15;
    let seq = 0;
    const uid = prefix => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const today0 = () => C.iso(new Date());
    const days = () => [1, 2, 3, 4, 5, 6, 7];
    const round = min => Math.max(PASSO, Math.round(Number(min || 0) / PASSO) * PASSO);

    /* ---------- atividades ---------- */
    const lista = schedule => [...ATIVIDADES, ...(Array.isArray(schedule?.atividades) ? schedule.atividades : [])];
    const atividade = (schedule, id) => lista(schedule).find(a => a.id === String(id)) || null;
    const isAtividade = block => Boolean(block && (block.kind === 'atividade' || block.atividade));
    function criarAtividade(schedule, { nome, icone, cor }) {
        const limpo = String(nome || '').trim().slice(0, 30);
        if (!limpo) return { ok: false, message: 'Dê um nome à atividade.' };
        const nova = { id: uid('a'), nome: limpo, icone: /^[a-z0-9-]+$/.test(String(icone || '')) ? icone : 'star', cor: /^#[0-9a-f]{6}$/i.test(String(cor || '')) ? cor : CORES[lista(schedule).length % CORES.length] };
        (schedule.atividades ||= []).push(nova);
        return { ok: true, atividade: nova };
    }

    /* ---------- modo e metas ---------- */
    // Meta de cada matéria = minutos dela na semana-modelo (só blocos de matéria).
    function metasDoModelo(template = []) {
        const metas = {};
        for (const b of template) if (!isAtividade(b) && b.subjectId !== '' && b.subjectId != null) metas[b.subjectId] = (metas[b.subjectId] || 0) + Number(b.duration || 0);
        return metas;
    }
    function ensure(schedule) {
        if (!schedule || typeof schedule !== 'object') return schedule;
        if (!MODES[schedule.mode]) schedule.mode = 'horario';
        const flex = schedule.flex && typeof schedule.flex === 'object' ? schedule.flex : (schedule.flex = {});
        if (!flex.metas || typeof flex.metas !== 'object') flex.metas = {};
        if (!flex.weeks || typeof flex.weeks !== 'object') flex.weeks = {};
        if (!flex.seeded && (schedule.template?.blocks || []).length) { flex.metas = { ...metasDoModelo(schedule.template.blocks), ...flex.metas }; flex.seeded = true; }
        return schedule;
    }
    function setMode(schedule, mode) {
        if (!MODES[mode]) return { ok: false, message: 'Modo desconhecido.' };
        ensure(schedule).mode = mode;
        return { ok: true };
    }
    function setMeta(schedule, subjectId, minutes) {
        const min = Math.round(Number(minutes));
        if (!Number.isFinite(min) || min < 0 || min > 1800) return { ok: false, message: 'A meta vai até 30 h por semana.' };
        const metas = ensure(schedule).flex.metas;
        if (min) metas[subjectId] = min; else delete metas[subjectId];
        return { ok: true };
    }

    /* ---------- distribuir pela semana ---------- */
    /* metas: { subjectId: minutos }, capacidade: { dia: minutos livres para estudo }, ocupados: { dia: [subjectId] }.
       Divide cada meta em pedaços de até 2h30, sempre no dia com mais espaço que ainda não tem a matéria.
       Devolve { dias: { dia: [{ subjectId, duration }] }, sobra: { subjectId: minutos que não couberam } }. */
    function distribuir(metas, capacidade = LIMITES, ocupados = {}) {
        const livre = {}, dias = {}, sobra = {};
        for (const d of days()) { livre[d] = Math.max(0, Number(capacidade[d]) || 0); dias[d] = []; }
        const pedacos = [];
        const ordem = Object.entries(metas).filter(([, min]) => Number(min) > 0).map(([id, min]) => [id, round(min)]).sort((a, b) => b[1] - a[1]);
        for (const [id, min] of ordem) {
            const n = Math.ceil(min / PEDACO);
            let resto = min;
            for (let i = 0; i < n; i++) { const parte = i === n - 1 ? resto : Math.min(resto, round(min / n)); pedacos.push({ id, min: parte }); resto -= parte; }
        }
        // Maiores primeiro; entre iguais, alterna as matérias.
        pedacos.sort((a, b) => b.min - a.min);
        const tem = (d, id) => dias[d].some(p => String(p.subjectId) === String(id)) || (ocupados[d] || []).some(s => String(s) === String(id));
        while (pedacos.length) {
            const p = pedacos.shift();
            const abertos = days().filter(d => livre[d] >= PASSO * 2);
            if (!abertos.length) { sobra[p.id] = (sobra[p.id] || 0) + p.min; continue; }
            const melhor = list => list.sort((a, b) => livre[b] - livre[a] || a - b)[0];
            const d = melhor(abertos.filter(x => !tem(x, p.id))) || melhor(abertos);
            const cabe = Math.min(p.min, Math.floor(livre[d] / PASSO) * PASSO);
            const ja = dias[d].find(x => String(x.subjectId) === String(p.id));
            if (ja) ja.duration += cabe; else dias[d].push({ subjectId: subjectKey(p.id, metas), duration: cabe });
            livre[d] -= cabe;
            if (p.min - cabe > 0) pedacos.push({ id: p.id, min: p.min - cabe });
        }
        return { dias, sobra };
    }
    // As chaves de objeto viram texto; devolve o id original (número ou texto) quando der.
    const subjectKey = (id, metas) => (/^\d+$/.test(id) && metas[id] !== undefined ? Number(id) : id);

    /* ---------- semana flexível ---------- */
    const emptyWeek = key => ({ key, days: Object.fromEntries(days().map(d => [d, []])) });
    function fixWeek(w, key) {
        w.key = key; w.days ||= {};
        for (const d of days()) if (!Array.isArray(w.days[d])) w.days[d] = [];
        return w;
    }
    const studyItem = (subjectId, duration, extra = {}) => ({ id: uid('f'), kind: 'materia', subjectId, duration: Math.max(5, Math.round(Number(duration) || 0)), ...extra });
    const activityItem = (id, duration, extra = {}) => ({ id: uid('f'), kind: 'atividade', atividade: String(id), duration: Math.max(5, Math.round(Number(duration) || 0)), ...extra });
    /* Semana passada: fica como estava. Semana nova: as atividades repetem a última semana montada e
       as matérias são distribuídas pelas metas (na semana atual, de hoje em diante). */
    function week(schedule, weekKey, today = today0()) {
        const flex = ensure(schedule).flex;
        if (flex.weeks[weekKey]) return fixWeek(flex.weeks[weekKey], weekKey);
        if (weekKey < C.monday(today)) return emptyWeek(weekKey);
        const w = flex.weeks[weekKey] = emptyWeek(weekKey);
        const antes = Object.keys(flex.weeks).filter(k => k < weekKey).sort().pop();
        if (antes) for (const d of days()) for (const item of fixWeek(flex.weeks[antes], antes).days[d]) if (isAtividade(item)) w.days[d].push(activityItem(item.atividade, item.duration, item.label ? { label: item.label } : {}));
        rebuild(schedule, { weekKey, today, studied: {} });
        return w;
    }
    /* Refaz os blocos de matéria de hoje (ou do primeiro dia da semana) em diante; atividades ficam onde estão.
       studied: { dia: { subjectId: minutos } } já estudados nessa semana (descontados da meta). */
    function rebuild(schedule, { weekKey, today = today0(), studied = {}, limites } = {}) {
        const flex = ensure(schedule).flex, w = fixWeek(flex.weeks[weekKey] ||= emptyWeek(weekKey), weekKey);
        const from = weekKey === C.monday(today) ? C.dayOf(today) : weekKey < C.monday(today) ? 8 : 1;
        if (from > 7) return { ok: false, message: 'Semana passada: só para consulta.' };
        const resto = {};
        for (const [id, min] of Object.entries(flex.metas)) {
            let feito = 0;
            for (const d of days()) if (d < from) feito += Number(studied[d]?.[id]) || 0;
            if (min - feito > 0) resto[id] = min - feito;
        }
        const cap = {};
        for (const d of days()) cap[d] = d < from ? 0 : Number((limites || flex.limites || LIMITES)[d]) || 0;
        for (const d of days()) if (d >= from) w.days[d] = w.days[d].filter(isAtividade);
        const { dias, sobra } = distribuir(resto, cap);
        for (const d of days()) for (const p of dias[d]) w.days[d].push(studyItem(p.subjectId, p.duration));
        return { ok: true, sobra, from };
    }
    const find = (w, id) => { for (const d of days()) { const i = w.days[d].findIndex(x => String(x.id) === String(id)); if (i >= 0) return { day: d, index: i, item: w.days[d][i] }; } return null; };
    function add(schedule, { weekKey, day, item, index, today }) {
        const w = week(schedule, weekKey, today), d = Math.min(7, Math.max(1, Number(day) || 1));
        const fresh = isAtividade(item) ? activityItem(item.atividade, item.duration, item.label ? { label: String(item.label).slice(0, 30) } : {}) : studyItem(item.subjectId, item.duration);
        const at = Number.isInteger(index) ? Math.max(0, Math.min(index, w.days[d].length)) : w.days[d].length;
        w.days[d].splice(at, 0, fresh);
        return { ok: true, item: fresh };
    }
    function edit(schedule, { weekKey, id, changes = {}, today }) {
        const w = week(schedule, weekKey, today), hit = find(w, id);
        if (!hit) return { ok: false, message: 'Bloco não encontrado.' };
        const { item } = hit;
        if (changes.duration !== undefined) item.duration = Math.max(5, Math.min(16 * 60, Math.round(Number(changes.duration) || 0)));
        if (changes.subjectId !== undefined && !isAtividade(item)) item.subjectId = changes.subjectId;
        if (changes.atividade !== undefined && isAtividade(item)) item.atividade = String(changes.atividade);
        if (changes.label !== undefined) { if (changes.label) item.label = String(changes.label).slice(0, 30); else delete item.label; }
        if (changes.done !== undefined && isAtividade(item)) item.done = Boolean(changes.done);
        if (changes.day !== undefined && Number(changes.day) !== hit.day) return move(schedule, { weekKey, id, day: changes.day, today });
        return { ok: true, item };
    }
    // Arrastar: muda a ordem no dia ou passa para outro dia (index = posição final no dia de destino).
    function move(schedule, { weekKey, id, day, index, today }) {
        const w = week(schedule, weekKey, today), hit = find(w, id);
        if (!hit) return { ok: false, message: 'Bloco não encontrado.' };
        const d = Math.min(7, Math.max(1, Number(day) || hit.day));
        w.days[hit.day].splice(hit.index, 1);
        const at = Number.isInteger(index) ? Math.max(0, Math.min(index, w.days[d].length)) : w.days[d].length;
        w.days[d].splice(at, 0, hit.item);
        return { ok: true, item: hit.item };
    }
    function remove(schedule, { weekKey, id, today }) {
        const w = week(schedule, weekKey, today), hit = find(w, id);
        if (!hit) return { ok: false, message: 'Bloco não encontrado.' };
        w.days[hit.day].splice(hit.index, 1);
        return { ok: true };
    }

    /* ---------- progresso (o cronômetro desconta do bloco e da meta) ---------- */
    /* studied: { dia: { subjectId: minutos } } da semana. O tempo do dia vai para os blocos da matéria na ordem do dia;
       o que passar vira "a mais". Devolve por bloco { feito, falta, estado } e os totais da semana. */
    function progress(w, studied = {}, { today = today0(), metas = {} } = {}) {
        const itens = {}, extras = {}, semana = {};
        const hoje = w.key === C.monday(today) ? C.dayOf(today) : w.key < C.monday(today) ? 8 : 0;
        for (const d of days()) {
            const resto = {};
            for (const [id, min] of Object.entries(studied[d] || {})) { resto[id] = Number(min) || 0; semana[id] = (semana[id] || 0) + resto[id]; }
            for (const item of w.days[d] || []) {
                if (isAtividade(item)) { itens[item.id] = { feito: 0, falta: 0, estado: item.done ? 'feito' : d < hoje ? 'passou' : 'pendente' }; continue; }
                const k = String(item.subjectId), usado = Math.min(item.duration, resto[k] || 0);
                resto[k] = (resto[k] || 0) - usado;
                const falta = item.duration - usado;
                itens[item.id] = { feito: usado, falta, estado: falta <= 0 ? 'feito' : d < hoje ? 'faltou' : usado ? 'parcial' : 'pendente' };
            }
            const mais = Object.entries(resto).filter(([, min]) => min >= 1);
            if (mais.length) extras[d] = Object.fromEntries(mais.map(([id, min]) => [id, Math.round(min)]));
        }
        const metasOut = Object.fromEntries(Object.entries(metas).map(([id, meta]) => [id, { meta, feito: Math.round(semana[id] || 0) }]));
        return { itens, extras, semana, metas: metasOut };
    }
    // Minutos de estudo da semana por dia e matéria, a partir do histórico do cronômetro.
    function studiedFromHistory(history, subjects, weekKey, dateOf) {
        const out = {}, norm = s => String(s || '').trim().toLocaleLowerCase('pt-BR');
        for (const h of history || []) {
            const date = dateOf(h); if (!date) continue;
            const d = Math.round((C.fromIso(date) - C.fromIso(weekKey)) / 864e5) + 1;
            if (d < 1 || d > 7) continue;
            const s = (subjects || []).find(x => h.subjectId ? String(x.id) === String(h.subjectId) : norm(x.subject) === norm(h.materia));
            if (!s) continue;
            const day = out[d] ||= {};
            day[s.id] = (day[s.id] || 0) + Math.max(0, Number(h.tempoSegundos) || 0) / 60;
        }
        return out;
    }
    /* "Passar o que faltou para outro dia": o bloco fica com o que foi feito e o resto vira bloco novo
       no próximo dia de estudo com espaço (de hoje em diante; domingo só se não houver outro). */
    function carry(schedule, { weekKey, id, falta, toDay, today = today0() }) {
        const w = week(schedule, weekKey, today), hit = find(w, id);
        if (!hit || isAtividade(hit.item)) return { ok: false, message: 'Bloco não encontrado.' };
        const resto = Math.round(Number(falta) || 0);
        if (resto < 5) return { ok: false, message: 'Não falta nada nesse bloco.' };
        const base = Math.max(hit.day + 1, weekKey === C.monday(today) ? C.dayOf(today) : 1);
        const planejado = d => w.days[d].filter(x => !isAtividade(x)).reduce((n, x) => n + x.duration, 0);
        // Sem dia com espaço: vai para o dia menos cheio (de hoje até sábado).
        const livres = [1, 2, 3, 4, 5, 6].filter(d => d >= base);
        const alvo = toDay || livres.find(d => planejado(d) + resto <= (LIMITES[d] || 0)) || livres.sort((x, y) => (planejado(x) - LIMITES[x]) - (planejado(y) - LIMITES[y]) || x - y)[0] || null;
        let destino = weekKey, dia = alvo;
        if (!dia) { destino = C.addDays(weekKey, 7); dia = 1; }
        const feito = hit.item.duration - resto;
        if (feito >= 5) hit.item.duration = feito; else w.days[hit.day].splice(hit.index, 1);
        const novo = studyItem(hit.item.subjectId, resto, { vemDe: C.dateOf(weekKey, hit.day) });
        week(schedule, destino, today).days[dia].push(novo);
        return { ok: true, item: novo, weekKey: destino, day: dia };
    }

    /* ---------- leitura para outras telas ---------- */
    // Blocos do dia no formato do cronograma com horário (sem start), para a tela Hoje.
    function dayBlocks(schedule, date, studiedWeek = {}, today = today0()) {
        const key = C.monday(date), w = week(schedule, key, today), d = C.dayOf(date), p = progress(w, studiedWeek, { today });
        return (w.days[d] || []).map(item => ({ id: item.id, day: d, start: '', duration: item.duration, subjectId: isAtividade(item) ? '' : item.subjectId, atividade: item.atividade, kind: item.kind,
            type: 'teoria', flex: true, label: item.label, status: p.itens[item.id]?.estado === 'feito' ? 'completed' : 'pending', feito: p.itens[item.id]?.feito || 0 }));
    }
    const plannedBySubject = w => { const out = {}; for (const d of days()) for (const x of w.days[d] || []) if (!isAtividade(x)) out[x.subjectId] = (out[x.subjectId] || 0) + x.duration; return out; };

    return { MODES, ATIVIDADES, GALERIA, buscarIcones, CORES, LIMITES, lista, atividade, isAtividade, criarAtividade, metasDoModelo, ensure, setMode, setMeta, distribuir,
        week, rebuild, add, edit, move, remove, progress, studiedFromHistory, carry, dayBlocks, plannedBySubject };
});
