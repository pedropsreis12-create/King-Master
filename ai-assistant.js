/* IA do QG: Gemini interpreta a conversa e estas funções executam ações seguras no King Master. */
const estadoIaQg = { pendente: null, desfazer: null, ouvindo: false, geminiAtivo: false, processando: false, controller: null, rascunho: null };
const LIMITE_RESPOSTA_IA = 16000;
const novoIdAssuntoIa = () => window.KingTopicCore?.makeId('assunto') || `assunto-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const CORES_IA = {
    azul: ['#007aff', '0, 122, 255'], verde: ['#34c759', '52, 199, 89'],
    laranja: ['#ff9500', '255, 149, 0'], roxo: ['#af52de', '175, 82, 222'],
    vermelho: ['#ff3b30', '255, 59, 48'], amarelo: ['#f4c542', '244, 197, 66'],
    rosa: ['#ff4f9a', '255, 79, 154'], ciano: ['#18b9c9', '24, 185, 201']
};

const ROTAS_IA = {
    painel: 'dashboard', inicio: 'dashboard', cronometro: 'dashboard',
    materias: 'planejamento', materia: 'planejamento', hub: 'planejamento',
    agenda: 'agendamento', agendamento: 'agendamento', calendario: 'agendamento',
    revisoes: 'revisoes', revisao: 'revisoes', flashcards: 'flashcards', cartoes: 'flashcards',
    simulados: 'simulados', simulado: 'simulados',
    redacoes: 'redacao', redacao: 'redacao', historico: 'historico', perfil: 'perfil',
    cronograma: 'cronograma', semana: 'cronograma', habitos: 'cronograma'
};

function normalizarIa(texto = '') {
    return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim();
}

function limparTextoIa(texto = '', limite = 100) {
    return String(texto).replace(/[<>{}\[\]]/g, '').replace(/^\s*["“”']|["“”']\s*$/g, '').replace(/[.!?]+$/g, '').replace(/\s+/g, ' ').trim().slice(0, limite);
}

function garantirMemoriaIa() {
    if (!Array.isArray(appData.aiConversation)) appData.aiConversation = [];
    const anterior = appData.aiConversation.length;
    const dias = [1, 7, 30].includes(Number(appData.aiSettings?.retentionDays)) ? Number(appData.aiSettings.retentionDays) : 7;
    const limite = Date.now() - dias * 86400000;
    appData.aiConversation = appData.aiConversation.filter(item => item && ['user', 'assistant'].includes(item.role) && typeof item.text === 'string' && (!Number(item.timestamp) || Number(item.timestamp) >= limite)).slice(-24);
    return appData.aiConversation.length !== anterior;
}

function horarioMensagemIa(timestamp) {
    return new Date(timestamp || Date.now()).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function adicionarTextoFormatadoIa(container, texto) {
    // Só há três marcas inline permitidas. HTML, URLs e atributos nunca são interpretados.
    const marcas = /`([^`\n]+)`|\*\*([^\n]+?)\*\*|__([^\n]+?)__/g;
    let inicio = 0;
    for (const trecho of texto.matchAll(marcas)) {
        if (trecho.index > inicio) container.appendChild(document.createTextNode(texto.slice(inicio, trecho.index)));
        const elemento = document.createElement(trecho[1] !== undefined ? 'code' : 'strong');
        elemento.textContent = trecho[1] ?? trecho[2] ?? trecho[3];
        container.appendChild(elemento);
        inicio = trecho.index + trecho[0].length;
    }
    if (inicio < texto.length) container.appendChild(document.createTextNode(texto.slice(inicio)));
}

function renderizarConteudoIa(container, texto) {
    const blocos = [];
    let paragrafo = [];
    let lista = null;
    let codigo = null;
    const concluirParagrafo = () => {
        if (!paragrafo.length) return;
        const elemento = document.createElement('p');
        adicionarTextoFormatadoIa(elemento, paragrafo.join('\n'));
        blocos.push(elemento);
        paragrafo = [];
    };
    const concluirCodigo = () => {
        const pre = document.createElement('pre');
        const conteudo = document.createElement('code');
        conteudo.textContent = codigo.join('\n');
        pre.appendChild(conteudo);
        blocos.push(pre);
        codigo = null;
    };
    for (const linha of String(texto).slice(0, LIMITE_RESPOSTA_IA).replace(/\r\n?/g, '\n').split('\n')) {
        if (/^\s*```/.test(linha)) {
            concluirParagrafo(); lista = null;
            if (codigo !== null) concluirCodigo();
            else codigo = [];
            continue;
        }
        if (codigo !== null) { codigo.push(linha); continue; }
        if (!linha.trim()) { concluirParagrafo(); lista = null; continue; }
        const titulo = linha.match(/^\s{0,3}#{1,6}\s+(.+?)(?:\s+#+)?$/);
        if (titulo) {
            concluirParagrafo(); lista = null;
            const elemento = document.createElement('h4');
            adicionarTextoFormatadoIa(elemento, titulo[1]);
            blocos.push(elemento);
            continue;
        }
        const item = linha.match(/^\s*(?:([-+*•])\s+|(\d{1,3})[.)]\s+)(.+)$/);
        if (item) {
            concluirParagrafo();
            const tipo = item[2] ? 'ol' : 'ul';
            if (!lista || lista.tagName.toLowerCase() !== tipo) {
                lista = document.createElement(tipo);
                if (tipo === 'ol' && Number(item[2]) > 1) lista.start = Number(item[2]);
                blocos.push(lista);
            }
            const elemento = document.createElement('li');
            adicionarTextoFormatadoIa(elemento, item[3]);
            lista.appendChild(elemento);
            continue;
        }
        lista = null;
        paragrafo.push(linha);
    }
    concluirParagrafo();
    if (codigo !== null) concluirCodigo();
    container.replaceChildren(...blocos);
}

function criarMensagemVisualIa(role, text, timestamp, acaoDisponivel = '') {
    const artigo = document.createElement('article');
    artigo.className = `ai-qg-message ${role}`;
    const conteudo = document.createElement(role === 'assistant' ? 'div' : 'p');
    if (role === 'assistant') {
        conteudo.className = 'ai-qg-message-copy';
        renderizarConteudoIa(conteudo, text);
    } else conteudo.textContent = text;
    const hora = document.createElement('small');
    hora.textContent = horarioMensagemIa(timestamp);
    artigo.append(conteudo, hora);
    if (acaoDisponivel === 'confirmar') {
        const acoes = document.createElement('div');
        acoes.className = 'ai-qg-message-action';
        const cancelar = document.createElement('button');
        cancelar.type = 'button'; cancelar.textContent = 'Cancelar'; cancelar.onclick = () => confirmarAcaoIa(false);
        const confirmar = document.createElement('button');
        confirmar.type = 'button';
        confirmar.className = estadoIaQg.pendente?.type === 'delete-subject' ? 'danger' : 'go';
        confirmar.textContent = estadoIaQg.pendente?.type === 'delete-subject' ? 'Confirmar exclusão' : 'Aplicar alterações';
        confirmar.onclick = () => confirmarAcaoIa(true);
        acoes.append(cancelar, confirmar);
        const previa = estadoIaQg.pendente?.type === 'tool-batch' ? previaCronogramaIa() : null;
        if (previa?.ok && previa.flex) artigo.appendChild(criarPreviaFlexIa(previa));
        else if (previa?.ok && window.KingCronograma?.gridHtml) artigo.appendChild(criarPreviaCronogramaIa(previa));
        artigo.appendChild(acoes);
    } else if (acaoDisponivel === 'desfazer') {
        const acoes = document.createElement('div');
        acoes.className = 'ai-qg-message-action';
        const desfazer = document.createElement('button');
        desfazer.type = 'button'; desfazer.textContent = 'Desfazer última alteração'; desfazer.onclick = desfazerUltimaAcaoIa;
        acoes.appendChild(desfazer);
        artigo.appendChild(acoes);
    }
    return artigo;
}

/* Modo Flexível: a prévia é a lista do conteúdo que vai para cada bloco. */
function criarPreviaFlexIa(previa) {
    const caixa = document.createElement('div'), esc = texto => window.KingUI?.esc ? window.KingUI.esc(texto) : String(texto);
    caixa.className = 'ai-qg-cr';
    caixa.innerHTML = `<p class="ai-qg-cr-title">Prévia do cronograma</p><ul class="ai-qg-cr-list">${previa.messages.map(texto => `<li>${esc(texto)}</li>`).join('')}</ul>`;
    return caixa;
}

/* Antes e depois na grade do Cronograma: só os dias que mudam; os blocos alterados ficam destacados. */
function criarPreviaCronogramaIa(previa) {
    const C = window.KingCronogramaCore, mudou = new Set(), caixa = document.createElement('div');
    for (const bloco of previa.after) if (previa.changed.has(String(bloco.id))) mudou.add(Number(bloco.day));
    for (const bloco of previa.gone) mudou.add(Number(bloco.day));
    const dias = [...mudou].sort();
    caixa.className = 'ai-qg-cr';
    const grade = (titulo, lista, opcoes) => `<figure><figcaption>${titulo}</figcaption><div class="ai-qg-cr-scroll">${window.KingCronograma.gridHtml(lista, { weekKey: previa.weekKey, still: true, days: dias.length ? dias : undefined, ...opcoes })}</div></figure>`;
    const antesMudou = new Set(previa.before.filter(b => previa.gone.includes(b) || previa.after.some(a => String(a.tpl || a.id) === String(b.tpl || b.id) && previa.changed.has(String(a.id)))).map(b => String(b.id)));
    caixa.innerHTML = `<p class="ai-qg-cr-title">Prévia do cronograma · semana de ${C.fromIso(previa.weekKey).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}</p>`
        + grade('Antes', previa.before, { changed: antesMudou, old: true })
        + grade('Depois', previa.after, { changed: previa.changed, gone: previa.gone })
        + (previa.warnings.length ? `<p class="ai-qg-cr-warn">${previa.warnings.map(texto => window.KingUI?.esc ? window.KingUI.esc(texto) : texto).join('<br>')}</p>` : '');
    window.KingBase?.hydrate?.(caixa);
    return caixa;
}

function renderizarConversaIa() {
    garantirMemoriaIa();
    const container = document.getElementById('aiQgMessages');
    if (!container) return;
    container.innerHTML = '';
    const mensagens = appData.aiConversation.length ? appData.aiConversation : [{
        role: 'assistant',
        text: `Olá, ${appData.profileName || 'comandante'}. Sou a inteligência do seu QG. Posso conversar, analisar seus estudos e executar várias ações em um único pedido.`,
        timestamp: Date.now()
    }];
    mensagens.forEach((mensagem, indice) => {
        const ultima = indice === mensagens.length - 1;
        const acao = ultima && mensagem.role === 'assistant' ? (estadoIaQg.pendente ? 'confirmar' : (estadoIaQg.desfazer ? 'desfazer' : '')) : '';
        container.appendChild(criarMensagemVisualIa(mensagem.role, mensagem.text, mensagem.timestamp, acao));
    });
    if (estadoIaQg.rascunho) container.appendChild(estadoIaQg.rascunho);
    window.KingIaTela?.draw(container);
    requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
}

function registrarMensagemIa(role, text) {
    garantirMemoriaIa();
    appData.aiConversation.push({ role, text: String(text).slice(0, LIMITE_RESPOSTA_IA), timestamp: Date.now() });
    appData.aiConversation = appData.aiConversation.slice(-24);
    renderizarConversaIa();
}

function toggleIaQg(forcar) {
    const painel = document.getElementById('aiQgPanel');
    const fundo = document.getElementById('aiQgBackdrop');
    const lancador = document.getElementById('aiQgLauncher');
    if (!painel || !fundo || !lancador) return;
    const abrir = typeof forcar === 'boolean' ? forcar : !painel.classList.contains('open');
    painel.classList.toggle('open', abrir);
    fundo.classList.toggle('open', abrir);
    painel.setAttribute('aria-hidden', String(!abrir));
    lancador.setAttribute('aria-expanded', String(abrir));
    if (!abrir && painel.contains(document.activeElement)) lancador.focus();
    if (abrir) {
        renderizarConversaIa();
        setTimeout(() => document.getElementById('aiQgInput')?.focus(), 180);
    }
}

function atalhoEnviarIa(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        document.getElementById('aiQgForm')?.requestSubmit();
    }
}

function usarSugestaoIa(texto) {
    toggleIaQg(true);
    const input = document.getElementById('aiQgInput');
    if (input) input.value = '';
    processarEntradaIa(texto);
}

function mostrarPensamentoIa(visivel, mensagem = 'Pensando no seu pedido…') {
    const elemento = document.getElementById('aiQgThinking');
    if (elemento) elemento.hidden = !visivel;
    const legenda = elemento?.querySelector('span');
    if (legenda) legenda.textContent = mensagem;
}

function enviarMensagemIa(event) {
    event.preventDefault();
    if (estadoIaQg.processando) {
        estadoIaQg.controller?.abort();
        return;
    }
    const input = document.getElementById('aiQgInput');
    const texto = input?.value.trim() || '';
    if (!texto) return;
    input.value = '';
    processarEntradaIa(texto);
}

async function processarEntradaIa(texto) {
    if (estadoIaQg.processando) return;
    const comando = String(texto).trim().slice(0, 2000);
    if (!comando) return;
    const historico = appData.aiConversation.slice(-8).map(item => ({ role: item.role, text: item.text }));
    estadoIaQg.falhou = false;
    estadoIaQg.processando = true;
    registrarMensagemIa('user', comando);
    estadoIaQg.controller = new AbortController();
    const enviar = document.querySelector('#aiQgForm button[type="submit"]');
    if (enviar) { enviar.setAttribute('aria-label', 'Interromper resposta'); }
    document.getElementById('aiQgMessages')?.setAttribute('aria-busy', 'true');
    mostrarPensamentoIa(true, 'Conectando ao Gemini…');
    let resultado = { text: 'Não foi possível concluir este pedido.', error: true };
    try {
        // A confirmação pertence à ação pendente, não a uma nova interpretação do modelo.
        if (estadoIaQg.pendente) resultado = interpretarComandoIa(comando);
        else {
            if (!window.kingGemini?.available && window.kingGeminiReady) {
                await esperarConexaoIa(window.kingGeminiReady, estadoIaQg.controller.signal);
            }
            if (!window.kingGemini?.available) throw new Error('A conexão com o Gemini não está disponível. Atualize a página ou confira sua conexão.');
            resultado = await window.kingGemini.send(comando, contextoGeminiIa(comando), {
                history: historico,
                signal: estadoIaQg.controller.signal,
                onStatus: mensagem => mostrarPensamentoIa(true, mensagem),
                onText: atualizarRascunhoIa
            });
            estadoIaQg.geminiAtivo = true;
        }
    } catch (error) {
        estadoIaQg.geminiAtivo = false;
        resultado = { text: error.name === 'AbortError' ? 'Resposta interrompida.' : descreverErroGeminiIa(error), error: true };
        console.warn('Não foi possível concluir a resposta do Gemini.', error?.code || error?.name || 'connection');
    } finally {
        estadoIaQg.processando = false;
        estadoIaQg.controller = null;
        estadoIaQg.rascunho?.remove();
        estadoIaQg.rascunho = null;
        mostrarPensamentoIa(false);
        document.getElementById('aiQgMessages')?.setAttribute('aria-busy', 'false');
        if (enviar) { enviar.setAttribute('aria-label', 'Enviar'); }
    }
    estadoIaQg.falhou = resultado.error === true;
    registrarMensagemIa('assistant', resultado.text);
    const ultimaAcao = Array.isArray(resultado.actions) ? [...resultado.actions].reverse().find(item => item?.section || item?.toast) : null;
    if (resultado.section || ultimaAcao?.section) showSection(resultado.section || ultimaAcao.section);
    try {
        saveAppData();
    } catch (error) {
        registrarMensagemIa('assistant', 'Não consegui salvar a conversa no navegador. Ela continua visível nesta página; confira o espaço disponível antes de fechá-la.');
        showToast('Não foi possível salvar os dados neste dispositivo.', true);
    }
    if (resultado.toast || ultimaAcao?.toast) showToast(resultado.toast || ultimaAcao.toast, resultado.error === true);
}

function esperarConexaoIa(promise, signal) {
    return new Promise((resolve, reject) => {
        const concluir = (erro) => { clearTimeout(timer); signal.removeEventListener('abort', cancelar); erro ? reject(erro) : resolve(); };
        const cancelar = () => concluir(new DOMException('Interrompido.', 'AbortError'));
        const timer = setTimeout(() => concluir(new Error('A conexão com o Gemini está demorando para iniciar. Tente novamente em instantes.')), 10000);
        if (signal.aborted) return cancelar();
        signal.addEventListener('abort', cancelar, { once: true });
        Promise.resolve(promise).then(() => concluir(), concluir);
    });
}

function atualizarRascunhoIa(texto) {
    const container = document.getElementById('aiQgMessages');
    if (!container || !estadoIaQg.processando) return;
    const estavaNoFim = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
    if (!estadoIaQg.rascunho) {
        estadoIaQg.rascunho = criarMensagemVisualIa('assistant', '', Date.now());
        container.appendChild(estadoIaQg.rascunho);
    }
    renderizarConteudoIa(estadoIaQg.rascunho.querySelector('.ai-qg-message-copy'), texto);
    if (estavaNoFim) container.scrollTop = container.scrollHeight;
}

function descreverErroGeminiIa(error) {
    const detalhe = `${error?.code || ''} ${error?.message || ''}`.toLowerCase();
    if (/429|quota|resource.exhausted/.test(detalhe)) return 'O limite de uso do Gemini foi atingido. Aguarde um pouco e tente novamente. Seu pedido não foi executado.';
    if (/app.check|app-check|appcheck|recaptcha|403|permission.denied/.test(detalhe)) return 'O Google não conseguiu validar o acesso ao Gemini neste navegador. Recarregue a página; se estiver numa prévia local, teste também o endereço oficial. Seu pedido não foi executado.';
    if (/401|unauthenticated/.test(detalhe)) return 'Sua sessão de conta expirou. Entre novamente no King Master e tente de novo. Seu pedido não foi executado.';
    if (/timeout|timed.out|deadline/.test(detalhe)) return 'O Gemini demorou demais para responder e a tentativa foi interrompida. Tente novamente com uma parte do pedido. Nenhuma ação foi executada.';
    if (/404|not.found|model.*not/.test(detalhe)) return 'O modelo do Gemini está indisponível para este projeto. A conexão precisa ser ajustada; seu pedido não foi executado.';
    if (/fetch|network|offline|connection/.test(detalhe)) return 'A conexão com o Gemini falhou. Confira a internet e tente novamente; se persistir, use o endereço oficial do site. Nenhuma ação foi executada.';
    return 'O Gemini não concluiu este pedido. Tente novamente; se persistir, informe o horário e a página em que aconteceu. Nenhuma ação foi executada.';
}

function contextoGeminiIa(pedido = '') {
    const gamificacao = calcularGamificacao();
    const hoje = dataLocalISO(new Date());
    const materias = Array.isArray(appData.cycleItems) ? appData.cycleItems : [];
    const historico = Array.isArray(appData.historyItems) ? appData.historyItems : [];
    const minutosHoje = Math.round(historico.filter(item => dataHistoricoISO(item) === hoje).reduce((total, item) => total + (Number(item.tempoSegundos) || 0), 0) / 60);
    const pedidoNormal = normalizarIa(pedido);
    const citadas = pedidoNormal ? materias.filter(item => pedidoNormal.includes(normalizarIa(item.subject))) : [];
    const materiasDoContexto = citadas.length ? [...new Map([...citadas, ...materias.slice(0, 8)].map(item => [item.id, item])).values()] : materias.slice(0, 20);
    return {
        agora: new Date().toISOString(),
        dataLocal: hoje,
        fusoHorario: Intl.DateTimeFormat().resolvedOptions().timeZone,
        usuario: { nome: appData.profileName || 'Estudante' },
        progresso: {
            nivel: gamificacao.nivel,
            xp: gamificacao.xpTotal,
            sequenciaDias: gamificacao.sequencia,
            minutosEstudados: Math.round((appData.totalStudySeconds || 0) / 60),
            minutosHoje,
            minutosNestaSemana: Math.round((appData.weeklyChart || []).reduce((total, segundos) => total + (Number(segundos) || 0), 0) / 60),
            metaDiariaMinutos: appData.dailyGoalMinutes || 60
        },
        desenvolvimentoPessoal: {
            areas: /habito|disciplina|rotina|procrastin/.test(pedidoNormal) ? (appData.personalDevelopment?.spaces || []).slice(0, 8).map(area => ({
                nome: String(area.name || '').slice(0, 70),
                habitos: (area.items || []).filter(item => item.type === 'habit' && /estud|revis|quest|redac|simulad|leitura/i.test(item.name)).slice(0, 12).map(item => ({ nome: item.name, feitoHoje: item.checkins?.[hoje] === true || item.checkins?.[hoje]?.status === 'done' })),
                metas: (area.items || []).filter(item => item.type === 'goal' && /estud|revis|quest|redac|simulad|leitura/i.test(item.name)).slice(0, 8).map(item => ({ nome: item.name, atual: item.current || 0, alvo: item.target || 0, unidade: item.unit || '' }))
            })) : []
        },
        materias: materiasDoContexto.map(item => ({
            nome: item.subject,
            minutos: item.executedMin || 0,
            acertos: item.acertos || 0,
            erros: item.erros || 0,
            topicos: (item.topicos || []).slice(0, citadas.includes(item) ? 30 : 12).map(topico => ({ nome: topico.nome, concluido: Boolean(topico.concluido) })),
            totalTopicos: (item.topicos || []).length
        })),
        totalMaterias: materias.length,
        sessoesRecentes: [...historico].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 6).map(item => ({ materia: item.materia, assunto: item.assunto || '', data: dataHistoricoISO(item), minutos: Math.round((item.tempoSegundos || 0) / 60) })),
        revisoesPendentes: /revis|erro|estud|plano|hoje|flashcard/.test(pedidoNormal) ? appData.revisoesItems.filter(item => item.status !== 'revisado').sort((a, b) => String(a.dataAlvo).localeCompare(String(b.dataAlvo))).slice(0, 8).map(item => ({ materia: materias.find(materia => String(materia.id) === String(item.materia))?.subject || item.materia, assunto: item.assunto, data: item.dataAlvo })) : [],
        agendamentos: /agenda|hoje|plano|cronograma|estud/.test(pedidoNormal) ? appData.agendamentoItems.filter(item => !item.completed && item.date >= hoje).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)).slice(0, 8).map(item => ({ titulo: item.title, data: item.date, hora: item.time })) : [],
        simuladosRecentes: /simulad|quest|desempenho|pior/.test(pedidoNormal) ? [...(appData.simuladosItems || [])].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3).map(item => ({ titulo: item.title, data: item.date, acertos: item.acertos, total: item.total })) : [],
        evidenciasAcademicas: window.KingAcademicContext?.build(appData, pedido, hoje) || {},
        recorte: 'Contexto compacto para responder rápido: até 20 matérias (priorizando as citadas), 12 tópicos por matéria, 6 sessões, 10 revisões e 10 compromissos. Zero questões significa ausência de avaliação, não dificuldade comprovada.',
        visual: { modo: appData.visualMode || 'classic' },
        cronograma: window.KingCronogramaIa?.context(appData.studySchedule, materias, hoje) || null
    };
}

function resultadoFerramentaIa(message, extra = {}) {
    return { ok: true, message, ...extra };
}

function executarFerramentaGeminiIaImediata(nome, args = {}) {
    if (ehFerramentaCronogramaIa(nome)) {
        const resultado = window.KingCronogramaIa.apply(appData.studySchedule, appData.cycleItems || [], nome, args, dataLocalISO(new Date()));
        if (resultado.ok) try { window.KingCronograma?.render?.(); } catch (_) {}
        return resultado.ok ? resultadoFerramentaIa(resultado.message, { section: 'cronograma' }) : resultado;
    }
    const texto = chave => limparTextoIa(args?.[chave] ?? '', chave === 'bio' ? 190 : 100);
    if (nome === 'consultar_progresso') return resultadoFerramentaIa(resumoProgressoIa(), { data: contextoGeminiIa() });
    if (nome === 'listar_materias') return resultadoFerramentaIa(appData.cycleItems.length ? `Matérias: ${appData.cycleItems.map(item => item.subject).join(', ')}.` : 'Nenhuma matéria cadastrada.', { subjects: contextoGeminiIa().materias });

    if (nome === 'adicionar_materia') {
        const subject = texto('nome');
        if (subject.length < 2) return { ok: false, message: 'O nome da matéria é inválido.' };
        const existente = encontrarMateriaIa(subject);
        if (existente && normalizarIa(existente.subject) === normalizarIa(subject)) return { ok: false, message: `A matéria ${existente.subject} já existe.` };
        appData.cycleItems.push({ id: Date.now() + Math.floor(Math.random() * 1000), color: /^#[0-9a-f]{6}$/i.test(args.cor || '') ? args.cor : '#007aff', subject, targetMin: 0, executedMin: 0, topicos: [], questoes: 0, acertos: 0, erros: 0 });
        renderizarCiclo(); renderizarRevisoes();
        return resultadoFerramentaIa(`Matéria ${subject} adicionada.`, { section: 'planejamento', toast: '✓ Matéria criada pelo Gemini' });
    }

    if (nome === 'adicionar_topico') {
        const materia = encontrarMateriaIa(texto('materia'));
        const topicoNome = texto('topico');
        if (!materia) return { ok: false, message: 'Matéria não encontrada.' };
        if (!topicoNome) return { ok: false, message: 'Tópico inválido.' };
        if ((materia.topicos || []).some(item => normalizarIa(item.nome) === normalizarIa(topicoNome))) return { ok: false, message: `O tópico ${topicoNome} já existe em ${materia.subject}.` };
        if (!Array.isArray(materia.topicos)) materia.topicos = [];
        materia.topicos.push({ id: novoIdAssuntoIa(), nome: topicoNome, concluido: false }); renderizarCiclo();
        return resultadoFerramentaIa(`Tópico ${topicoNome} adicionado em ${materia.subject}.`, { section: 'planejamento', toast: '✓ Tópico criado pelo Gemini' });
    }

    if (nome === 'adicionar_topicos') {
        const materia = encontrarMateriaIa(texto('materia'));
        if (!materia) return { ok: false, message: 'Matéria não encontrada ou nome ambíguo. Informe o nome exato.' };
        if (!Array.isArray(args.topicos) || !args.topicos.length || args.topicos.length > 20) return { ok: false, message: 'Envie entre 1 e 20 tópicos.' };
        const nomes = args.topicos.map(nome => limparTextoIa(nome, 100)).filter(Boolean);
        if (!Array.isArray(materia.topicos)) materia.topicos = [];
        const adicionados = [];
        for (const nome of nomes) {
            if (materia.topicos.some(topico => normalizarIa(topico.nome) === normalizarIa(nome))) continue;
            materia.topicos.push({ id: novoIdAssuntoIa(), nome, concluido: false }); adicionados.push(nome);
        }
        renderizarCiclo();
        return resultadoFerramentaIa(`${adicionados.length} tópico(s) adicionado(s) em ${materia.subject}. Os já existentes foram preservados.`, { added: adicionados, section: 'planejamento', toast: '✓ Tópicos atualizados' });
    }

    if (nome === 'concluir_topico') {
        const materia = encontrarMateriaIa(texto('materia'));
        if (!materia) return { ok: false, message: 'Matéria não encontrada.' };
        const alvo = normalizarIa(texto('topico'));
        if (!alvo) return { ok: false, message: 'Informe o tópico a concluir.' };
        const candidatos = (materia.topicos || []).filter(item => normalizarIa(item.nome).includes(alvo));
        const topico = (materia.topicos || []).find(item => normalizarIa(item.nome) === alvo) || (candidatos.length === 1 ? candidatos[0] : null);
        if (!topico) return { ok: false, message: 'Tópico não encontrado.' };
        topico.concluido = true; renderizarCiclo();
        return resultadoFerramentaIa(`Tópico ${topico.nome} concluído em ${materia.subject}.`, { section: 'planejamento', toast: '✓ Tópico concluído' });
    }

    if (nome === 'agendar_estudo') {
        const materia = encontrarMateriaIa(texto('materia'));
        const subject = materia?.subject || texto('materia');
        if (!subject || !dataValidaIa(args.data) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(args.hora || '')) return { ok: false, message: 'Informe matéria/atividade, uma data válida YYYY-MM-DD e horário HH:MM.' };
        const date = args.data;
        const time = args.hora;
        const title = texto('titulo') || `Estudar ${subject}`;
        if (appData.agendamentoItems.some(item => !item.completed && item.date === date && item.time === time && normalizarIa(item.title) === normalizarIa(title))) return { ok: false, message: 'Esse estudo já está agendado nessa data e horário.' };
        appData.agendamentoItems.push({ id: Date.now() + Math.floor(Math.random() * 1000), title: texto('titulo') || `Estudar ${subject}`, date, time, type: 'Estudo', description: texto('descricao') || 'Planejado pelo Gemini do QG', completed: false });
        renderizarAgendamento();
        return resultadoFerramentaIa(`${subject} agendada para ${dataBonitaIa(date)} às ${time}.`, { section: 'agendamento', toast: '✓ Estudo agendado pelo Gemini' });
    }

    if (nome === 'criar_revisao') {
        const materia = encontrarMateriaIa(texto('materia'));
        if (!materia) return { ok: false, message: 'Matéria não encontrada.' };
        const assunto = texto('assunto');
        if (!assunto || !dataValidaIa(args.data)) return { ok: false, message: 'Informe um assunto e uma data válida no formato YYYY-MM-DD.' };
        const dataAlvo = args.data;
        if (appData.revisoesItems.some(item => item.status !== 'revisado' && normalizarIa(item.materia) === normalizarIa(materia.subject) && item.dataAlvo === dataAlvo && normalizarIa(item.assunto) === normalizarIa(assunto))) return { ok: false, message: 'Essa revisão já está cadastrada.' };
        appData.revisoesItems.push(normalizarItemRevisao({ id: Date.now() + Math.floor(Math.random() * 1000), materia: materia.subject, assunto, motivos: ['reforcar'], dataEstudo: dataLocalISO(), dataAlvo, origem: 'gemini-qg', tags: [], atualizadoEm: Date.now(), status: 'pendente', criadoEm: Date.now() }));
        renderizarRevisoes();
        return resultadoFerramentaIa(`Revisão de ${assunto} criada em ${materia.subject} para ${dataBonitaIa(dataAlvo)}.`, { section: 'revisoes', toast: '✓ Revisão criada pelo Gemini' });
    }

    if (nome === 'preparar_cronometro') {
        const materia = encontrarMateriaIa(texto('materia'));
        if (!materia) return { ok: false, message: 'Matéria não encontrada.' };
        const minutos = Number(args.minutos);
        if (!Number.isInteger(minutos) || minutos < 1 || minutos > 600) return { ok: false, message: 'A duração deve ser um número inteiro entre 1 e 600 minutos.' };
        if (typeof isRunning !== 'undefined' && isRunning) return { ok: false, message: 'Já existe uma sessão em andamento. Pause-a antes de preparar outra.' };
        setMode('estudo');
        document.getElementById('inputHours').value = Math.floor(minutos / 60);
        document.getElementById('inputMinutes').value = minutos % 60;
        document.getElementById('inputSeconds').value = 0;
        atualizarSeletorDeMaterias(); document.getElementById('activeSubjectSelect').value = materia.id; sincronizarTempo();
        return resultadoFerramentaIa(`Cronômetro de ${minutos} minutos preparado para ${materia.subject}.`, { section: 'dashboard', toast: '▶ Sessão preparada pelo Gemini' });
    }

    if (nome === 'definir_meta_diaria') {
        const minutos = Number(args.minutos);
        if (!Number.isInteger(minutos) || minutos < 5 || minutos > 1440) return { ok: false, message: 'A meta deve ser um número inteiro entre 5 e 1440 minutos.' };
        appData.dailyGoalMinutes = minutos;
        return resultadoFerramentaIa(`Meta diária alterada para ${minutos} minutos.`, { toast: '✓ Meta diária atualizada' });
    }

    if (nome === 'atualizar_perfil') {
        if (typeof args.nome !== 'string' && typeof args.bio !== 'string') return { ok: false, message: 'Informe o nome ou a bio para atualizar.' };
        if (args.nome && limparTextoIa(args.nome, 32).length < 2) return { ok: false, message: 'O nome deve ter pelo menos 2 caracteres.' };
        if (args.nome) appData.profileName = limparTextoIa(args.nome, 32);
        if (typeof args.bio === 'string') appData.profileBio = limparTextoIa(args.bio, 190);
        aplicarIdentidadePerfil();
        return resultadoFerramentaIa('Perfil atualizado.', { section: 'perfil', toast: '✓ Perfil atualizado pelo Gemini' });
    }

    if (nome === 'alterar_visual') {
        if (args.visual && !['classic', 'futuristic'].includes(args.visual)) return { ok: false, message: 'Escolha classic ou futuristic para o visual.' };
        if (args.cor && !CORES_IA[normalizarIa(args.cor)]) return { ok: false, message: 'Essa cor não está disponível. Escolha azul, verde, laranja, roxo, vermelho, amarelo, rosa ou ciano.' };
        if (!args.visual && !args.cor) return { ok: false, message: 'Informe qual visual ou cor deve mudar.' };
        if (['classic', 'futuristic'].includes(args.visual)) { appData.visualMode = args.visual; document.documentElement.dataset.visual = args.visual; }
        const cor = normalizarIa(args.cor || '');
        if (CORES_IA[cor]) { appData.themeColor = CORES_IA[cor][0]; appData.themeColorRgb = CORES_IA[cor][1]; document.documentElement.style.setProperty('--accent-color', CORES_IA[cor][0]); document.documentElement.style.setProperty('--accent-rgb', CORES_IA[cor][1]); syncSettingsUI(); }
        return resultadoFerramentaIa('Visual do King Master atualizado.', { section: 'perfil', toast: '✦ Visual atualizado pelo Gemini' });
    }

    if (nome === 'abrir_area') {
        const chave = normalizarIa(args.area || 'painel');
        const rota = ROTAS_IA[chave] || Object.entries(ROTAS_IA).find(([apelido]) => chave.includes(apelido))?.[1];
        if (!rota) return { ok: false, message: 'Área não encontrada. Use painel, matérias, agenda, revisões, simulados, redação, histórico ou perfil.' };
        return resultadoFerramentaIa(`Área ${args.area || 'Painel'} aberta.`, { section: rota });
    }

    if (nome === 'solicitar_exclusao_materia') {
        const materia = encontrarMateriaIa(texto('materia'));
        if (!materia) return { ok: false, message: 'Matéria não encontrada.' };
        if (estadoIaQg.pendente && estadoIaQg.pendente.id !== materia.id) return { ok: false, message: `Confirme ou cancele primeiro a exclusão de ${estadoIaQg.pendente.label}.` };
        estadoIaQg.pendente = { type: 'delete-subject', id: materia.id, label: materia.subject };
        return resultadoFerramentaIa(`A exclusão completa de ${materia.subject}, incluindo sessões e revisões ligadas a ela, aguarda sua confirmação.`, { requiresConfirmation: true });
    }

    return { ok: false, message: `Ferramenta desconhecida: ${nome}.` };
}

const FERRAMENTAS_IA_COM_CONFIRMACAO = new Set([
    'adicionar_materia', 'adicionar_topico', 'adicionar_topicos', 'concluir_topico',
    'agendar_estudo', 'criar_revisao', 'preparar_cronometro', 'definir_meta_diaria',
    'atualizar_perfil', 'alterar_visual',
    'editar_bloco', 'mover_bloco', 'trocar_materia', 'copiar_semana', 'aplicar_semana_modelo',
    'anexar_conteudo', 'preencher_semana'
]);

const ROTULOS_FERRAMENTAS_IA = {
    adicionar_materia: 'adicionar matéria', adicionar_topico: 'adicionar tópico', adicionar_topicos: 'adicionar tópicos',
    concluir_topico: 'concluir tópico', agendar_estudo: 'agendar estudo', criar_revisao: 'criar revisão',
    preparar_cronometro: 'preparar cronômetro', definir_meta_diaria: 'alterar meta diária',
    atualizar_perfil: 'atualizar perfil', alterar_visual: 'alterar visual',
    ...(window.KingCronogramaIa?.LABELS || {})
};
const ehFerramentaCronogramaIa = nome => Boolean(window.KingCronogramaIa?.TOOLS.includes(nome));
/* Simula no cronograma as ações de cronograma já preparadas + a nova (prévia de antes e depois). */
function previaCronogramaIa(extra = null) {
    const acoes = (estadoIaQg.pendente?.actions || []).filter(item => ehFerramentaCronogramaIa(item.name));
    if (extra) acoes.push(extra);
    if (!acoes.length || !window.KingCronogramaIa) return null;
    return window.KingCronogramaIa.preview(appData.studySchedule, appData.cycleItems || [], acoes, dataLocalISO(new Date()));
}

function validarFerramentaGeminiIa(nome, args = {}) {
    if (ehFerramentaCronogramaIa(nome)) {
        const previa = previaCronogramaIa({ name: nome, args });
        return previa?.ok ? '' : (previa?.error || 'O cronograma não está disponível.');
    }
    const texto = (chave, limite = 100) => limparTextoIa(args?.[chave] ?? '', limite);
    const materiaAtualOuPlanejada = termo => {
        const atual = encontrarMateriaIa(termo);
        if (atual) return atual;
        const alvo = normalizarIa(termo);
        const planejada = estadoIaQg.pendente?.actions?.find(item => item.name === 'adicionar_materia' && normalizarIa(item.args?.nome) === alvo);
        return planejada ? { id: 'planned', subject: planejada.args.nome, topicos: [] } : null;
    };
    if (nome === 'adicionar_materia') {
        const subject = texto('nome');
        if (subject.length < 2) return 'O nome da matéria é inválido.';
        if (encontrarMateriaIa(subject)) return `A matéria ${subject} já existe ou o nome é ambíguo.`;
    }
    if (['adicionar_topico', 'adicionar_topicos', 'concluir_topico', 'criar_revisao', 'preparar_cronometro'].includes(nome) && !materiaAtualOuPlanejada(texto('materia'))) return 'Matéria não encontrada ou nome ambíguo.';
    if (nome === 'adicionar_topico' && !texto('topico')) return 'Tópico inválido.';
    if (nome === 'adicionar_topicos' && (!Array.isArray(args.topicos) || !args.topicos.length || args.topicos.length > 20)) return 'Envie entre 1 e 20 tópicos.';
    if (nome === 'concluir_topico' && !texto('topico')) return 'Informe o tópico a concluir.';
    if (nome === 'agendar_estudo' && (!texto('materia') || !dataValidaIa(args.data) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(args.hora || ''))) return 'Informe matéria/atividade, uma data válida YYYY-MM-DD e horário HH:MM.';
    if (nome === 'criar_revisao' && (!texto('assunto') || !dataValidaIa(args.data))) return 'Informe um assunto e uma data válida no formato YYYY-MM-DD.';
    if (nome === 'preparar_cronometro' && (!Number.isInteger(Number(args.minutos)) || Number(args.minutos) < 1 || Number(args.minutos) > 600)) return 'A duração deve ser um número inteiro entre 1 e 600 minutos.';
    if (nome === 'definir_meta_diaria' && (!Number.isInteger(Number(args.minutos)) || Number(args.minutos) < 5 || Number(args.minutos) > 1440)) return 'A meta deve ser um número inteiro entre 5 e 1440 minutos.';
    if (nome === 'atualizar_perfil' && typeof args.nome !== 'string' && typeof args.bio !== 'string') return 'Informe o nome ou a bio para atualizar.';
    if (nome === 'atualizar_perfil' && args.nome && texto('nome', 32).length < 2) return 'O nome deve ter pelo menos 2 caracteres.';
    if (nome === 'alterar_visual') {
        if (args.visual && !['classic', 'futuristic'].includes(args.visual)) return 'Escolha classic ou futuristic para o visual.';
        if (args.cor && !CORES_IA[normalizarIa(args.cor)]) return 'Essa cor não está disponível.';
        if (!args.visual && !args.cor) return 'Informe qual visual ou cor deve mudar.';
    }
    return '';
}

function executarFerramentaGeminiIa(nome, args = {}) {
    if (!FERRAMENTAS_IA_COM_CONFIRMACAO.has(nome)) return executarFerramentaGeminiIaImediata(nome, args);
    if (estadoIaQg.pendente && estadoIaQg.pendente.type !== 'tool-batch') {
        return { ok: false, message: 'Conclua ou cancele primeiro a alteração que já aguarda confirmação.' };
    }
    const erro = validarFerramentaGeminiIa(nome, args);
    if (erro) return { ok: false, message: erro };
    if (!estadoIaQg.pendente) estadoIaQg.pendente = { type: 'tool-batch', actions: [] };
    const assinatura = JSON.stringify([nome, args]);
    if (!estadoIaQg.pendente.actions.some(item => item.signature === assinatura)) {
        estadoIaQg.pendente.actions.push({ name: nome, args: JSON.parse(JSON.stringify(args || {})), signature: assinatura });
    }
    const quantidade = estadoIaQg.pendente.actions.length;
    const avisos = ehFerramentaCronogramaIa(nome) ? (previaCronogramaIa()?.warnings || []) : [];
    return resultadoFerramentaIa(`${ROTULOS_FERRAMENTAS_IA[nome] || 'alteração'} preparada. A prévia aparece na grade; revise e confirme para aplicar.${avisos.length ? ` Atenção: ${avisos.join(' ')}` : ''}`, {
        requiresConfirmation: true, pendingCount: quantidade
    });
}

window.KingMasterAI = {
    getContext: contextoGeminiIa,
    executeTool: executarFerramentaGeminiIa,
    persistChanges: () => saveAppData()
};

function dataValidaIa(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor || '')) return false;
    const data = new Date(`${valor}T12:00:00`);
    return !Number.isNaN(data.getTime()) && dataLocalISO(data) === valor;
}

function encontrarMateriaIa(termo) {
    const alvo = normalizarIa(limparTextoIa(termo, 80).replace(/^(a|o|de)\s+/, ''));
    if (!alvo) return null;
    const exata = appData.cycleItems.find(item => normalizarIa(item.subject) === alvo);
    if (exata) return exata;
    const candidatas = appData.cycleItems.filter(item => normalizarIa(item.subject).includes(alvo) || alvo.includes(normalizarIa(item.subject)));
    return candidatas.length === 1 ? candidatas[0] : null;
}

function corDoComandoIa(comando, fallback = '#007aff') {
    const normal = normalizarIa(comando);
    const nome = Object.keys(CORES_IA).find(cor => new RegExp(`\\b${cor}\\b`).test(normal));
    return nome ? CORES_IA[nome][0] : fallback;
}

function dataDoComandoIa(texto = '') {
    const normal = normalizarIa(texto);
    const data = new Date();
    data.setHours(12, 0, 0, 0);
    if (normal.includes('depois de amanha')) data.setDate(data.getDate() + 2);
    else if (normal.includes('amanha')) data.setDate(data.getDate() + 1);
    else if (!normal.includes('hoje')) {
        const encontrada = texto.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/);
        if (encontrada) {
            let ano = encontrada[3] ? Number(encontrada[3]) : data.getFullYear();
            if (ano < 100) ano += 2000;
            data.setFullYear(ano, Number(encontrada[2]) - 1, Number(encontrada[1]));
        } else {
            const dias = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
            const diaNome = Object.keys(dias).find(nome => normal.includes(nome));
            if (diaNome) {
                let diferenca = (dias[diaNome] - data.getDay() + 7) % 7;
                if (diferenca === 0) diferenca = 7;
                data.setDate(data.getDate() + diferenca);
            }
        }
    }
    return dataLocalISO(data);
}

function dataBonitaIa(iso) {
    return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
}

function extrairHoraIa(texto) {
    const encontrada = texto.match(/(?:às|as|pelas?)\s*(\d{1,2})(?::(\d{2}))?\s*(?:h|horas?)?/i);
    if (!encontrada) return '18:00';
    const hora = Math.max(0, Math.min(23, Number(encontrada[1])));
    const minuto = Math.max(0, Math.min(59, Number(encontrada[2] || 0)));
    return `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
}

function resumoProgressoIa() {
    const dados = calcularGamificacao();
    const totalMin = Math.round((appData.totalStudySeconds || 0) / 60);
    const questoes = appData.cycleItems.reduce((soma, item) => soma + (item.acertos || 0) + (item.erros || 0), 0);
    const acertos = appData.cycleItems.reduce((soma, item) => soma + (item.acertos || 0), 0);
    const taxa = questoes ? Math.round(acertos / questoes * 100) : 0;
    const pendentes = appData.revisoesItems.filter(item => item.status !== 'revisado').length;
    return `Você está no nível ${dados.nivel}, com ${formatarNumero(dados.xpTotal)} XP e sequência de ${dados.sequencia} dia(s). Já acumulou ${Math.floor(totalMin / 60)}h${String(totalMin % 60).padStart(2, '0')}m de estudo, tem ${appData.cycleItems.length} matéria(s), ${pendentes} revisão(ões) pendente(s) e ${taxa}% de acerto nas questões registradas.`;
}

function recomendacaoEstudoIa() {
    if (!appData.cycleItems.length) return 'Você ainda não cadastrou matérias. Diga “Adicione a matéria Matemática” e eu preparo o seu hub.';
    const ordenadas = [...appData.cycleItems].sort((a, b) => {
        const totalA = (a.acertos || 0) + (a.erros || 0);
        const totalB = (b.acertos || 0) + (b.erros || 0);
        const notaA = totalA ? (a.acertos || 0) / totalA : .35 + Math.min(1, (a.executedMin || 0) / 600) * .3;
        const notaB = totalB ? (b.acertos || 0) / totalB : .35 + Math.min(1, (b.executedMin || 0) / 600) * .3;
        return notaA - notaB;
    });
    const alvo = ordenadas[0];
    const topico = (alvo.topicos || []).find(item => !item.concluido);
    return `Minha prioridade para agora é ${alvo.subject}${topico ? `, começando por “${topico.nome}”` : ''}. Faça um bloco de 25 minutos e depois registre 10 questões para eu recalcular sua prioridade.`;
}

function respostaAjudaIa() {
    return 'Posso executar ações como:\n• adicionar matérias e tópicos;\n• criar revisões e compromissos;\n• iniciar um cronômetro por matéria;\n• mudar nome, bio, cor, visual;\n• alterar a meta diária;\n• abrir qualquer área;\n• analisar progresso e sugerir o próximo estudo;\n• excluir matérias com confirmação.\n\nVocê pode escrever de forma natural. Exemplo: “Agende estudar Física amanhã às 16:30”.';
}

function interpretarComandoIa(texto) {
    const normal = normalizarIa(texto);

    if (estadoIaQg.pendente) {
        if (/^(confirmar|confirmo|sim|pode apagar|pode excluir)$/.test(normal)) return executarAcaoPendenteIa(true);
        if (/^(cancelar|cancela|nao|não)$/.test(normal)) return executarAcaoPendenteIa(false);
        return { text: 'Há uma exclusão aguardando confirmação. Use os botões ou responda “confirmar” ou “cancelar”.' };
    }

    if (/\b(ajuda|o que voce pode|o que consegue|comandos)\b/.test(normal)) return { text: respostaAjudaIa() };
    if (/\b(como estou|meu progresso|resumo do meu progresso|meus dados)\b/.test(normal)) return { text: resumoProgressoIa(), section: 'perfil' };
    if (/\b(o que devo estudar|o que estudar|proxima materia|proximo estudo|plano agora)\b/.test(normal)) return { text: recomendacaoEstudoIa(), section: 'dashboard' };
    if (/\b(quais|liste|mostre).*(materias|disciplinas)\b/.test(normal)) {
        const lista = appData.cycleItems.length ? appData.cycleItems.map(item => item.subject).join(', ') : 'nenhuma ainda';
        return { text: `Suas matérias cadastradas: ${lista}.`, section: 'planejamento' };
    }

    const navegacao = normal.match(/^(?:abra|abrir|mostre|mostrar|va para|ir para|acesse)\s+(?:meu|minha|meus|minhas|o|a|as|os)?\s*(.+)$/);
    if (navegacao) {
        const alvo = normalizarIa(navegacao[1]);
        const chave = Object.keys(ROTAS_IA).find(item => alvo.includes(item));
        if (chave) return { text: `Certo. Abri ${navegacao[1].replace(/[.!?]+$/, '')} para você.`, section: ROTAS_IA[chave] };
    }

    if (/\b(?:modo|visual)\s+classico\b/.test(normal)) {
        appData.visualMode = 'classic'; document.documentElement.dataset.visual = 'classic';
        return { text: 'Visual Clássico ativado. A interface ficou mais neutra e sem os efeitos intensos.', changed: true };
    }
    if (/\b(?:modo|visual)\s+futurista\b/.test(normal)) {
        appData.visualMode = 'futuristic'; document.documentElement.dataset.visual = 'futuristic';
        return { text: 'Visual Futurista ativado. Os efeitos de evolução voltaram.', changed: true };
    }

    const corSistema = normal.match(/(?:mude|troque|altere|use).*(?:cor|tema).*\b(azul|verde|laranja|roxo|vermelho|amarelo|rosa|ciano)\b/);
    if (corSistema) {
        const [hex, rgb] = CORES_IA[corSistema[1]];
        appData.themeColor = hex; appData.themeColorRgb = rgb;
        document.documentElement.style.setProperty('--accent-color', hex);
        document.documentElement.style.setProperty('--accent-rgb', rgb);
        syncSettingsUI();
        return { text: `A cor do King Master agora é ${corSistema[1]}.`, changed: true };
    }

    const nomePerfil = texto.match(/(?:mude|troque|altere|defina)\s+(?:o\s+)?meu\s+(?:nome|nome de usu[aá]rio)\s+(?:para|como)\s+(.+)/i);
    if (nomePerfil) {
        const nome = limparTextoIa(nomePerfil[1], 32);
        if (nome.length < 2) return { text: 'Preciso de um nome com pelo menos 2 caracteres.', error: true };
        appData.profileName = nome; aplicarIdentidadePerfil();
        return { text: `Pronto. Seu nome de usuário agora é ${nome}.`, changed: true, section: 'perfil' };
    }
    const bioPerfil = texto.match(/(?:mude|troque|altere|defina|coloque)\s+(?:a\s+)?minha\s+bio\s+(?:para|como)\s+(.+)/i);
    if (bioPerfil) {
        appData.profileBio = limparTextoIa(bioPerfil[1], 190); aplicarIdentidadePerfil();
        return { text: 'Bio atualizada e preparada para o salvamento automático.', changed: true, section: 'perfil' };
    }

    const meta = normal.match(/(?:defina|mude|altere|coloque)?\s*(?:minha\s+)?meta\s+diaria\s+(?:para|de)?\s*(\d+(?:[.,]\d+)?)\s*(horas?|h|minutos?|min)?/);
    if (meta) {
        const valor = Number(meta[1].replace(',', '.'));
        const minutos = meta[2]?.startsWith('h') ? Math.round(valor * 60) : Math.round(valor);
        if (minutos < 5 || minutos > 1440) return { text: 'A meta diária precisa ficar entre 5 minutos e 24 horas.', error: true };
        appData.dailyGoalMinutes = minutos;
        return { text: `Meta diária definida para ${minutos >= 60 ? `${Math.floor(minutos / 60)}h${minutos % 60 ? ` ${minutos % 60}min` : ''}` : `${minutos} minutos`}.`, changed: true };
    }

    const topicoConcluido = texto.match(/(?:marque|marcar)\s+(?:o\s+)?(?:t[oó]pico|assunto)?\s*["“]?(.+?)["”]?\s+como\s+conclu[ií]do\s+(?:em|na)\s+(?:mat[eé]ria\s+)?(.+)/i);
    if (topicoConcluido) {
        const materia = encontrarMateriaIa(topicoConcluido[2]);
        if (!materia) return { text: `Não encontrei a matéria “${limparTextoIa(topicoConcluido[2])}”.`, error: true };
        const nomeTopico = normalizarIa(limparTextoIa(topicoConcluido[1]));
        const topico = (materia.topicos || []).find(item => normalizarIa(item.nome) === nomeTopico || normalizarIa(item.nome).includes(nomeTopico));
        if (!topico) return { text: `Não encontrei esse tópico em ${materia.subject}.`, error: true };
        topico.concluido = true;
        return { text: `Tópico “${topico.nome}” marcado como concluído em ${materia.subject}.`, changed: true, section: 'planejamento' };
    }

    const novoTopico = texto.match(/^(?:adicione|crie|coloque|cadastre)\s+(?:o\s+|um\s+)?(?:t[oó]pico|assunto)\s+["“]?(.+?)["”]?\s+(?:na|em|para\s+a)\s+(?:mat[eé]ria\s+)?["“]?(.+?)["”]?[.!?]*$/i);
    if (novoTopico) {
        const materia = encontrarMateriaIa(novoTopico[2]);
        if (!materia) return { text: `Não encontrei a matéria “${limparTextoIa(novoTopico[2])}”. Posso criá-la primeiro se você pedir.`, error: true };
        const nome = limparTextoIa(novoTopico[1], 100);
        if ((materia.topicos || []).some(item => normalizarIa(item.nome) === normalizarIa(nome))) return { text: `O tópico “${nome}” já existe em ${materia.subject}.` };
        if (!Array.isArray(materia.topicos)) materia.topicos = [];
        materia.topicos.push({ id: novoIdAssuntoIa(), nome, concluido: false });
        renderizarCiclo();
        return { text: `Adicionei o tópico “${nome}” à matéria ${materia.subject}.`, changed: true, section: 'planejamento', toast: '✓ Tópico criado pela IA' };
    }

    const revisao = texto.match(/^(?:crie|adicione|agende|marque)\s+(?:uma\s+)?revis[aã]o\s+(?:de|sobre)\s+(.+)$/i);
    if (revisao) {
        let corpo = revisao[1].replace(/[.!?]+$/, '');
        const dataTrecho = corpo.match(/\s+para\s+(hoje|amanh[aã]|depois de amanh[aã]|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?)$/i);
        const dataAlvo = dataDoComandoIa(dataTrecho?.[1] || 'amanhã');
        if (dataTrecho) corpo = corpo.slice(0, dataTrecho.index);
        const partes = corpo.match(/^(.+?)\s+(?:em|na\s+mat[eé]ria|de\s+mat[eé]ria)\s+(.+)$/i);
        if (!partes) return { text: 'Diga o assunto e a matéria. Exemplo: “Crie uma revisão de Cinemática em Física para amanhã”.', error: true };
        const materia = encontrarMateriaIa(partes[2]);
        if (!materia) return { text: `Não encontrei a matéria “${limparTextoIa(partes[2])}”.`, error: true };
        const assunto = limparTextoIa(partes[1], 100);
        appData.revisoesItems.push(normalizarItemRevisao({ id: Date.now(), materia: materia.subject, assunto, motivos: ['reforcar'], dataEstudo: dataLocalISO(), dataAlvo, origem: 'ia-qg', tags: [], atualizadoEm: Date.now(), status: 'pendente', criadoEm: Date.now() }));
        renderizarRevisoes();
        return { text: `Revisão de “${assunto}” em ${materia.subject} marcada para ${dataBonitaIa(dataAlvo)}.`, changed: true, section: 'revisoes', toast: '✓ Revisão criada pela IA' };
    }

    const agendamento = texto.match(/^(?:agende|marque|programe)\s+(?:um\s+)?(?:estudo|sess[aã]o)?\s*(?:para\s+)?(?:estudar\s+)?(.+?)\s+(hoje|amanh[aã]|depois de amanh[aã]|segunda(?:-feira)?|ter[cç]a(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|s[aá]bado|domingo|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?)(?:\s+(?:às|as|pelas?)\s*\d{1,2}(?::\d{2})?\s*(?:h|horas?)?)?[.!?]*$/i);
    if (agendamento) {
        const materia = encontrarMateriaIa(agendamento[1]);
        const nome = materia?.subject || limparTextoIa(agendamento[1], 80);
        const data = dataDoComandoIa(agendamento[2]);
        const time = extrairHoraIa(texto);
        appData.agendamentoItems.push({ id: Date.now(), title: `Estudar ${nome}`, date: data, time, type: 'Estudo', description: 'Planejado pela IA do QG', completed: false });
        renderizarAgendamento();
        return { text: `Agendei ${nome} para ${dataBonitaIa(data)} às ${time}.`, changed: true, section: 'agendamento', toast: '✓ Estudo agendado pela IA' };
    }

    const cronometro = texto.match(/^(?:inicie|comece|prepare|configure)\s+(?:um\s+)?(?:cron[oô]metro|bloco|sess[aã]o)\s+(?:de\s+)?(\d+)\s*(?:minutos?|min)\s+(?:para|de|em)\s+(.+?)[.!?]*$/i);
    if (cronometro) {
        const minutos = Math.max(1, Math.min(600, Number(cronometro[1])));
        const materia = encontrarMateriaIa(cronometro[2]);
        if (!materia) return { text: `Não encontrei a matéria “${limparTextoIa(cronometro[2])}”.`, error: true };
        setMode('estudo');
        document.getElementById('inputHours').value = Math.floor(minutos / 60);
        document.getElementById('inputMinutes').value = minutos % 60;
        document.getElementById('inputSeconds').value = 0;
        document.getElementById('activeSubjectSelect').value = materia.id;
        atualizarSeletorDeMaterias(); sincronizarTempo();
        if (!isRunning && /^(?:inicie|comece)/i.test(texto.trim())) toggleTimer();
        return { text: `${isRunning ? 'Cronômetro iniciado' : 'Cronômetro preparado'}: ${minutos} minutos de ${materia.subject}.`, section: 'dashboard', changed: true, toast: '▶ Sessão preparada pela IA' };
    }

    const excluirMateria = texto.match(/^(?:apague|exclua|delete|remova)\s+(?:a\s+)?(?:mat[eé]ria|disciplina)\s+(.+?)[.!?]*$/i);
    if (excluirMateria) {
        const materia = encontrarMateriaIa(excluirMateria[1]);
        if (!materia) return { text: `Não encontrei a matéria “${limparTextoIa(excluirMateria[1])}”.`, error: true };
        estadoIaQg.pendente = { type: 'delete-subject', id: materia.id, label: materia.subject };
        return { text: `A matéria ${materia.subject}, seus tópicos, sessões e revisões serão excluídos. Confirme a exclusão ou cancele.` };
    }

    if (/\b(?:adicione|crie|registre|abra).*(?:simulado)\b/.test(normal)) {
        showSection('simulados'); abrirModalSimulado();
        return { text: 'Abri o registro de simulado. Preencha resultados e anexo; eu atualizarei suas análises depois que você guardar.', section: 'simulados' };
    }
    if (/\b(?:adicione|crie|registre|abra).*(?:redacao)\b/.test(normal)) {
        showSection('redacao'); abrirModalRedacao();
        return { text: 'Abri o laboratório para registrar uma redação com as cinco competências do ENEM.', section: 'redacao' };
    }

    const novaMateria = texto.match(/^(?:adicione|adicionar|crie|cadastre|coloque)\s+(?:a\s+|uma\s+)?(?:mat[eé]ria|disciplina)\s+(?:de\s+)?(.+?)(?=\s+e\s+(?:adicione|crie|coloque|cadastre)\b|$)/i)
        || texto.match(/^(?:adicione|crie|cadastre)\s+(.+?)(?=\s+e\s+(?:adicione|crie|coloque|cadastre)\b|$)/i);
    if (novaMateria) {
        let nome = limparTextoIa(novaMateria[1].split(/\s+(?:com\s+)?cor\s+/i)[0].split(/\s+(?:do\s+)?tipo\s+/i)[0], 60);
        if (/^(uma|a)?\s*(materia|disciplina)?$/i.test(normalizarIa(nome)) || nome.length < 2) {
            showSection('planejamento');
            return { text: 'Abri o cadastro de matéria. Diga o nome no comando ou preencha o formulário.', section: 'planejamento' };
        }
        const existente = encontrarMateriaIa(nome);
        if (existente && normalizarIa(existente.subject) === normalizarIa(nome)) return { text: `A matéria ${existente.subject} já está cadastrada.`, section: 'planejamento' };
        const materia = { id: Date.now(), color: corDoComandoIa(texto), subject: nome, targetMin: 0, executedMin: 0, topicos: [], questoes: 0, acertos: 0, erros: 0 };
        const encadeado = texto.match(/\s+e\s+(?:adicione|crie|coloque|cadastre)\s+(?:o\s+|um\s+)?(?:t[oó]pico|assunto)\s+(.+?)[.!?]*$/i);
        if (encadeado) materia.topicos.push({ id: novoIdAssuntoIa(), nome: limparTextoIa(encadeado[1], 100), concluido: false });
        appData.cycleItems.push(materia);
        renderizarCiclo(); renderizarRevisoes();
        return { text: `Matéria ${nome} adicionada${encadeado ? ` com o tópico “${materia.topicos[0].nome}”` : ''}.`, changed: true, section: 'planejamento', toast: '✓ Matéria criada pela IA' };
    }

    return { text: 'Ainda não reconheci esse pedido com segurança. Tente ser mais direto, por exemplo: “Adicione a matéria Química”, “Agende Química amanhã às 14:00” ou “Ajuda” para ver tudo que consigo executar.', error: true };
}

function executarAcaoPendenteIa(confirmado) {
    const acao = estadoIaQg.pendente;
    estadoIaQg.pendente = null;
    if (!confirmado) return { text: 'Alteração cancelada. Nenhum dado foi modificado.' };
    if (acao?.type === 'tool-batch') {
        const anterior = JSON.parse(JSON.stringify(appData));
        const resultados = [];
        for (const item of acao.actions || []) {
            const resultado = executarFerramentaGeminiIaImediata(item.name, item.args);
            resultados.push(resultado);
            if (!resultado.ok) {
                appData = anterior;
                atualizarInterfaceCompletaIa();
                return { text: `Não apliquei o pacote porque uma etapa falhou: ${resultado.message} Nenhum dado foi alterado.`, error: true };
            }
        }
        estadoIaQg.desfazer = { data: anterior, label: `${resultados.length} alteração(ões)` };
        return {
            text: `${resultados.map(item => `✓ ${item.message}`).join('\n')}\n\nTudo foi aplicado. Se mudar de ideia, use “Desfazer última alteração”.`,
            changed: true,
            section: [...resultados].reverse().find(item => item.section)?.section,
            toast: `✓ ${resultados.length} alteração(ões) aplicada(s)`
        };
    }
    if (acao?.type === 'delete-subject') {
        const anterior = JSON.parse(JSON.stringify(appData));
        const materia = appData.cycleItems.find(item => item.id === acao.id);
        if (!materia) return { text: 'Essa matéria já não existe.' };
        if (typeof removerMateriaComRegistros === 'function') removerMateriaComRegistros(acao.id);
        else appData.cycleItems = appData.cycleItems.filter(item => item.id !== acao.id);
        renderizarCiclo(); renderizarRevisoes();
        estadoIaQg.desfazer = { data: anterior, label: `exclusão de ${acao.label}` };
        return { text: `Matéria ${acao.label} excluída com confirmação.`, changed: true, section: 'planejamento', toast: '✓ Matéria excluída pela IA' };
    }
    return { text: 'Não encontrei a ação que aguardava confirmação.', error: true };
}

function atualizarInterfaceCompletaIa() {
    const funcoes = [
        'syncSettingsUI', 'aplicarIdentidadePerfil', 'renderGamificacao',
        'atualizarSeletorDeMaterias', 'renderizarCiclo', 'renderizarHistorico',
        'renderizarAgendamento', 'renderizarRevisoes',
        'renderizarSimulados', 'renderizarRedacoes', 'updateDashboardStats'
    ];
    funcoes.forEach(nome => { try { if (typeof window[nome] === 'function') window[nome](); } catch (_) {} });
    try { window.KingCronograma?.render?.(); } catch (_) {}
}

function desfazerUltimaAcaoIa() {
    const registro = estadoIaQg.desfazer;
    if (!registro?.data) return;
    const conversa = Array.isArray(appData.aiConversation) ? [...appData.aiConversation] : [];
    conversa.push({ role: 'assistant', text: `Desfiz ${registro.label}. Seus dados anteriores foram restaurados.`, timestamp: Date.now() });
    const restaurado = { ...registro.data, aiConversation: conversa.slice(-24), lastModifiedAt: Date.now() + 1 };
    estadoIaQg.desfazer = null;
    window.kingMasterCloudBridge?.importData?.(restaurado);
}

function confirmarAcaoIa(confirmado) {
    processarEntradaIa(confirmado ? 'confirmar' : 'cancelar');
}

function ouvirComandoIa() {
    const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Reconhecimento) {
        registrarMensagemIa('assistant', 'O reconhecimento de voz não está disponível neste navegador. Você ainda pode digitar o comando normalmente.');
        saveAppData();
        return;
    }
    if (estadoIaQg.ouvindo) return;
    const botao = document.getElementById('aiQgVoice');
    const reconhecimento = new Reconhecimento();
    reconhecimento.lang = 'pt-BR'; reconhecimento.interimResults = false; reconhecimento.maxAlternatives = 1;
    estadoIaQg.ouvindo = true; botao?.classList.add('listening');
    reconhecimento.onresult = event => {
        const texto = event.results?.[0]?.[0]?.transcript || '';
        const input = document.getElementById('aiQgInput');
        // A fala vai para o campo para ser conferida antes de enviar.
        if (input) { input.value = texto; input.dispatchEvent(new Event('input')); input.focus(); }
    };
    reconhecimento.onerror = () => registrarMensagemIa('assistant', 'Não consegui ouvir com clareza. Tente novamente ou escreva o comando.');
    reconhecimento.onend = () => { estadoIaQg.ouvindo = false; botao?.classList.remove('listening'); };
    reconhecimento.start();
}

function aplicarRetencaoConversaIa() {
    const alterada = garantirMemoriaIa();
    renderizarConversaIa();
    return alterada;
}

function limparConversaIa(silencioso) {
    if (estadoIaQg.processando) estadoIaQg.controller?.abort();
    estadoIaQg.pendente = null;
    estadoIaQg.desfazer = null;
    appData.aiConversation = [];
    renderizarConversaIa();
    saveAppData();
    if (silencioso !== true) showToast('Conversa do Gemini apagada.');
}

window.aplicarRetencaoConversaIa = aplicarRetencaoConversaIa;
window.limparConversaIa = limparConversaIa;

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.getElementById('aiQgPanel')?.classList.contains('open')) toggleIaQg(false);
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLocaleLowerCase('pt-BR') === 'k') {
        event.preventDefault(); toggleIaQg(true);
    }
});

const conversaIaExpirada = garantirMemoriaIa();
renderizarConversaIa();
if (conversaIaExpirada) setTimeout(() => { try { saveAppData(); } catch { /* A limpeza será persistida na próxima alteração. */ } }, 0);
