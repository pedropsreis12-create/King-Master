const REVISAO_MOTIVOS = {
    'errei-questao': 'Errei questão',
    'nao-entendi': 'Não entendi',
    'demorei': 'Demorei demais',
    'interpretacao': 'Problema de interpretação',
    'esqueci-conceito': 'Esqueci conceito',
    'esqueci-formula': 'Esqueci fórmula',
    'erro-calculo': 'Erro de cálculo',
    'reforcar': 'Quero reforçar'
};

const defaultAppData = {
    accountUid: '',
    totalStudySeconds: 0, 
    weeklyChart: [0, 0, 0, 0, 0, 0, 0], 
    cycleItems: [], 
    subjectModules: [],
    subjectContentModules: {},
    historyItems: [], 
    agendaItems: [], 
    agendamentoItems: [],
    agendaCategories: null,
    calendarDeletedIds: [],
    deletedSessionIds: [],
    simuladosItems: [],
    generatedExams: [],
    practiceSessions: [],
    questionPaceSessions: [],
    questionPaceDraft: null,
    redacaoItems: [],
    revisoesItems: [],
    revisaoTags: [],
    cadernoErrosItems: [],
    flashcards: { decks: [], cards: [], states: {}, reviews: [] },
    quickNotes: [],
    quickNoteBooks: [],
    cadernoCentral: { revisados: {}, legendaCores: { amarelo: 'Conceito', verde: 'Exemplo', azul: 'Fórmula', rosa: 'Pegadinha' } },
    studentPlan: { configured: false, goal: 'enem', course: '', target: '', examDate: '', examDate2: '', weights: {}, rhythm: 'equilibrado', minutesByWeekday: [0, 240, 240, 240, 240, 240, 120] },
    planosSemanais: {},
    prazos: [],
    dailyGoalMinutes: 240,
    lastWeekStart: '', 
    themeColor: '', 
    themeColorRgb: '', 
    darkMode: false,
    visualMode: 'futuristic',
    rankVisualMode: 'militar',
    piorAreaGargalo: null,
    xpLoginDates: [],
    frasesMotivacionaisFila: [],
    ultimaFraseMotivacional: null,
    profileName: 'Estudante',
    profileBio: 'Construindo meu caminho até o ENEM, um foco de cada vez.',
    profilePhoto: '',
    profileBanner: '',
    xpResetOffset: 0,
    selectedFrames: { militar: '', aura: '' },
    frameVaultOpen: false,
    onboardingCompleted: false,
    accessibility: { fontScale: 'normal', highContrast: false, dyslexiaMode: false, motionMode: 'auto', chartMotion: 'low' },
    studyLogging: { autoReview: true, reviewDelayDays: 1, reviewTrail: [1, 7, 15, 30], reviewDailyLimit: 6 },
    autopilot: { enabled: true, dailyMinutes: 240, subjectWeights: {}, todayBudget: null },
    studySchedule: { weeks: {}, suggestions: [] }, // semana-modelo criada por KingCronogramaCore.migrate
    personalDevelopment: {
        commitment: '',
        checkins: {},
        spaces: [],
        version: 2
    },
    activeScheduleBlock: null,
    aiSettings: { retentionDays: 7 },
    aiConversation: [],
    pendingStudySession: null,
    pendingStudySessions: [],
    resolvedStudySessionIds: [],
    reminder: { enabled: false, time: '19:00', lastShown: '' },
    lastModifiedAt: 0
};

let appData;
let timerPersistenceReady = false;
try {
    appData = { ...defaultAppData, ...(JSON.parse(localStorage.getItem('qg_pedro_data')) || {}) };
} catch (error) {
    appData = { ...defaultAppData };
    console.warn('Os dados locais estavam ilegíveis. O King Master iniciou com uma base segura.', error);
}

try {
    appData = window.KingTimerRecovery.recover(appData, JSON.parse(localStorage.getItem(window.KingTimerRecovery.KEY)));
} catch { /* Um checkpoint incompleto não deve impedir o acesso ao progresso salvo. */ }

const getMonday = (d) => { const dt = new Date(d); const day = dt.getDay(); const diff = dt.getDate() - day + (day === 0 ? -6 : 1); return new Date(dt.setDate(diff)).toDateString(); };
if (appData.lastWeekStart !== getMonday(new Date())) {
    appData.weeklyChart = [0, 0, 0, 0, 0, 0, 0];
    appData.lastWeekStart = getMonday(new Date());
}

if (!appData.weeklyChart || appData.weeklyChart.length !== 7) appData.weeklyChart = [0, 0, 0, 0, 0, 0, 0];
if (!appData.cycleItems) appData.cycleItems = [];
if (!Array.isArray(appData.subjectModules)) appData.subjectModules = [];
if (!appData.subjectContentModules || typeof appData.subjectContentModules !== 'object' || Array.isArray(appData.subjectContentModules)) appData.subjectContentModules = {};
if (!appData.historyItems) appData.historyItems = [];
if (!appData.agendaItems) appData.agendaItems = [];
if (!appData.agendamentoItems) appData.agendamentoItems = [];
if (appData.agendaCategories != null && !Array.isArray(appData.agendaCategories)) appData.agendaCategories = null;
if (!Array.isArray(appData.calendarDeletedIds)) appData.calendarDeletedIds = [];
if (!appData.simuladosItems) appData.simuladosItems = [];
if (!Array.isArray(appData.generatedExams)) appData.generatedExams = [];
if (!Array.isArray(appData.practiceSessions)) appData.practiceSessions = [];
if (!Array.isArray(appData.questionPaceSessions)) appData.questionPaceSessions = [];
if (!appData.questionPaceDraft || typeof appData.questionPaceDraft !== 'object') appData.questionPaceDraft = null;
if (!appData.redacaoItems) appData.redacaoItems = [];
if (!Array.isArray(appData.revisoesItems)) appData.revisoesItems = [];
if (!Array.isArray(appData.quickNotes)) appData.quickNotes = [];
if (!Array.isArray(appData.quickNoteBooks)) appData.quickNoteBooks = [];
if (appData.quickNotes.some(nota => !nota.bookId)) {
    const legacyId = 'notas-anteriores';
    if (!appData.quickNoteBooks.some(caderno => caderno.id === legacyId)) appData.quickNoteBooks.push({ id: legacyId, title: 'Anotações anteriores', createdAt: Date.now() });
    appData.quickNotes.forEach(nota => { if (!nota.bookId) { nota.bookId = legacyId; nota.title = String(nota.title || nota.text || 'Anotação').split('\n')[0].slice(0, 80); } });
}
appData.quickNotes.forEach(nota => {
    if (!Array.isArray(nota.subjectIds)) {
        const linked = appData.cycleItems.find(item => String(item.subject || '').toLocaleLowerCase('pt-BR') === String(nota.subject || '').toLocaleLowerCase('pt-BR'));
        nota.subjectIds = linked ? [String(linked.id)] : [];
    }
});
appData.revisoesItems = appData.revisoesItems.map(normalizarItemRevisao);
if (!appData.revisaoTags) appData.revisaoTags = [];
if (!Array.isArray(appData.cadernoErrosItems)) appData.cadernoErrosItems = [];
if (!appData.cadernoCentral || typeof appData.cadernoCentral !== 'object') appData.cadernoCentral = { revisados: {} };
if (!appData.cadernoCentral.revisados || typeof appData.cadernoCentral.revisados !== 'object') appData.cadernoCentral.revisados = {};
if (!appData.cadernoCentral.legendaCores || typeof appData.cadernoCentral.legendaCores !== 'object') appData.cadernoCentral.legendaCores = { ...defaultAppData.cadernoCentral.legendaCores };
if (!appData.studentPlan || typeof appData.studentPlan !== 'object') appData.studentPlan = { ...defaultAppData.studentPlan };
if (!appData.planosSemanais || typeof appData.planosSemanais !== 'object') appData.planosSemanais = {};
if (!Array.isArray(appData.prazos)) appData.prazos = [];
window.KingFlashcardsCore?.ensure(appData);
if ((window.KingTopicCore?.migrate(appData) || 0) + (window.KingCronogramaCore?.migrate(appData) || 0)) {
    // Persistimos a migração sem alterar a revisão da nuvem antes da conta ser carregada.
    try { localStorage.setItem('qg_pedro_data', JSON.stringify(appData)); } catch { /* Próximo salvamento tentará de novo. */ }
}
if (!appData.xpLoginDates) appData.xpLoginDates = [];
if (!Number.isFinite(Number(appData.xpResetOffset))) appData.xpResetOffset = 0;
if (!Array.isArray(appData.frasesMotivacionaisFila)) appData.frasesMotivacionaisFila = [];
if (!Number.isInteger(appData.ultimaFraseMotivacional)) appData.ultimaFraseMotivacional = null;
if (typeof appData.profileName !== 'string' || !appData.profileName.trim()) appData.profileName = 'Estudante';
if (typeof appData.profileBio !== 'string') appData.profileBio = '';
appData.profileName = appData.profileName.trim().slice(0, 32);
appData.profileBio = appData.profileBio.trim().slice(0, 190);
if (typeof appData.profilePhoto !== 'string') appData.profilePhoto = '';
if (typeof appData.profileBanner !== 'string') appData.profileBanner = '';
if (!appData.visualMode) appData.visualMode = 'futuristic';
appData.rankVisualMode = 'militar';
if (!appData.selectedFrames || typeof appData.selectedFrames !== 'object') appData.selectedFrames = { militar: '', aura: '' };
if (typeof appData.selectedFrames.militar !== 'string') appData.selectedFrames.militar = '';
if (typeof appData.selectedFrames.aura !== 'string') appData.selectedFrames.aura = '';
if (typeof appData.frameVaultOpen !== 'boolean') appData.frameVaultOpen = false;
if (!appData.accessibility || typeof appData.accessibility !== 'object') appData.accessibility = { ...defaultAppData.accessibility };
if (!appData.accessibility.motionMode) appData.accessibility.motionMode = appData.accessibility.reduceMotion ? 'reduced' : 'auto';
appData.accessibility = { ...defaultAppData.accessibility, ...appData.accessibility };
if (!['auto', 'full', 'reduced', 'off'].includes(appData.accessibility.motionMode)) appData.accessibility.motionMode = 'auto';
if (!['none', 'low', 'high'].includes(appData.accessibility.chartMotion)) appData.accessibility.chartMotion = 'low';
delete appData.accessibility.reduceMotion;
if (!appData.studyLogging || typeof appData.studyLogging !== 'object') appData.studyLogging = { ...defaultAppData.studyLogging };
appData.studyLogging = { ...defaultAppData.studyLogging, ...appData.studyLogging };
appData.studyLogging.autoReview = appData.studyLogging.autoReview !== false;
appData.studyLogging.reviewDelayDays = [1, 3, 7, 14, 30].includes(Number(appData.studyLogging.reviewDelayDays)) ? Number(appData.studyLogging.reviewDelayDays) : 1;
appData.studyLogging.reviewTrail = window.KingReviewTrailCore?.validIntervals(appData.studyLogging.reviewTrail) || [1, 7, 15, 30];
if (!appData.autopilot || typeof appData.autopilot !== 'object' || Array.isArray(appData.autopilot)) appData.autopilot = { ...defaultAppData.autopilot };
appData.autopilot = { ...defaultAppData.autopilot, ...appData.autopilot };
if (!appData.autopilot.subjectWeights || typeof appData.autopilot.subjectWeights !== 'object' || Array.isArray(appData.autopilot.subjectWeights)) appData.autopilot.subjectWeights = {};
if (appData.autopilot.todayBudget?.date !== dataLocalISO()) appData.autopilot.todayBudget = null;
if (!appData.studySchedule || typeof appData.studySchedule !== 'object') appData.studySchedule = { ...defaultAppData.studySchedule };


if (!appData.studySchedule.weeks || typeof appData.studySchedule.weeks !== 'object' || Array.isArray(appData.studySchedule.weeks)) appData.studySchedule.weeks = {};
if (!Array.isArray(appData.studySchedule.suggestions)) appData.studySchedule.suggestions = [];
if (!appData.personalDevelopment || typeof appData.personalDevelopment !== 'object') appData.personalDevelopment = { ...defaultAppData.personalDevelopment };
appData.personalDevelopment = { ...defaultAppData.personalDevelopment, ...appData.personalDevelopment };
if (!appData.personalDevelopment.checkins || typeof appData.personalDevelopment.checkins !== 'object' || Array.isArray(appData.personalDevelopment.checkins)) appData.personalDevelopment.checkins = {};
appData.personalDevelopment.commitment = String(appData.personalDevelopment.commitment || '').slice(0, 280);
if (!Array.isArray(appData.personalDevelopment.spaces)) appData.personalDevelopment.spaces = [];
if (!appData.activeScheduleBlock || typeof appData.activeScheduleBlock !== 'object') appData.activeScheduleBlock = null;
if (!appData.aiSettings || typeof appData.aiSettings !== 'object') appData.aiSettings = { ...defaultAppData.aiSettings };
appData.aiSettings = { ...defaultAppData.aiSettings, ...appData.aiSettings };
appData.aiSettings.retentionDays = [1, 7, 30].includes(Number(appData.aiSettings.retentionDays)) ? Number(appData.aiSettings.retentionDays) : 7;
if (!Array.isArray(appData.aiConversation)) appData.aiConversation = [];
if (!appData.pendingStudySession || typeof appData.pendingStudySession !== 'object') appData.pendingStudySession = null;
if (!Array.isArray(appData.pendingStudySessions)) appData.pendingStudySessions = [];
if (!Array.isArray(appData.resolvedStudySessionIds)) appData.resolvedStudySessionIds = [];
appData.resolvedStudySessionIds = appData.resolvedStudySessionIds.map(String).filter(Boolean).slice(-40);
const sessoesPendentesMigradas = [...appData.pendingStudySessions, ...(appData.pendingStudySession ? [appData.pendingStudySession] : [])];
appData.pendingStudySessions = sessoesPendentesMigradas.filter((pendente, indice, lista) => {
    if (!pendente || Number(pendente.seconds) < 5) return false;
    const materiaPendente = appData.cycleItems.find(item => String(item.id) === String(pendente.subjectId));
    const duplicadaPorId = pendente.id && (appData.resolvedStudySessionIds.includes(String(pendente.id))
        || appData.historyItems.some(item => String(item.sourceSessionId || '') === String(pendente.id)));
    const criadaEm = Number(pendente.createdAt || 0);
    const duplicadaLegada = !pendente.id && criadaEm > 0 && appData.historyItems.some(item => {
        const idHistorico = Number(item.id || 0);
        const mesmaDuracao = Math.abs(Number(item.tempoSegundos || 0) - Number(pendente.seconds || 0)) < 1;
        const mesmaMateria = String(item.materia || '').trim().toLocaleLowerCase('pt-BR') === String(materiaPendente?.subject || 'Sem matéria').trim().toLocaleLowerCase('pt-BR');
        return mesmaDuracao && mesmaMateria && idHistorico >= criadaEm && idHistorico - criadaEm < 6 * 60 * 60 * 1000;
    });
    const id = String(pendente.id || `legado-${pendente.createdAt || indice}`);
    const repetidaNaFila = lista.findIndex(item => String(item?.id || '') === id) !== indice;
    return !duplicadaPorId && !duplicadaLegada && !repetidaNaFila;
}).map(pendente => ({ ...pendente, id: String(pendente.id || `sessao-legada-${pendente.createdAt || Date.now()}`) }));
appData.pendingStudySession = appData.pendingStudySessions[0] || null;
if (!appData.reminder || typeof appData.reminder !== 'object') appData.reminder = { ...defaultAppData.reminder };
appData.reminder = { ...defaultAppData.reminder, ...appData.reminder };
if (!Number.isFinite(Number(appData.lastModifiedAt))) appData.lastModifiedAt = 0;

document.documentElement.setAttribute('data-visual', 'classic');
if (appData.themeColor === "#007aff") appData.themeColor = "#1d5fd1"; // o azul antigo virou o azul novo
aplicarCorDoSistema(appData.themeColor || '#1d5fd1');

function saveAppData() { 
    if (window.kingMasterCloudBridge?.importing) return; // a página está recarregando com a versão da nuvem
    window.KingTopicCore?.migrate(appData); window.KingCronogramaCore?.migrate(appData);
    sincronizarFilaSessoesPendentes();
    if (timerPersistenceReady) appData.timerState = captureTimerState();
    if (typeof recalcularTotaisEstudo === 'function') recalcularTotaisEstudo();
    const previousRevision = appData.lastModifiedAt;
    appData.lastModifiedAt = Date.now();
    try { localStorage.setItem('qg_pedro_data', JSON.stringify(appData)); }
    catch (error) { appData.lastModifiedAt = previousRevision; persistTimerCheckpoint(); throw error; }
    window.dispatchEvent(new CustomEvent('king-master-data-changed', { detail: { updatedAt: appData.lastModifiedAt } }));
    if (timerPersistenceReady) persistTimerCheckpoint();
    updateDashboardStats(); 
    atualizarIndicadoresNavegacao();
    window.KingFlashcards?.updateDashboard?.();
    window.KingPersonalDevelopment?.render?.();
}

let cadernoNotaAtivoId = '';
let quickNoteSubjectPicker;
let cadernoNotaMenuId = '';
let quickNoteImageDraft = null;
let quickNoteImageSaving = false;
let quickNoteImageProcessing = false;
let quickNoteImageVersion = 0;
const quickNoteImageCache = new Map();
const TIPOS_NOTA_RAPIDA = { normal: 'Nota', postit: 'Post-it', checklist: 'Checklist', summary: 'Resumo', learning: 'Erro / aprendizado', formula: 'Fórmula', quick: 'Nota rápida' };
const corNotaSegura = cor => /^#[0-9a-f]{6}$/i.test(String(cor)) ? cor : '#fff0a8';
async function obterImagemNotaRapida(id) {
    if (quickNoteImageCache.has(id)) return quickNoteImageCache.get(id);
    if (!window.kingCloud?.getReviewImage) throw new Error('Entre na sua conta para ver esta imagem.');
    const image = await window.kingCloud.getReviewImage(id);
    quickNoteImageCache.set(id, image);
    if (quickNoteImageCache.size > 12) quickNoteImageCache.delete(quickNoteImageCache.keys().next().value);
    return image;
}
function renderizarPreviaImagemNotaRapida() {
    const root = document.getElementById('quickNoteImagePreview');
    if (!root) return;
    root.replaceChildren();
    if (!quickNoteImageDraft) return;
    const image = document.createElement('img');
    image.alt = quickNoteImageDraft.name || 'Imagem da anotação';
    image.hidden = !quickNoteImageDraft.dataUrl;
    if (quickNoteImageDraft.dataUrl) image.src = quickNoteImageDraft.dataUrl;
    const name = document.createElement('span'); name.textContent = quickNoteImageDraft.name || 'Imagem da anotação';
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remover imagem'; remove.onclick = removerImagemNotaRapida;
    root.append(image, name, remove);
    if (!quickNoteImageDraft.dataUrl) obterImagemNotaRapida(quickNoteImageDraft.id).then(result => {
        if (quickNoteImageDraft?.id !== result.id) return;
        quickNoteImageDraft = { ...quickNoteImageDraft, dataUrl: result.dataUrl };
        image.src = result.dataUrl; image.hidden = false;
    }).catch(error => { document.getElementById('quickNoteImageStatus').textContent = error.message; });
}
async function selecionarImagemNotaRapida(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || quickNoteImageProcessing || quickNoteImageSaving) return;
    quickNoteImageProcessing = true;
    const version = ++quickNoteImageVersion;
    const status = document.getElementById('quickNoteImageStatus'); status.textContent = 'Otimizando imagem…';
    try {
        const image = await otimizarImagemCadernoErro(file, 'question');
        if (version !== quickNoteImageVersion) return;
        quickNoteImageDraft = { ...image, name: String(file.name || 'Imagem').slice(0, 100), nova: true };
        renderizarPreviaImagemNotaRapida(); status.textContent = 'Imagem pronta para salvar.';
    } catch (error) { status.textContent = error.message || 'Não foi possível preparar a imagem.'; }
    finally { quickNoteImageProcessing = false; }
}
function removerImagemNotaRapida() {
    if (quickNoteImageSaving) return;
    quickNoteImageVersion++;
    quickNoteImageDraft = null;
    renderizarPreviaImagemNotaRapida();
    document.getElementById('quickNoteImageStatus').textContent = 'A imagem será removida ao salvar.';
}
function limparImagemNotaSemReferencias(id) {
    if (!id || appData.quickNotes.some(note => note.image?.id === id)) return;
    quickNoteImageCache.delete(id);
    window.kingCloud?.deleteReviewImage?.(id).catch(() => {});
}
let quickNoteImageObserver;
function carregarMiniaturaNotaRapida(button) {
    const img = button.querySelector('img[data-quick-image-thumb]');
    if (!img || button.dataset.imageLoading) return;
    button.dataset.imageLoading = 'true';
    obterImagemNotaRapida(img.dataset.quickImageThumb).then(image => {
        if (!img.isConnected) return;
        img.src = image.dataUrl;
        img.hidden = false;
        button.querySelector('.quick-note-image-placeholder')?.remove();
    }).catch(() => {
        if (!button.isConnected) return;
        const placeholder = button.querySelector('.quick-note-image-placeholder');
        if (placeholder) placeholder.textContent = 'Imagem indisponível';
    });
}
function carregarImagensNotasRapidas() {
    const buttons = document.querySelectorAll('#quickNotesList button[data-quick-image-id]');
    if (!('IntersectionObserver' in window)) { buttons.forEach(carregarMiniaturaNotaRapida); return; }
    quickNoteImageObserver ||= new IntersectionObserver(entries => {
        entries.filter(entry => entry.isIntersecting).forEach(entry => {
            quickNoteImageObserver.unobserve(entry.target);
            carregarMiniaturaNotaRapida(entry.target);
        });
    }, { rootMargin: '150px' });
    quickNoteImageObserver.disconnect();
    buttons.forEach(button => quickNoteImageObserver.observe(button));
}
function textoNotaFormatado(valor) {
    return escaparRevisaoHtml(String(valor || '')).replace(/`([^`\n]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
        .replace(/^\s*-\s+(.+)$/gm, '<span class="quick-note-list-line">• $1</span>')
        .replace(/\n/g, '<br>');
}
function formatarNotaRapida(tipo) {
    const input = document.getElementById('quickNoteText');
    if (!input) return;
    const start = input.selectionStart, end = input.selectionEnd;
    const selected = input.value.slice(start, end);
    const replacement = tipo === 'bold' ? `**${selected || 'texto'}**` : tipo === 'italic' ? `*${selected || 'texto'}*` : tipo === 'code' ? `\`${selected || 'fórmula'}\`` : selected ? selected.split('\n').map(line => `- ${line}`).join('\n') : '- item';
    input.setRangeText(replacement, start, end, 'select');
    input.focus();
}
function renderizarNotasRapidas() {
    const listaCadernos = document.getElementById('quickNoteBooksList');
    const listaNotas = document.getElementById('quickNotesList');
    if (!listaCadernos || !listaNotas) return;
    const cadernos = appData.quickNoteBooks || [];
    if (!cadernos.some(caderno => caderno.id === cadernoNotaAtivoId)) cadernoNotaAtivoId = cadernos[0]?.id || '';
    listaCadernos.innerHTML = cadernos.length ? cadernos.map(caderno => {
        const count = appData.quickNotes.filter(nota => nota.bookId === caderno.id).length;
        return `<div class="quick-book-row" data-quick-book-row="${escaparRevisaoHtml(caderno.id)}"><button type="button" class="quick-book-tab${caderno.id === cadernoNotaAtivoId ? ' active' : ''}" data-quick-book="${escaparRevisaoHtml(caderno.id)}" aria-current="${caderno.id === cadernoNotaAtivoId ? 'true' : 'false'}"><strong>${escaparRevisaoHtml(caderno.title)}</strong><small>${count} ${count === 1 ? 'anotação' : 'anotações'}</small></button><button type="button" class="quick-book-more" data-quick-book-menu="${escaparRevisaoHtml(caderno.id)}" aria-label="Opções de ${escaparRevisaoHtml(caderno.title)}">⋮</button></div>`;
    }).join('') : '<p class="quick-notes-empty">Nenhum tópico ainda. Crie o primeiro acima.</p>';
    const caderno = cadernos.find(item => item.id === cadernoNotaAtivoId);
    document.getElementById('quickNoteWorkspace').hidden = !caderno;
    document.getElementById('notesNoTopic').hidden = !!caderno;
    if (!caderno) { listaNotas.innerHTML = ''; quickNoteImageObserver?.disconnect(); return; }
    document.getElementById('quickBookCurrentTitle').textContent = caderno.title;
    const todas = appData.quickNotes.filter(nota => nota.bookId === caderno.id);
    const busca = String(document.getElementById('quickNoteSearch')?.value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
    const filtro = document.getElementById('quickNoteFilter')?.value || 'all';
    const notas = todas.filter(nota => (filtro === 'all' || (nota.type || 'normal') === filtro) && (!busca || `${nota.title || ''} ${nota.text || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').includes(busca)))
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
    document.getElementById('quickBookNoteCount').textContent = `${todas.length} ${todas.length === 1 ? 'anotação' : 'anotações'}`;
    listaNotas.innerHTML = notas.length ? notas.map(nota => {
        const tipo = Object.hasOwn(TIPOS_NOTA_RAPIDA, nota.type) ? nota.type : 'normal';
        let linhas = tipo === 'checklist' ? String(nota.text || '').split('\n').filter(Boolean).map((linha, indice) => `<label class="quick-note-check"><input type="checkbox" data-quick-check-note="${escaparRevisaoHtml(nota.id)}" data-quick-check-index="${indice}" ${nota.checkedLines?.[indice] ? 'checked' : ''}><span>${escaparRevisaoHtml(linha)}</span></label>`).join('') : `<p>${textoNotaFormatado(nota.text || '')}</p>`;
        if (nota.image?.id) linhas += `<button type="button" class="quick-note-image-button" data-quick-image-id="${escaparRevisaoHtml(nota.image.id)}" aria-label="Abrir imagem da anotação"><span class="quick-note-image-placeholder">Imagem anexada · toque para abrir</span><img class="quick-note-image-thumb" data-quick-image-thumb="${escaparRevisaoHtml(nota.image.id)}" alt="${escaparRevisaoHtml(nota.image.name || 'Imagem da anotação')}" hidden></button>`;
        const related = (nota.subjectIds || []).map(id => appData.cycleItems.find(item => String(item.id) === String(id))?.subject).filter(Boolean).join(' · ') || nota.subject || '';
        return `<article class="quick-note-item quick-note-type-${tipo}" ${tipo === 'postit' ? `style="--quick-note-color:${corNotaSegura(nota.color)}"` : ''}><div><span>${TIPOS_NOTA_RAPIDA[tipo]} · ${new Date(nota.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${related ? ` · ${escaparRevisaoHtml(related)}` : ''}</span>${nota.title ? `<h3>${escaparRevisaoHtml(nota.title)}</h3>` : ''}${linhas}</div><div class="quick-note-item-actions"><button type="button" data-quick-note-pin="${escaparRevisaoHtml(nota.id)}" aria-label="${nota.pinned ? 'Desafixar' : 'Fixar'} anotação" title="${nota.pinned ? 'Desafixar' : 'Fixar'}">${nota.pinned ? '◆' : '◇'}</button><button type="button" data-quick-note-edit="${escaparRevisaoHtml(nota.id)}" aria-label="Editar anotação" title="Editar anotação">✎</button><button type="button" data-quick-note-delete="${escaparRevisaoHtml(nota.id)}" aria-label="Excluir anotação" title="Excluir anotação">×</button></div></article>`;
    }).join('') : `<p class="quick-notes-empty">${todas.length ? 'Nenhuma anotação corresponde à busca.' : 'Nenhuma anotação neste tópico. Escreva a primeira acima.'}</p>`;
    carregarImagensNotasRapidas();
}
document.getElementById('quickNoteBooksList')?.addEventListener('click', event => {
    const menu = event.target.closest('[data-quick-book-menu]');
    if (menu) return abrirMenuCadernoNota(menu.dataset.quickBookMenu);
    const button = event.target.closest('[data-quick-book]');
    if (button) selecionarCadernoNota(button.dataset.quickBook);
});
document.getElementById('quickNoteBooksList')?.addEventListener('contextmenu', event => {
    const row = event.target.closest('[data-quick-book-row]');
    if (!row) return;
    event.preventDefault(); abrirMenuCadernoNota(row.dataset.quickBookRow);
});
document.getElementById('quickNotesList')?.addEventListener('click', event => {
    const image = event.target.closest('[data-quick-image-id]');
    if (image) return abrirImagemRevisao(image.dataset.quickImageId, image.querySelector('img')?.alt || 'Imagem da anotação');
    const edit = event.target.closest('[data-quick-note-edit]');
    const remove = event.target.closest('[data-quick-note-delete]');
    const pin = event.target.closest('[data-quick-note-pin]');
    if (edit) editarNotaRapida(edit.dataset.quickNoteEdit);
    else if (remove) excluirNotaRapida(remove.dataset.quickNoteDelete);
    else if (pin) { const nota = appData.quickNotes.find(item => item.id === pin.dataset.quickNotePin); if (nota) { nota.pinned = !nota.pinned; try { saveAppData(); renderizarNotasRapidas(); } catch { nota.pinned = !nota.pinned; showToast('Não foi possível fixar a anotação.', true); } } }
});
document.getElementById('quickNotesList')?.addEventListener('change', event => {
    const input = event.target.closest('[data-quick-check-note]'); if (!input) return;
    const nota = appData.quickNotes.find(item => item.id === input.dataset.quickCheckNote);
    if (!nota) return;
    const previous = structuredClone(nota.checkedLines || {});
    nota.checkedLines = { ...previous, [input.dataset.quickCheckIndex]: input.checked };
    try { saveAppData(); } catch { nota.checkedLines = previous; input.checked = !input.checked; showToast('Não foi possível salvar este item.', true); }
});
document.getElementById('quickNoteSearch')?.addEventListener('input', renderizarNotasRapidas);
document.getElementById('quickNoteFilter')?.addEventListener('change', renderizarNotasRapidas);
document.getElementById('quickNoteType')?.addEventListener('change', () => { document.getElementById('quickNoteColorField').hidden = document.getElementById('quickNoteType').value !== 'postit'; });
quickNoteSubjectPicker = window.KingSubjectPicker?.create(document.getElementById('quickNoteSubjectsPicker'), { subjects: () => appData.cycleItems, placeholder: 'Sem matéria vinculada', allowAll: false, label: 'Matérias relacionadas à anotação' });
function selecionarCadernoNota(id) {
    if (quickNoteImageSaving) return showToast('Aguarde a imagem terminar de salvar.', true);
    if (!appData.quickNoteBooks.some(caderno => caderno.id === id)) return;
    if (document.getElementById('quickNoteTitle').value.trim() || document.getElementById('quickNoteText').value.trim()) {
        if (!confirm('Trocar de tópico e descartar a anotação que ainda não foi salva?')) return;
    }
    cancelarEdicaoNotaRapida();
    cadernoNotaAtivoId = id;
    renderizarNotasRapidas();
}
function abrirMenuCadernoNota(id) {
    const caderno = appData.quickNoteBooks.find(item => item.id === id);
    if (!caderno) return;
    cadernoNotaMenuId = id;
    document.getElementById('quickBookMenuTitle').textContent = caderno.title;
    document.getElementById('quickBookMenu').showModal();
}
document.getElementById('quickBookMenu')?.addEventListener('click', event => {
    const action = event.target.closest('[data-book-action]')?.dataset.bookAction;
    if (!action) return;
    document.getElementById('quickBookMenu').close();
    if (action === 'cancel') return;
    selecionarCadernoNota(cadernoNotaMenuId);
    if (cadernoNotaAtivoId !== cadernoNotaMenuId) return;
    if (action === 'duplicate') duplicarCadernoNota();
    if (action === 'rename') editarCadernoNota();
    if (action === 'delete') excluirCadernoNota();
});
function duplicarCadernoNota() {
    if (quickNoteImageSaving) return showToast('Aguarde a imagem terminar de salvar.', true);
    const original = appData.quickNoteBooks.find(item => item.id === cadernoNotaAtivoId);
    if (!original) return;
    const previousBooks = appData.quickNoteBooks;
    const previousNotes = appData.quickNotes;
    const now = Date.now();
    const copyId = `caderno-${crypto.randomUUID()}`;
    const copy = { ...structuredClone(original), id: copyId, title: `${original.title} — Cópia`.slice(0, 60), createdAt: now, updatedAt: now };
    const notes = previousNotes.filter(item => item.bookId === original.id).map(item => ({ ...structuredClone(item), id: `nota-${crypto.randomUUID()}`, bookId: copyId, createdAt: now, updatedAt: now }));
    appData.quickNoteBooks = [...previousBooks, copy];
    appData.quickNotes = [...previousNotes, ...notes];
    try { saveAppData(); cadernoNotaAtivoId = copyId; renderizarNotasRapidas(); editarCadernoNota(); document.getElementById('quickBookName').select(); showToast('Caderno duplicado. Você pode renomeá-lo agora.'); }
    catch { appData.quickNoteBooks = previousBooks; appData.quickNotes = previousNotes; showToast('Não foi possível duplicar este caderno.', true); }
}
function cancelarEdicaoCadernoNota() {
    document.getElementById('quickNoteBookForm').reset();
    document.getElementById('quickBookEditId').value = '';
    document.getElementById('quickBookSaveButton').textContent = 'Criar tópico';
    document.getElementById('quickBookCancelButton').hidden = true;
}
function salvarCadernoNota(event) {
    event.preventDefault();
    const title = document.getElementById('quickBookName').value.trim();
    const editId = document.getElementById('quickBookEditId').value;
    if (!title) return;
    if (appData.quickNoteBooks.some(caderno => caderno.id !== editId && caderno.title.toLocaleLowerCase('pt-BR') === title.toLocaleLowerCase('pt-BR'))) return showToast('Já existe um tópico com esse nome.', true);
    const previous = JSON.parse(JSON.stringify(appData.quickNoteBooks));
    if (editId) {
        const caderno = appData.quickNoteBooks.find(item => item.id === editId);
        if (caderno) caderno.title = title;
    } else {
        cadernoNotaAtivoId = `caderno-${crypto.randomUUID()}`;
        appData.quickNoteBooks.push({ id: cadernoNotaAtivoId, title, createdAt: Date.now() });
    }
    try { saveAppData(); cancelarEdicaoCadernoNota(); renderizarNotasRapidas(); document.getElementById('quickNoteTitle').focus(); }
    catch { appData.quickNoteBooks = previous; renderizarNotasRapidas(); showToast('Não foi possível salvar o tópico.', true); }
}
function editarCadernoNota() {
    const caderno = appData.quickNoteBooks.find(item => item.id === cadernoNotaAtivoId);
    if (!caderno) return;
    document.getElementById('quickBookEditId').value = caderno.id;
    document.getElementById('quickBookName').value = caderno.title;
    document.getElementById('quickBookSaveButton').textContent = 'Salvar nome';
    document.getElementById('quickBookCancelButton').hidden = false;
    document.getElementById('quickBookName').focus();
}
function excluirCadernoNota() {
    if (quickNoteImageSaving) return showToast('Aguarde a imagem terminar de salvar.', true);
    const caderno = appData.quickNoteBooks.find(item => item.id === cadernoNotaAtivoId);
    if (!caderno || !confirm(`Apagar o tópico “${caderno.title}” e todas as anotações dele?`)) return;
    const previousBooks = appData.quickNoteBooks;
    const previousNotes = appData.quickNotes;
    const removedImageIds = previousNotes.filter(item => item.bookId === caderno.id).map(item => item.image?.id).filter(Boolean);
    appData.quickNoteBooks = previousBooks.filter(item => item.id !== caderno.id);
    appData.quickNotes = previousNotes.filter(item => item.bookId !== caderno.id);
    try { saveAppData(); removedImageIds.forEach(limparImagemNotaSemReferencias); cadernoNotaAtivoId = ''; cancelarEdicaoNotaRapida(); cancelarEdicaoCadernoNota(); renderizarNotasRapidas(); }
    catch { appData.quickNoteBooks = previousBooks; appData.quickNotes = previousNotes; showToast('Não foi possível apagar o tópico.', true); }
}
function cancelarEdicaoNotaRapida() {
    if (quickNoteImageSaving) return;
    quickNoteImageVersion++;
    quickNoteImageDraft = null;
    document.getElementById('quickNotesForm').reset();
    document.getElementById('quickNoteEditId').value = '';
    document.getElementById('quickNoteColorField').hidden = true;
    quickNoteSubjectPicker?.set([]);
    renderizarPreviaImagemNotaRapida();
    document.getElementById('quickNoteImageStatus').textContent = '';
    document.getElementById('quickNoteSaveButton').textContent = 'Adicionar anotação';
    document.getElementById('quickNoteCancelButton').hidden = true;
}
function editarNotaRapida(id) {
    if (quickNoteImageSaving) return showToast('Aguarde a imagem terminar de salvar.', true);
    const nota = appData.quickNotes.find(item => item.id === id && item.bookId === cadernoNotaAtivoId);
    if (!nota) return;
    document.getElementById('quickNoteEditId').value = nota.id;
    document.getElementById('quickNoteTitle').value = nota.title || '';
    document.getElementById('quickNoteText').value = nota.text || '';
    document.getElementById('quickNoteType').value = Object.hasOwn(TIPOS_NOTA_RAPIDA, nota.type) ? nota.type : 'normal';
    document.getElementById('quickNoteColor').value = corNotaSegura(nota.color);
    document.getElementById('quickNoteColorField').hidden = nota.type !== 'postit';
    quickNoteSubjectPicker?.set(nota.subjectIds || []);
    quickNoteImageVersion++;
    quickNoteImageDraft = nota.image ? { ...nota.image, nova: false } : null;
    renderizarPreviaImagemNotaRapida();
    document.getElementById('quickNoteImageStatus').textContent = '';
    document.getElementById('quickNoteSaveButton').textContent = 'Salvar anotação';
    document.getElementById('quickNoteCancelButton').hidden = false;
    document.getElementById('quickNoteTitle').focus();
}
async function salvarNotaRapida(event) {
    event.preventDefault();
    if (quickNoteImageSaving) return;
    if (!appData.quickNoteBooks.some(item => item.id === cadernoNotaAtivoId)) return;
    if (quickNoteImageProcessing) return showToast('Aguarde a imagem ficar pronta.', true);
    const bookId = cadernoNotaAtivoId;
    const title = document.getElementById('quickNoteTitle').value.trim();
    const text = document.getElementById('quickNoteText').value.trim();
    const type = document.getElementById('quickNoteType').value;
    const safeType = Object.hasOwn(TIPOS_NOTA_RAPIDA, type) ? type : 'normal';
    const color = corNotaSegura(document.getElementById('quickNoteColor').value);
    const subjectIds = quickNoteSubjectPicker?.get() || [];
    const subject = appData.cycleItems.find(item => String(item.id) === subjectIds[0])?.subject || '';
    const editId = document.getElementById('quickNoteEditId').value;
    if (!text) return showToast('Escreva a anotação antes de salvar.', true);
    const previous = JSON.parse(JSON.stringify(appData.quickNotes));
    const noteId = editId || `nota-${crypto.randomUUID()}`;
    const oldImageId = previous.find(item => item.id === editId)?.image?.id || '';
    let savedImage = quickNoteImageDraft?.nova ? null : quickNoteImageDraft ? normalizarImagemRevisao(quickNoteImageDraft) : null;
    quickNoteImageSaving = true;
    const submit = document.getElementById('quickNoteSaveButton');
    const cancel = document.getElementById('quickNoteCancelButton');
    submit.disabled = true; cancel.disabled = true; submit.textContent = quickNoteImageDraft?.nova ? 'Enviando imagem…' : 'Salvando…';
    try {
        if (quickNoteImageDraft?.nova) {
            if (!window.kingCloud?.saveReviewImage) throw new Error('A nuvem da imagem ainda não está disponível. Tente novamente.');
            savedImage = await window.kingCloud.saveReviewImage({ ...quickNoteImageDraft, reviewId: noteId });
            quickNoteImageCache.set(savedImage.id, { ...savedImage, dataUrl: quickNoteImageDraft.dataUrl });
        }
        if (editId) {
            const note = appData.quickNotes.find(item => item.id === editId && item.bookId === bookId);
            if (!note) throw new Error('Esta anotação não está mais disponível.');
            Object.assign(note, { title, text, type: safeType, color, subjectIds, subject, image: savedImage, updatedAt: Date.now() });
        } else appData.quickNotes.push({ id: noteId, bookId, title, text, type: safeType, color, subjectIds, subject, image: savedImage, createdAt: Date.now() });
        saveAppData();
        if (oldImageId && oldImageId !== savedImage?.id) limparImagemNotaSemReferencias(oldImageId);
        quickNoteImageSaving = false;
        cancelarEdicaoNotaRapida(); renderizarNotasRapidas(); showToast('Anotação salva.');
    } catch (error) {
        appData.quickNotes = previous;
        if (quickNoteImageDraft?.nova && savedImage?.id) {
            quickNoteImageCache.delete(savedImage.id);
            window.kingCloud?.deleteReviewImage?.(savedImage.id).catch(() => {});
        }
        document.getElementById('quickNoteImageStatus').textContent = error.message || 'Não foi possível salvar a imagem.';
        showToast('Não foi possível guardar a anotação. O texto permanece no formulário.', true);
    } finally {
        quickNoteImageSaving = false;
        submit.disabled = false; cancel.disabled = false;
        submit.textContent = editId ? 'Salvar anotação' : 'Adicionar anotação';
    }
}
function excluirNotaRapida(id) {
    if (quickNoteImageSaving) return showToast('Aguarde a imagem terminar de salvar.', true);
    if (!confirm('Excluir esta anotação?')) return;
    const previous = appData.quickNotes;
    const imageId = previous.find(item => item.id === id)?.image?.id;
    appData.quickNotes = previous.filter(nota => nota.id !== id);
    try { saveAppData(); limparImagemNotaSemReferencias(imageId); if (document.getElementById('quickNoteEditId').value === id) cancelarEdicaoNotaRapida(); renderizarNotasRapidas(); }
    catch { appData.quickNotes = previous; showToast('Não foi possível excluir a anotação.', true); }
}

window.kingMasterCloudBridge = {
    exportData: () => JSON.parse(JSON.stringify(appData)),
    timerRunning: () => Boolean(isRunning),
    resetForAccount: (profileName, accountUid) => {
        const fresh = { ...defaultAppData, accountUid: String(accountUid || ''), profileName: String(profileName || 'Estudante').trim().slice(0, 32) || 'Estudante', lastModifiedAt: Date.now() };
        localStorage.setItem('qg_pedro_data', JSON.stringify(fresh));
        timerPersistenceReady = false;
        localStorage.removeItem(window.KingTimerRecovery.KEY);
        sessionStorage.removeItem('kingMasterOpenTopic');
        sessionStorage.removeItem('kingMasterActiveSection');
        window.location.reload();
    },
    importData: (dados, accountUid) => {
        if (!dados || typeof dados !== 'object') return;
        window.kingMasterCloudBridge.importing = true;
        localStorage.setItem('qg_pedro_data', JSON.stringify({ ...defaultAppData, ...dados, accountUid: String(accountUid || '') }));
        // O fechamento causado pela importação não pode sobrescrever a versão da nuvem.
        timerPersistenceReady = false;
        localStorage.removeItem(window.KingTimerRecovery.KEY);
        sessionStorage.removeItem('kingMasterOpenTopic');
        sessionStorage.removeItem('kingMasterActiveSection');
        window.location.reload();
    },
    clearForSignOut: () => {
        timerPersistenceReady = false;
        localStorage.setItem('qg_pedro_data', JSON.stringify({ ...defaultAppData }));
        localStorage.removeItem(window.KingTimerRecovery.KEY);
        sessionStorage.removeItem('kingMasterOpenTopic');
        sessionStorage.removeItem('kingMasterActiveSection');
    }
};

// Zerar progresso (Ajustes): para o cronômetro e grava a versão zerada, que segue para a nuvem como qualquer outra alteração.
window.KingAccountReset = {
    ...(window.KingAccountReset || {}),
    aplicar: () => {
        clearInterval(timerInterval); isRunning = false; currentMode = 'estudo'; currentSeconds = 0;
        appData = window.KingAccountReset.zerarProgresso(appData, defaultAppData);
        localStorage.removeItem(window.KingTimerRecovery.KEY);
        saveAppData();
    }
};
function fecharMenuMovel() { /* o menu móvel virou a barra de baixo: nada para fechar */ }


function showSection(sectionId) {
    const secao = document.getElementById(sectionId);
    if (!secao?.classList.contains('content-section')) return;
    window.KingEstudo?.closeFocus?.();
    document.getElementById('settingsPanel')?.classList.remove('active');
    document.getElementById('kingSettingsBtn')?.setAttribute('aria-expanded', 'false');
    document.querySelectorAll('.content-section').forEach(s => {
        const ativa = s.id === sectionId;
        s.classList.toggle('active', ativa);
        s.setAttribute('aria-hidden', String(!ativa));
    });
    sessionStorage.setItem('kingMasterActiveSection', sectionId);
    document.title = 'King Master';
    window.scrollTo({ top: 0, behavior: 'auto' });

    if(sectionId === 'historico') renderizarHistorico();
    if(sectionId === 'planejamento') renderizarCiclo();
    if(sectionId === 'agendamento') renderizarAgendamento();
    if(sectionId === 'cronograma') window.KingSchedule?.render();
    if(sectionId === 'revisoes') renderizarRevisoes();
    if(['dashboard', 'agendamento', 'historico'].includes(sectionId)) window.KingStudyEvolution?.render?.();
    if(sectionId === 'flashcards') window.KingFlashcards?.render?.();
    if(sectionId === 'caderno-erros') renderizarCadernoErros();
    if(sectionId === 'simulados') renderizarSimulados();
    if(sectionId === 'redacao') renderizarRedacoes();
    if(sectionId === 'perfil') renderGamificacao();
    if(sectionId === 'notas') renderizarNotasRapidas();
    atualizarIndicadoresNavegacao();
    window.dispatchEvent(new CustomEvent('king-master-section', { detail: sectionId }));
    if (sectionId !== 'dashboard' && window.KingAbas && !window.KingAbas.prontas) window.KingAbas.abrir(sectionId);
}

function atualizarIndicadoresNavegacao() {
    const hoje = dataLocalISO();
    const compromissosHoje = (Array.isArray(appData.agendamentoItems) ? appData.agendamentoItems : []).filter(item => !item.completed && item.date === hoje).length;
    const revisoes = window.KingRevisoes?.view().today.length || 0;
    const erros = (appData.cadernoErrosItems || []).filter(item => item?.status !== 'dominado' && (!item?.proximaRevisao || item.proximaRevisao <= hoje)).length;
    // Flashcards de hoje: número discreto na aba deles, fora da fila de revisões.
    let cartoes = 0;
    try { cartoes = window.KingFlashcardsCore?.queue(appData)?.items?.length || 0; } catch { cartoes = 0; }
    for (const [id, total] of [['navAgendaBadge', compromissosHoje], ['navReviewBadge', revisoes], ['navErrorBadge', erros], ['navCardBadge', cartoes]]) {
        const badge = document.getElementById(id);
        if (!badge) continue;
        badge.textContent = total > 99 ? '99+' : String(total);
        badge.hidden = total < 1;
    }
}

function toggleSettings() {
    const aberto = document.getElementById('settingsPanel').classList.toggle('active');
    document.getElementById('kingSettingsBtn')?.setAttribute('aria-expanded', String(aberto));
    if (aberto) syncSettingsUI();
}

function syncSettingsUI() {
    const seletor = document.getElementById('colorPicker'), tema = document.getElementById('themeModeSelect');
    if (tema) tema.value = window.KingTheme.get();
    if (seletor) seletor.value = appData.themeColor || '#1d5fd1';
    document.querySelectorAll('.theme-circle').forEach(button => {
        button.setAttribute('aria-pressed', String(normalizarCorCss(button.style.backgroundColor) === String(appData.themeColor || '#1d5fd1').toLowerCase()));
    });
}

function normalizarCorCss(cor) {
    const partes = String(cor).match(/\d+/g);
    return partes?.length >= 3 ? `#${partes.slice(0, 3).map(valor => Number(valor).toString(16).padStart(2, '0')).join('')}` : String(cor).toLowerCase();
}

function aplicarCorDoSistema(hex) {
    const limpa = String(hex || '#1d5fd1').replace('#', '').padEnd(6, '0').slice(0, 6);
    const componentes = [0, 2, 4].map(indice => Number.parseInt(limpa.slice(indice, indice + 2), 16));
    if (componentes.some(Number.isNaN)) return aplicarCorDoSistema('#1d5fd1');
    const [r, g, b] = componentes;
    const misturar = (cor, destino, peso) => Math.round(cor * (1 - peso) + destino * peso);
    const paraHex = valores => `#${valores.map(valor => Math.max(0, Math.min(255, valor)).toString(16).padStart(2, '0')).join('')}`;
    const luminancia = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const raiz = document.documentElement.style;
    raiz.setProperty('--accent-color', `#${limpa}`);
    raiz.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
    raiz.setProperty('--accent-ink-light', paraHex(componentes.map(cor => misturar(cor, 0, luminancia > .42 ? .48 : .2))));
    raiz.setProperty('--accent-ink-dark', paraHex(componentes.map(cor => misturar(cor, 255, luminancia < .62 ? .38 : .12))));
    raiz.setProperty('--accent-on-solid', luminancia > .67 ? '#10141c' : '#ffffff');
    return `${r}, ${g}, ${b}`;
}

function previewTheme(hex) { 
    aplicarCorDoSistema(hex);
}

function setTheme(hex, rgb) { 
    const corRgb = aplicarCorDoSistema(hex);
    appData.themeColor = hex; 
    appData.themeColorRgb = corRgb || rgb;
    saveAppData(); 
    syncSettingsUI();
}

function handleColorPicker(hex) { 
    hex = hex.replace('#', ''); 
    const r = parseInt(hex.substring(0, 2), 16), g = parseInt(hex.substring(2, 4), 16), b = parseInt(hex.substring(4, 6), 16); 
    setTheme('#' + hex, `${r}, ${g}, ${b}`); 
}


// ==========================================
// LÓGICA DE MODAIS E EXCLUSÕES
// ==========================================
let itemToDelete = null, deleteType = '';

function fecharModal(id) { document.getElementById(id)?.classList.remove('active'); }

function abrirModalDeletar(tipo, id, titulo, msg, rotuloAcao = 'Apagar', perigoso = true) {
    itemToDelete = id; 
    deleteType = tipo; 
    document.getElementById('deleteConfirmTitle').textContent = titulo; 
    document.getElementById('deleteConfirmMessage').textContent = msg; 
    const botao = document.getElementById('deleteConfirmAction');
    if (botao) {
        botao.textContent = rotuloAcao;
        botao.classList.toggle('btn-danger', perigoso);
        botao.classList.toggle('primary', !perigoso);
    }
    document.getElementById('deleteConfirmModal').classList.add('active'); 
}

function fecharModalDeletar() { 
    fecharModal('deleteConfirmModal'); 
    const botao = document.getElementById('deleteConfirmAction');
    if (botao) { botao.textContent = 'Apagar'; botao.classList.add('btn-danger'); botao.classList.remove('primary'); }
    itemToDelete = null; 
    deleteType = ''; 
}

function descontarSessoesDosTotais(sessoes = []) {
    const removido = sessoes.reduce((total, item) => total + Math.max(0, Number(item?.tempoSegundos) || 0), 0);
    appData.totalStudySeconds = Math.max(0, Number(appData.totalStudySeconds || 0) - removido);
    sessoes.forEach(item => {
        const dataISO = dataHistoricoISO(item);
        const data = dataISOParaLocal(dataISO);
        if (!data || getMonday(data) !== appData.lastWeekStart) return;
        const indice = data.getDay() === 0 ? 6 : data.getDay() - 1;
        appData.weeklyChart[indice] = Math.max(0, Number(appData.weeklyChart[indice] || 0) - Math.max(0, Number(item.tempoSegundos) || 0));
    });
    return removido;
}

// Devolve ao histórico sessões apagadas por engano, somando de novo o tempo nos totais (o contrário de descontarSessoesDosTotais).
function devolverSessoesAoHistorico(sessoes = []) {
    const existentes = new Set(appData.historyItems.map(item => String(item.id)));
    const apagadas = new Set((appData.deletedSessionIds || []).map(String));
    const novas = sessoes.filter(item => item && item.id !== undefined && !existentes.has(String(item.id)) && !apagadas.has(String(item.id)));
    if (!novas.length) return 0;
    novas.forEach(item => {
        appData.historyItems.push(item);
        const segundos = Math.max(0, Number(item.tempoSegundos) || 0);
        appData.totalStudySeconds = Math.max(0, Number(appData.totalStudySeconds || 0)) + segundos;
        const data = dataISOParaLocal(dataHistoricoISO(item));
        if (!data || getMonday(data) !== appData.lastWeekStart) return;
        const indice = data.getDay() === 0 ? 6 : data.getDay() - 1;
        appData.weeklyChart[indice] = Math.max(0, Number(appData.weeklyChart[indice] || 0)) + segundos;
    });
    appData.historyItems.sort((a, b) => String(dataHistoricoISO(a)).localeCompare(String(dataHistoricoISO(b))) || (Number(a.id) || 0) - (Number(b.id) || 0));
    saveAppData();
    try { renderizarHistorico(); } catch { /* a tela se atualiza na próxima visita */ }
    return novas.length;
}
window.devolverSessoesAoHistorico = devolverSessoesAoHistorico;

// Sessão apagada não volta por sincronização nem por cópia antiga.
function removerSessoesApagadas() {
    if (!Array.isArray(appData.deletedSessionIds)) appData.deletedSessionIds = [];
    if (!appData.deletedSessionIds.length) return;
    const apagadas = new Set(appData.deletedSessionIds.map(String));
    if (appData.historyItems.some(item => apagadas.has(String(item?.id)))) appData.historyItems = appData.historyItems.filter(item => !apagadas.has(String(item?.id)));
}

// O bloco do cronograma concluído por esta sessão volta a ficar pendente. Devolve como desfazer.
function soltarBlocoDaSessao(sessao) {
    const mudancas = [];
    for (const semana of Object.values(appData.studySchedule?.weeks || {})) for (const bloco of semana?.blocks || []) {
        const r = bloco.result;
        if (!r || r.autoCompleted || String(bloco.subjectId) !== String(sessao.subjectId)) continue;
        const mesma = r.sessionId ? r.sessionId === String(sessao.sourceSessionId || '') : Math.abs((Number(r.completedAt) || 0) - Number(sessao.id)) < 5000;
        if (!mesma) continue;
        mudancas.push([bloco, { status: bloco.status, registered: bloco.registered, result: r }]);
        bloco.status = 'pending'; bloco.registered = false; delete bloco.result;
        for (const plano of appData.dayPlans || []) for (const item of plano.itens || []) if (String(item.blockId || '') === String(bloco.id) && item.estado === 'feito') { mudancas.push([item, { estado: 'feito' }]); item.estado = 'pendente'; }
    }
    return () => mudancas.forEach(([alvo, antes]) => Object.assign(alvo, antes));
}

// Sem nenhuma outra sessão do conteúdo, a revisão que nasceu dela (e ainda não foi respondida) sai junto. Devolve como desfazer.
function soltarRevisoesDasSessoes(sessoes) {
    const antes = appData.revisoesItems, trilhas = [], saem = new Set();
    const mesmo = (a, b) => normalizarRevisaoTexto(a) === normalizarRevisaoTexto(b);
    for (const sessao of sessoes) {
        const restante = appData.historyItems.some(item => sessao.topicId ? String(item.topicId || '') === String(sessao.topicId) : mesmo(item.materia, sessao.materia) && mesmo(item.assunto, sessao.assunto));
        if (restante || !(sessao.topicId || sessao.assunto)) continue;
        const minhas = antes.filter(item => revisaoEstaAtiva(item) && !item.dataManual && !item.respostas?.length && /^(trilha|sessao)/.test(item.origem || '')
            && (sessao.topicId && item.topicId ? String(item.topicId) === String(sessao.topicId) : mesmo(item.materia, sessao.materia) && mesmo(item.assunto, sessao.assunto)));
        const topico = sessao.topicId && window.KingTopicCore?.findById(appData, sessao.topicId)?.topic;
        const etapas = topico?.trilha?.etapas || [], respondida = etapas.some(etapa => etapa.status === 'concluida' || Number(etapa.tentativasFracas) > 0);
        if (topico?.trilha && !respondida) { trilhas.push([topico, topico.trilha]); topico.trilha = null; }
        minhas.filter(item => item.origem !== 'trilha' || !respondida).forEach(item => saem.add(item.id));
    }
    const tiradas = antes.filter(item => saem.has(item.id));
    appData.revisoesItems = antes.filter(item => !saem.has(item.id));
    return () => {
        const ids = new Set(appData.revisoesItems.map(item => item.id));
        appData.revisoesItems.push(...tiradas.filter(item => !ids.has(item.id)));
        trilhas.forEach(([topico, trilha]) => { const atual = window.KingTopicCore.findById(appData, topico.id)?.topic; if (atual && !atual.trilha) atual.trilha = trilha; });
    };
}

// Apaga sessões do histórico e tudo que dependia só delas. Dá para desfazer.
function apagarSessoes(ids = []) {
    const alvo = new Set(ids.map(String)), sessoes = appData.historyItems.filter(item => alvo.has(String(item.id)));
    if (!sessoes.length) return;
    sessoes.forEach(sessao => ajustarQuestoesDaSessao(sessao, -1));
    const blocos = sessoes.map(soltarBlocoDaSessao);
    appData.historyItems = appData.historyItems.filter(item => !alvo.has(String(item.id)));
    appData.deletedSessionIds = [...(appData.deletedSessionIds || []).filter(x => !alvo.has(String(x))), ...alvo].slice(-500);
    const devolverRevisoes = soltarRevisoesDasSessoes(sessoes);
    const atualizar = () => { window.KingSchedule?.reconcile?.(); renderizarHistorico(); renderizarCiclo(); renderizarRevisoes(); window.KingMaterias?.render(); window.KingDesempenho?.render(); window.KingHoje?.render?.(); atualizarIndicadoresNavegacao(); };
    saveAppData(); atualizar();
    mostrarDesfazer(sessoes.length === 1 ? `Sessão apagada: menos ${formatShortTime(Number(sessoes[0].tempoSegundos) || 0)}.` : `${sessoes.length} sessões apagadas.`, () => {
        appData.deletedSessionIds = (appData.deletedSessionIds || []).filter(x => !alvo.has(String(x)));
        sessoes.forEach(sessao => ajustarQuestoesDaSessao(sessao, 1));
        [...blocos].reverse().forEach(devolver => devolver());
        devolverRevisoes();
        devolverSessoesAoHistorico(sessoes); atualizar();
    });
}
function apagarDiaDoHistorico(chave) {
    const sessoes = appData.historyItems.filter(item => (dataHistoricoISO(item) || item.dataChave || 'sem-data') === chave);
    const total = formatShortTime(sessoes.reduce((n, item) => n + (Number(item.tempoSegundos) || 0), 0));
    abrirModalDeletar('history', sessoes.map(item => item.id), 'Apagar este dia?', `${pluralizar(sessoes.length, 'sessão será apagada', 'sessões serão apagadas')}, com ${total} no total.`);
}

// Totais de tempo sempre recalculados a partir das sessões, nunca guardados à parte.
function recalcularTotaisEstudo() {
    if (!window.KingStudyTotals) return;
    removerSessoesApagadas();
    const porId = new Map(appData.cycleItems.map(item => [String(item.id), item]));
    const porNome = new Map(appData.cycleItems.map(item => [normalizarRevisaoTexto(item.subject), item]));
    const entradas = appData.historyItems.map(item => {
        const materia = porId.get(String(item.subjectId || '')) || porNome.get(normalizarRevisaoTexto(item.materia));
        return { seconds: item.tempoSegundos, date: dataISOParaLocal(dataHistoricoISO(item)), subjectKey: materia ? String(materia.id) : '' };
    });
    // Sessões encerradas que aguardam registro e o cronômetro aberto contam até serem salvos ou descartados.
    (appData.pendingStudySessions || []).filter(item => !item.holdsTimer).forEach(item => entradas.push({ seconds: item.seconds, date: new Date(Number(item.createdAt) || Date.now()) }));
    const aberto = timerPersistenceReady ? (currentMode === 'estudo' ? currentSeconds : 0) : (appData.timerState?.mode === 'estudo' ? Number(appData.timerState.seconds) : 0);
    entradas.push({ seconds: aberto, date: new Date() });
    const totais = window.KingStudyTotals.compute(entradas);
    appData.totalStudySeconds = totais.total;
    appData.weeklyChart = totais.week;
    appData.lastWeekStart = totais.weekStart;
    appData.cycleItems.forEach(item => { item.executedMin = (totais.subjects[String(item.id)] || 0) / 60; });
}

function ajustarQuestoesDaSessao(sessao, sinal) {
    const materia = appData.cycleItems.find(item => String(item.id) === String(sessao.subjectId || ''))
        || appData.cycleItems.find(item => normalizarRevisaoTexto(item.subject) === normalizarRevisaoTexto(sessao.materia));
    const topico = materia?.topicos?.find(item => String(item.id) === String(sessao.topicId || ''));
    [materia, topico].filter(Boolean).forEach(alvo => ['questoes', 'acertos', 'erros'].forEach(campo => {
        const valor = Number(sessao[campo]) || 0;
        if (valor) alvo[campo] = Math.max(0, (Number(alvo[campo]) || 0) + sinal * valor);
    }));
}

function mostrarDesfazer(mensagem, desfazer, prazoMs = 8000) {
    document.getElementById('undoBar')?.remove();
    const barra = document.createElement('div');
    barra.id = 'undoBar';
    barra.className = 'undo-bar';
    barra.setAttribute('role', 'status');
    const texto = document.createElement('span');
    texto.textContent = mensagem;
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = 'Desfazer';
    const prazo = setTimeout(() => barra.remove(), prazoMs);
    botao.addEventListener('click', () => { clearTimeout(prazo); barra.remove(); desfazer(); });
    barra.append(texto, botao);
    document.body.append(barra);
}

function removerMateriaComRegistros(id) {
    const materia = appData.cycleItems.find(item => item.id === id);
    if (!materia) return false;
    const chave = normalizarRevisaoTexto(materia.subject);
    const sessoesRemovidas = appData.historyItems.filter(item => normalizarRevisaoTexto(item.materia) === chave);
    appData.historyItems = appData.historyItems.filter(item => normalizarRevisaoTexto(item.materia) !== chave);
    descontarSessoesDosTotais(sessoesRemovidas);
    const revisoesRemovidas = appData.revisoesItems.filter(item => normalizarRevisaoTexto(item.materia) === chave);
    appData.revisoesItems = appData.revisoesItems.filter(item => normalizarRevisaoTexto(item.materia) !== chave);
    revisoesRemovidas.forEach(item => { if (item.imagem?.id) window.kingCloud?.deleteReviewImage?.(item.imagem.id).catch(() => {}); });
    appData.pendingStudySessions = (appData.pendingStudySessions || []).map(sessao => String(sessao.subjectId) === String(id) ? { ...sessao, subjectId: '' } : sessao);
    if (String(appData.pendingStudySession?.subjectId || '') === String(id)) appData.pendingStudySession = { ...appData.pendingStudySession, subjectId: '' };
    if (String(document.getElementById('activeSubjectSelect')?.value || '') === String(id)) document.getElementById('activeSubjectSelect').value = '';
    appData.cycleItems = appData.cycleItems.filter(item => item.id !== id);
    return true;
}

function confirmarDelecao() {
    const tipo = deleteType; 
    const id = itemToDelete;
    fecharModalDeletar(); 
    
    if (tipo === 'personalSpace' || tipo === 'personalItem' || tipo === 'personalNote') {
        window.KingPersonalDevelopment?.confirmDelete?.(tipo, id);
    }
    else if (tipo === 'history') apagarSessoes([].concat(id));
    else if (tipo === 'agenda') { 
        appData.agendaItems = appData.agendaItems.filter(i => i.id !== id); 
        saveAppData(); 
        showToast('🗑️ Agendamento removido!'); 
    }
    else if (tipo === 'agendamentoTab') { 
        if (appData.agendamentoItems.some(i => i.id === id)) appData.calendarDeletedIds.push(String(id));
        appData.agendamentoItems = appData.agendamentoItems.filter(i => i.id !== id); 
        saveAppData(); renderizarAgendamento(); 
        window.kingCalendar?.syncIfConnected();
        showToast('🗑️ Compromisso removido!'); 
    }
    else if (tipo === 'simulado') { 
        const antes = { simulados: appData.simuladosItems, gerados: appData.generatedExams };
        const removido = appData.simuladosItems.find(i => i.id === id);
        if (removido?.generatedExamId) appData.generatedExams = appData.generatedExams.filter(item => item.id !== removido.generatedExamId);
        appData.simuladosItems = appData.simuladosItems.filter(i => i.id !== id); 
        try { saveAppData(); }
        catch { appData.simuladosItems = antes.simulados; appData.generatedExams = antes.gerados; showToast('Não foi possível excluir o simulado.', true); return; }
        renderizarSimulados(); window.KingMockExams?.renderDrafts?.();
        showToast('🗑️ Registo de simulado removido!'); 
    }
    else if (tipo === 'redacao') { 
        appData.redacaoItems = appData.redacaoItems.filter(i => i.id !== id); 
        saveAppData(); renderizarRedacoes(); 
        showToast('🗑️ Redação removida do histórico!'); 
    }
    else if (tipo === 'revisao') {
        const removida = appData.revisoesItems.find(i => i.id === id);
        if (removida?.origem === 'trilha') {
            const topico = encontrarAssuntoDaTrilha(removida)?.topic;
            if (topico) topico.trilha = null;
            appData.revisoesItems = appData.revisoesItems.filter(item => item.origem !== 'trilha' || String(item.topicId) !== String(removida.topicId) || item.status === 'revisado');
        }
        appData.revisoesItems = appData.revisoesItems.filter(i => i.id !== id);
        if (removida?.imagem?.id) window.kingCloud?.deleteReviewImage?.(removida.imagem.id).catch(() => {});
        saveAppData(); renderizarRevisoes();
        showToast('Revisão removida da caixa.');
    }
    else if (tipo === 'revisaoTag') {
        appData.revisaoTags = appData.revisaoTags.filter(tag => tag !== id);
        appData.revisoesItems.forEach(revisao => revisao.tags = (revisao.tags || []).filter(tag => tag !== id));
        saveAppData();
        cancelarEdicaoTagRevisao();
        renderGerenciadorTagsRevisao();
        renderTagsRevisaoSelecionaveis(obterTagsSelecionadasFormulario().filter(tag => tag !== id));
        renderizarRevisoes();
        showToast('Tag excluída das revisões.');
    }
    else if (tipo === 'prazo') {
        appData.prazos = (appData.prazos || []).filter(item => item.id !== Number(id));
        saveAppData(); window.KingStudyEvolution?.renderDeadlines?.();
        showToast('Prazo removido da Agenda.');
    }
    else if (tipo === 'cadernoErro') {
        const removido = appData.cadernoErrosItems.find(i => i.id === id);
        appData.cadernoErrosItems = appData.cadernoErrosItems.filter(i => i.id !== id);
        saveAppData(); renderizarCadernoErros();
        (removido?.imagens || []).forEach(imagem => {
            cadernoErroImagemCache.delete(imagem.id);
            window.kingCloud?.deleteErrorImage?.(imagem.id).catch(() => {});
        });
        showToast('Erro removido do caderno.');
    }
    else if (tipo === 'pendingSession') confirmarDescarteRegistroSessao(id);
}

function showToast(msg, isError = false) {
    const toast = document.getElementById('toastNotification'); 
    if(!toast) return;
    clearTimeout(showToast.hideTimer);
    toast.textContent = String(msg ?? '');
    toast.setAttribute('role', isError ? 'alert' : 'status');
    toast.setAttribute('aria-live', isError ? 'assertive' : 'polite');
    if(isError) toast.classList.add('toast-error'); else toast.classList.remove('toast-error');
    toast.classList.add('show'); 
    showToast.hideTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

const formatShortTime = sec => sec === 0 ? '0m' : (sec >= 3600 ? `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m` : `${Math.floor((sec % 3600) / 60)}m`);
const formatHistoryTime = sec => `${Math.floor(sec / 3600).toString().padStart(2, '0')}:${Math.floor((sec % 3600) / 60).toString().padStart(2, '0')}:${(sec % 60).toString().padStart(2, '0')}`;

function dataLocalISO(data = new Date()) {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}

function dataISOParaLocal(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor || '')) return null;
    const [ano, mes, dia] = valor.split('-').map(Number);
    const data = new Date(ano, mes - 1, dia);
    return Number.isNaN(data.getTime()) ? null : data;
}

function dataHistoricoISO(item) {
    if (item.dataISO && dataISOParaLocal(item.dataISO)) return item.dataISO;
    const partes = String(item.dataChave || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (partes) {
        // Os registos antigos guardavam janeiro como mês 0. Mantemos a compatibilidade sem alterar o histórico.
        return dataLocalISO(new Date(Number(partes[1]), Number(partes[2]), Number(partes[3])));
    }
    const dataId = new Date(Number(item.id));
    return Number.isNaN(dataId.getTime()) ? '' : dataLocalISO(dataId);
}

function reconciliarHistoricoComMateriasAtuais() {
    let tiposAntigosRemovidos = 0;
    appData.cycleItems = appData.cycleItems.map(item => {
        if (!item) return item;
        const materia = { ...item };
        if (Object.prototype.hasOwnProperty.call(materia, 'type')) { delete materia.type; tiposAntigosRemovidos++; }
        if (Array.isArray(materia.topicos)) materia.topicos = materia.topicos.map(topico => {
            if (!topico || typeof topico !== 'object') return topico;
            const atualizado = { ...topico };
            if (!Number.isInteger(Number(atualizado.nivelDominio))) {
                atualizado.nivelDominio = atualizado.dominio?.dominio ? 3 : (atualizado.dominio?.pratica ? 2 : (atualizado.dominio?.teoria || atualizado.vezesEstudado ? 1 : 0));
                tiposAntigosRemovidos++;
            }
            if (Object.prototype.hasOwnProperty.call(atualizado, 'dominio')) { delete atualizado.dominio; tiposAntigosRemovidos++; }
            atualizado.nivelDominio = Math.max(0, Math.min(3, Number(atualizado.nivelDominio) || 0));
            atualizado.concluido = atualizado.nivelDominio === 3;
            return atualizado;
        });
        return materia;
    });
    const materiasAtuais = new Set(appData.cycleItems.map(item => normalizarRevisaoTexto(item.subject)).filter(Boolean));
    const idsAtuais = new Set(appData.cycleItems.map(item => String(item.id)));
    const semMateria = new Set(['estudo livre', 'livre', 'sem materia', 'sem matéria']);
    const removidas = [];
    let normalizadas = 0;
    appData.historyItems = appData.historyItems.filter(item => {
        const chave = normalizarRevisaoTexto(item?.materia);
        if (semMateria.has(chave) || !chave) {
            if (item.materia !== 'Sem matéria' || item.tipo === 'Livre') normalizadas++;
            item.materia = 'Sem matéria';
            if (!item.tipo || item.tipo === 'Livre') item.tipo = 'Estudo';
            return true;
        }
        if (materiasAtuais.has(chave)) return true;
        // Só sai do histórico o registro ligado a uma matéria que foi excluída.
        // Registros sem matéria do ciclo (Redação, revisão geral, banco de questões, simulados) ficam.
        const vinculo = String(item?.subjectId ?? '');
        if (!vinculo || vinculo === 'mixed' || vinculo === 'redacao' || idsAtuais.has(vinculo)) return true;
        removidas.push(item);
        return false;
    });
    if (removidas.length) descontarSessoesDosTotais(removidas);
    if (!removidas.length && !normalizadas && !tiposAntigosRemovidos) return false;
    appData.lastModifiedAt = Date.now();
    try { localStorage.setItem('qg_pedro_data', JSON.stringify(appData)); } catch { /* A interface ainda ignora os órfãos nesta execução. */ }
    return true;
}

reconciliarHistoricoComMateriasAtuais();
recalcularTotaisEstudo();

function obterDiasDeEstudo() {
    const dias = new Set(appData.historyItems.filter(item => (item.tempoSegundos || 0) > 0).map(dataHistoricoISO).filter(Boolean));
    // Desafio relâmpago dos Flashcards também acende o Foguinho.
    for (const dia of globalThis.KingFlashcardsCore?.challengeDays?.(appData) || []) dias.add(dia);
    return dias;
}

function calcularSequenciaAtual() {
    const estudados = obterDiasDeEstudo();
    const hoje = new Date(); hoje.setHours(12, 0, 0, 0);
    let cursor = new Date(hoje);
    let sequencia = 0;
    for (let i = 0; i < 730; i++) {
        const iso = dataLocalISO(cursor);
        const diaSemana = cursor.getDay();
        const estudou = estudados.has(iso);
        if (diaSemana === 0) {
            // Domingo é neutro: não soma nem quebra.
        } else if (diaSemana === 6) {
            // Sábado é opcional: soma quando usado, mas a ausência não quebra.
            if (estudou) sequencia++;
        } else if (estudou) {
            sequencia++;
        } else if (iso !== dataLocalISO(hoje)) {
            break;
        }
        cursor.setDate(cursor.getDate() - 1);
    }
    return sequencia;
}

const formatarNumero = valor => Math.round(valor).toLocaleString('pt-BR');


function registrarBonusLoginDiario() {
    const hoje = dataLocalISO();
    if (!appData.xpLoginDates.includes(hoje)) {
        appData.xpLoginDates.push(hoje);
        appData.lastModifiedAt = Date.now();
        localStorage.setItem('qg_pedro_data', JSON.stringify(appData));
    }
}

function calcularGamificacao() {
    // XP por progresso: acertos, erros, revisões, conteúdos e simulados. O tempo do cronômetro não dá XP.
    const xpTotal = window.KingProgressCore.total(window.KingProgressCore.counts(appData, window.KingChecklistCore.done));
    return { xpTotal, nivel: window.KingProgressCore.level(xpTotal).level, sequencia: calcularSequenciaAtual() };
}

function obterIniciaisPerfil() {
    return appData.profileName.split(/\s+/).filter(Boolean).slice(0, 2).map(parte => parte[0]).join('').toUpperCase() || 'PR';
}

function aplicarFotoPerfil() {
    const iniciais = obterIniciaisPerfil();
    ['profileAvatarFallback', 'profileIdentityAvatarFallback'].forEach(id => {
        const fallback = document.getElementById(id);
        if (fallback) fallback.textContent = iniciais;
    });
    ['profileAvatarImage', 'profileIdentityAvatarImage'].forEach(id => {
        const imagem = document.getElementById(id);
        if (!imagem) return;
        imagem.alt = `Foto de perfil de ${appData.profileName}`;
        if (appData.profilePhoto) {
            imagem.src = appData.profilePhoto;
            imagem.classList.add('has-photo');
        } else {
            imagem.removeAttribute('src');
            imagem.classList.remove('has-photo');
        }
    });
    const banner = document.getElementById('profileBannerImage');
    const bannerCard = document.getElementById('profileIdentityCover');
    const bannerSource = appData.profileBanner || '';
    if (banner) {
        if (bannerSource) {
            banner.src = bannerSource;
            banner.classList.add('has-banner');
        } else {
            banner.removeAttribute('src');
            banner.classList.remove('has-banner');
        }
    }
    bannerCard?.classList.toggle('has-banner', Boolean(bannerSource));
    const removePhoto = document.querySelector('.profile-avatar-remove');
    const removeBanner = document.querySelector('.profile-banner-remove');
    if (removePhoto) removePhoto.hidden = !appData.profilePhoto;
    if (removeBanner) removeBanner.hidden = !appData.profileBanner;
    document.querySelectorAll('.pf-avatar').forEach(el => el.setAttribute('aria-label', `Foto de perfil de ${appData.profileName}`));
}

function removerImagemPerfil(tipo) {
    const field = tipo === 'banner' ? 'profileBanner' : tipo === 'photo' ? 'profilePhoto' : '';
    if (!field || !appData[field]) return;
    const nome = field === 'profileBanner' ? 'banner' : 'foto';
    if (!confirm(`Remover ${nome} do perfil? O visual padrão será usado.`)) return;
    const previous = appData[field];
    appData[field] = '';
    try { saveAppData(); aplicarFotoPerfil(); showToast(`${nome === 'banner' ? 'Banner' : 'Foto'} removido(a).`); }
    catch { appData[field] = previous; aplicarFotoPerfil(); showToast(`Não foi possível remover ${nome}.`, true); }
}

function aplicarIdentidadePerfil() {
    const nome = appData.profileName || 'Estudante';
    const bio = appData.profileBio || 'Sem bio por enquanto.';
    const nomeExibido = document.getElementById('profileDisplayName');
    const bioExibida = document.getElementById('profileDisplayBio');
    const nomeInput = document.getElementById('profileNameInput');
    const bioInput = document.getElementById('profileBioInput');
    if (nomeExibido) nomeExibido.textContent = nome;
    if (bioExibida) bioExibida.textContent = bio;
    if (nomeInput && document.activeElement !== nomeInput) nomeInput.value = nome;
    if (bioInput && document.activeElement !== bioInput) bioInput.value = appData.profileBio || '';
    atualizarContadorBio();
    aplicarFotoPerfil();
}

function atualizarContadorBio() {
    const input = document.getElementById('profileBioInput');
    const contador = document.getElementById('profileBioCount');
    if (input && contador) contador.textContent = String(input.value.length);
}

function toggleEditorPerfil(forcar) {
    const form = document.getElementById('profileIdentityForm');
    const botao = document.getElementById('profileEditToggle');
    if (!form || !botao) return;
    const abrir = typeof forcar === 'boolean' ? forcar : form.hidden;
    form.hidden = !abrir;
    botao.setAttribute('aria-expanded', String(abrir));
    botao.textContent = abrir ? 'Fechar edição' : 'Editar perfil';
    if (abrir) {
        aplicarIdentidadePerfil();
        document.getElementById('profileNameInput')?.focus();
    }
}

function salvarIdentidadePerfil(event) {
    event.preventDefault();
    const nome = document.getElementById('profileNameInput')?.value.trim().replace(/\s+/g, ' ') || '';
    const bio = document.getElementById('profileBioInput')?.value.trim() || '';
    if (nome.length < 2) {
        showToast('O nome precisa ter pelo menos 2 caracteres.', true);
        return;
    }
    appData.profileName = nome.slice(0, 32);
    appData.profileBio = bio.slice(0, 190);
    saveAppData();
    aplicarIdentidadePerfil();
    toggleEditorPerfil(false);
    showToast('✓ Perfil atualizado e salvo automaticamente');
}

async function alterarFotoPerfil(event) {
    const input = event.target;
    const arquivo = input.files?.[0];
    if (!arquivo) return;
    const extensoes = { 'image/png': /\.png$/i, 'image/jpeg': /\.(jpg|jpeg)$/i, 'image/webp': /\.webp$/i };
    if (!extensoes[arquivo.type]?.test(arquivo.name) || arquivo.size < 1 || await tipoRealAnexo(arquivo).catch(() => '') !== arquivo.type) {
        showToast('Escolha um arquivo de imagem válido.', true);
        input.value = '';
        return;
    }
    if (arquivo.size > 15 * 1024 * 1024) {
        showToast('A imagem deve ter no máximo 15 MB.', true);
        input.value = '';
        return;
    }

    const enderecoTemporario = URL.createObjectURL(arquivo);
    const imagemOriginal = new Image();
    imagemOriginal.onload = () => {
        if (!imagemOriginal.naturalWidth || !imagemOriginal.naturalHeight || imagemOriginal.naturalWidth > 10000 || imagemOriginal.naturalHeight > 10000) {
            URL.revokeObjectURL(enderecoTemporario); input.value = ''; showToast('A imagem tem dimensões incompatíveis.', true); return;
        }
        const lado = Math.min(imagemOriginal.naturalWidth, imagemOriginal.naturalHeight);
        const origemX = (imagemOriginal.naturalWidth - lado) / 2;
        const origemY = (imagemOriginal.naturalHeight - lado) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const contexto = canvas.getContext('2d');
        contexto.drawImage(imagemOriginal, origemX, origemY, lado, lado, 0, 0, 512, 512);
        appData.profilePhoto = canvas.toDataURL('image/jpeg', 0.82);
        saveAppData();
        aplicarIdentidadePerfil();
        showToast('✓ Foto atualizada e salva automaticamente');
        URL.revokeObjectURL(enderecoTemporario);
        input.value = '';
    };
    imagemOriginal.onerror = () => {
        URL.revokeObjectURL(enderecoTemporario);
        input.value = '';
        showToast('Não foi possível abrir essa imagem.', true);
    };
    imagemOriginal.src = enderecoTemporario;
}

async function alterarBannerPerfil(event) {
    const input = event.target;
    const arquivo = input.files?.[0];
    if (!arquivo) return;
    const extensoes = { 'image/png': /\.png$/i, 'image/jpeg': /\.(jpg|jpeg)$/i, 'image/webp': /\.webp$/i };
    if (!extensoes[arquivo.type]?.test(arquivo.name) || arquivo.size < 1 || await tipoRealAnexo(arquivo).catch(() => '') !== arquivo.type || arquivo.size > 15 * 1024 * 1024) {
        showToast(arquivo.size > 15 * 1024 * 1024 ? 'O banner deve ter no máximo 15 MB.' : 'Escolha uma imagem válida.', true);
        input.value = '';
        return;
    }
    const enderecoTemporario = URL.createObjectURL(arquivo);
    const imagemOriginal = new Image();
    imagemOriginal.onload = () => {
        if (!imagemOriginal.naturalWidth || !imagemOriginal.naturalHeight || imagemOriginal.naturalWidth > 10000 || imagemOriginal.naturalHeight > 10000) {
            URL.revokeObjectURL(enderecoTemporario); input.value = ''; showToast('O banner tem dimensões incompatíveis.', true); return;
        }
        const proporcao = 1280 / 420;
        let origemX = 0, origemY = 0, largura = imagemOriginal.naturalWidth, altura = imagemOriginal.naturalHeight;
        if (largura / altura > proporcao) {
            largura = altura * proporcao;
            origemX = (imagemOriginal.naturalWidth - largura) / 2;
        } else {
            altura = largura / proporcao;
            origemY = (imagemOriginal.naturalHeight - altura) / 2;
        }
        const canvas = document.createElement('canvas');
        canvas.width = 1280;
        canvas.height = 420;
        canvas.getContext('2d').drawImage(imagemOriginal, origemX, origemY, largura, altura, 0, 0, canvas.width, canvas.height);
        appData.profileBanner = canvas.toDataURL('image/jpeg', 0.76);
        saveAppData();
        aplicarFotoPerfil();
        showToast('✓ Banner atualizado e salvo na sua conta');
        URL.revokeObjectURL(enderecoTemporario);
        input.value = '';
    };
    imagemOriginal.onerror = () => {
        URL.revokeObjectURL(enderecoTemporario);
        input.value = '';
        showToast('Não foi possível abrir essa imagem.', true);
    };
    imagemOriginal.src = enderecoTemporario;
}

function renderGamificacao() {
    aplicarIdentidadePerfil();
    window.KingProgress?.refresh();
}

function updateDashboardStats() {
    if (typeof recalcularTotaisEstudo === 'function') recalcularTotaisEstudo();
    renderGamificacao();
}

let timerInterval, isRunning = false, currentMode = 'estudo', currentSeconds = 0, descansoTempoAtual = 5;
let lastTickTime = 0;
let alarmTriggered = false;
let lastTimerCloudSave = 0;
const alarmAudio = document.getElementById('alarmAudio'), stopAlarmBtn = document.getElementById('stopAlarmBtn'), timerGoalActions = document.getElementById('timerGoalActions'), timeDisplay = document.getElementById('timeDisplay'), playPauseBtn = document.getElementById('playPauseBtn'), progressRing = document.getElementById('progressRing'), circ = 2 * Math.PI * 135;
let alarmAudioContext = null, alarmLoopTimer = null;
if(progressRing) progressRing.style.strokeDasharray = circ;

const getTargetSeconds = () => currentMode === 'descanso' ? descansoTempoAtual * 60 : ((parseInt(document.getElementById('inputHours').value) || 0) * 3600) + ((parseInt(document.getElementById('inputMinutes').value) || 0) * 60) + (parseInt(document.getElementById('inputSeconds').value) || 0);
const sincronizarTempo = () => { if (!isRunning) updateProgress(); if (timerPersistenceReady) persistTimerCheckpoint(); };

function captureTimerState() {
    return { mode: currentMode, seconds: currentSeconds, running: isRunning,
        lastTickAt: isRunning ? lastTickTime : 0, goalNotified: alarmTriggered,
        restMinutes: descansoTempoAtual, subjectId: document.getElementById('activeSubjectSelect').value,
        target: ['inputHours', 'inputMinutes', 'inputSeconds'].map(id => Math.max(0, Number(document.getElementById(id).value) || 0)) };
}

function persistTimerCheckpoint() {
    if (!timerPersistenceReady) return;
    const status = document.getElementById('timerSaveStatus');
    try {
        localStorage.setItem(window.KingTimerRecovery.KEY, JSON.stringify(window.KingTimerRecovery.capture(appData, captureTimerState())));
        if (status) { status.textContent = isRunning ? '● Tempo protegido automaticamente neste dispositivo' : '● Sessão protegida · você pode fechar e voltar'; status.dataset.state = 'saved'; }
    } catch {
        if (status) { status.textContent = 'Não foi possível salvar neste navegador. Evite fechar a aba e exporte seu progresso.'; status.dataset.state = 'error'; }
    }
}

function restoreTimerSession() {
    const saved = appData.timerState;
    let retomado = false;
    if (window.KingTimerRecovery.validState(saved)) {
        currentMode = saved.mode;
        currentSeconds = Math.floor(saved.seconds);
        descansoTempoAtual = saved.restMinutes;
        ['inputHours', 'inputMinutes', 'inputSeconds'].forEach((id, index) => document.getElementById(id).value = saved.target[index]);
        const subject = document.getElementById('activeSubjectSelect');
        subject.value = appData.cycleItems.some(item => String(item.id) === saved.subjectId) ? saved.subjectId : '';
        atualizarSeletorDeMaterias();
        alarmTriggered = Boolean(saved.goalNotified);
        if (saved.running && Number(saved.lastTickAt) > 0) {
            const agora = Date.now();
            const desde = Math.min(agora, Number(saved.lastTickAt));
            const segundosAusente = Math.max(0, Math.floor((agora - desde) / 1000));
            if (currentMode === 'estudo' && segundosAusente) {
                currentSeconds += segundosAusente;
                window.KingTimerRecovery.creditStudy(appData, desde, desde + segundosAusente * 1000);
            } else if (currentMode === 'descanso' && segundosAusente) currentSeconds = Math.max(0, currentSeconds - segundosAusente);
            lastTickTime = agora;
            isRunning = currentMode === 'estudo' || currentSeconds > 0;
            retomado = isRunning;
            if (retomado) {
                timerInterval = setInterval(tickTimer, 500);
                playPauseBtn.innerHTML = '&#10074;&#10074;';
                const target = getTargetSeconds();
                if (currentMode === 'estudo' && target > 0 && segundosDoBloco() >= target && !alarmTriggered) {
                    alarmTriggered = true;
                    triggerAlarm();
                    notificarMetaTimer();
                }
                showToast('⏱ Cronômetro retomado com o tempo passado fora do app.');
            }
        } else if (currentSeconds > 0) showToast('⏱ Sessão recuperada e pausada. Aperte ▶ para continuar.');
    }
    if (!retomado) isRunning = false;
    timerPersistenceReady = true;
    updateProgress();
    toggleBotaoStopHistorico();
    if (retomado) { try { saveAppData(); } catch { persistTimerCheckpoint(); } }
    else persistTimerCheckpoint();
    renderizarAvisoSessaoPendente();
}

/* Relógio do bloco: trocar Teoria/Questões/Revisão ou o assunto guarda o trecho (cada um com seu tipo),
   mas o relógio visível, a meta e o "Faltam" contam o bloco inteiro: trechos guardados + o que está correndo. */
function segundosGuardadosDoBloco() {
    const grupo = appData.studySegment?.grupo;
    if (currentMode !== 'estudo' || !grupo) return 0;
    return (appData.pendingStudySessions || []).filter(sessao => sessao.grupo === grupo).reduce((total, sessao) => total + (Number(sessao.seconds) || 0), 0);
}
function segundosDoBloco() { return currentMode === 'estudo' ? Math.max(0, currentSeconds) + segundosGuardadosDoBloco() : currentSeconds; }

function updateProgress() {
    if(!timeDisplay) return;
    if (currentSeconds < 0) currentSeconds = 0;
    const bloco = segundosDoBloco();
    timeDisplay.textContent = formatHistoryTime(bloco);
    const target = getTargetSeconds();
    let pct = target > 0 ? (currentMode === 'estudo' ? bloco / target : (target - currentSeconds) / target) : (currentMode === 'estudo' ? 0 : 1);
    if(progressRing) progressRing.style.strokeDashoffset = currentMode === 'estudo' ? circ - (Math.max(0, Math.min(1, pct)) * circ) : (circ - (Math.max(0, Math.min(1, pct)) * circ));
    
    if (isRunning) {
        const icone = currentMode === 'estudo' ? '⏱️' : '☕';
        // Com o tempo escondido, a aba do navegador também não mostra quanto falta.
        document.title = (typeof window !== "undefined" && window.kingTempoEscondido === true) ? `${icone} ${currentMode === 'estudo' ? 'Estudando' : 'Descansando'} - King Master` : `${icone} ${formatHistoryTime(segundosDoBloco())} - King Master`;
    } else {
        document.title = "King Master";
    }
}

function toggleBotaoStopHistorico() {
    const show = currentMode === 'estudo' && currentSeconds > 0;
    const botao = document.getElementById('endSessionBtnDash');
    if (botao && window.KingEstudo === undefined) botao.hidden = !show;
}

function renderizarAvisoSessaoPendente() {
    const card = document.getElementById('pendingSessionCard');
    if (!card) return;
    const fila = sincronizarFilaSessoesPendentes();
    const pendente = fila[0];
    card.hidden = !(pendente && Number(pendente.seconds) >= 5);
    const titulo = card.querySelector?.('strong');
    const detalhe = card.querySelector?.('small');
    if (titulo && pendente) titulo.textContent = fila.length === 1 ? 'Existe uma sessão protegida' : `${fila.length} sessões protegidas`;
    if (detalhe && pendente) detalhe.textContent = `${formatHistoryTime(pendente.seconds)} aguardando registro${fila.length > 1 ? ` · mais ${fila.length - 1} na fila` : ''}.`;
}

function sincronizarFilaSessoesPendentes() {
    const fila = Array.isArray(appData.pendingStudySessions) ? appData.pendingStudySessions : [];
    const vistos = new Set();
    appData.pendingStudySessions = fila.filter(sessao => {
        const id = String(sessao?.id || '');
        if (!id || vistos.has(id) || Number(sessao?.seconds) < 5 || appData.resolvedStudySessionIds?.includes(id)) return false;
        vistos.add(id);
        return true;
    });
    appData.pendingStudySession = appData.pendingStudySessions[0] || null;
    return appData.pendingStudySessions;
}

function obterSessaoPendenteAtual() {
    return sincronizarFilaSessoesPendentes()[0] || null;
}

function removerSessaoPendente(id) {
    const alvo = String(id || '');
    appData.pendingStudySessions = sincronizarFilaSessoesPendentes().filter(sessao => String(sessao.id) !== alvo);
    appData.pendingStudySession = appData.pendingStudySessions[0] || null;
}

function dataFuturaRegistro(dias = 1) {
    const data = new Date();
    data.setHours(12, 0, 0, 0);
    data.setDate(data.getDate() + Math.max(1, Number(dias) || 1));
    return dataLocalISO(data);
}

function criarRevisaoAutomaticaRegistro(materia, assunto, dias = 1, origem = 'sessao-automatica') {
    const materiaSegura = String(materia || 'Sem matéria').trim();
    const assuntoSeguro = String(assunto || '').trim();
    if (!assuntoSeguro) return false;
    if (appData.revisoesItems.some(item => item.dominadoEm
        && normalizarRevisaoTexto(item.materia) === normalizarRevisaoTexto(materiaSegura)
        && normalizarRevisaoTexto(item.assunto) === normalizarRevisaoTexto(assuntoSeguro))) return false;
    const dataAlvo = dataFuturaRegistro(dias);
    const duplicada = appData.revisoesItems.some(item => item.status !== 'revisado'
        && normalizarRevisaoTexto(item.materia) === normalizarRevisaoTexto(materiaSegura)
        && normalizarRevisaoTexto(item.assunto) === normalizarRevisaoTexto(assuntoSeguro)
        && item.dataAlvo === dataAlvo);
    if (duplicada) return false;
    appData.revisoesItems.push(normalizarItemRevisao({ id: Date.now() + Math.floor(Math.random() * 1000), materia: materiaSegura, assunto: assuntoSeguro,
        motivos: ['reforcar'], dataEstudo: dataLocalISO(new Date()), dataAlvo, origem, tags: [], atualizadoEm: Date.now(), status: 'pendente', criadoEm: Date.now() }));
    return true;
}

function encontrarAssuntoDaTrilha(revisao) {
    return revisao?.topicId ? window.KingTopicCore?.findById(appData, revisao.topicId) : null;
}

function dataProvaParaTrilha() {
    return [appData.studentPlan?.examDate, appData.studentPlan?.examDate2].filter(data => /^\d{4}-\d{2}-\d{2}$/.test(data || '') && data >= dataLocalISO()).sort()[0] || '';
}

function sincronizarEspelhoTrilha(materia, topico) {
    const etapa = window.KingReviewTrailCore?.active(topico);
    if (!etapa) return null;
    let espelho = appData.revisoesItems.find(item => item.origem === 'trilha' && String(item.topicId) === String(topico.id) && Number(item.trilhaEtapa) === etapa.numero);
    if (!espelho && etapa.numero === 1) {
        espelho = appData.revisoesItems.find(item => item.status !== 'revisado' && item.dataAlvo === etapa.dataPrevista
            && (String(item.topicId || '') === String(topico.id) || (normalizarRevisaoTexto(item.materia) === normalizarRevisaoTexto(materia.subject) && normalizarRevisaoTexto(item.assunto) === normalizarRevisaoTexto(topico.nome)))
            && /sessao|topico-rapido|recuperacao-ativa/.test(item.origem || ''));
        if (espelho) { espelho.topicId = topico.id; espelho.origem = 'trilha'; espelho.trilhaEtapa = 1; }
    }
    if (!espelho) {
        const agora = Date.now();
        espelho = normalizarItemRevisao({ id: agora + Math.floor(Math.random() * 1000), materia: materia.subject, materiaIds: [materia.id], assunto: topico.nome,
            topicId: topico.id, trilhaEtapa: etapa.numero, origem: 'trilha', dataEstudo: dataLocalISO(), dataAlvo: etapa.dataPrevista,
            motivos: ['reforcar'], status: 'pendente', prioridade: etapa.tentativasFracas ? 'alta' : 'media', criadoEm: agora });
        appData.revisoesItems.push(espelho);
    } else {
        // Data escolhida à mão nunca é trocada pela trilha.
        if (!espelho.dataManual) espelho.dataAlvo = etapa.dataPrevista;
        espelho.status = etapa.tentativasFracas ? 'fraco' : 'pendente';
        if (etapa.tentativasFracas) espelho.prioridade = 'alta';
    }
    return espelho;
}

function iniciarTrilhaAssunto(materia, topico, intervaloInicial = null) {
    if (!materia || !topico || !window.KingReviewTrailCore) return false;
    if (topico.trilha?.etapas?.length) return false;
    const intervalos = [...(appData.studyLogging.reviewTrail || [1, 7, 15, 30])];
    if (intervaloInicial && Number(intervaloInicial) > 0) intervalos[0] = Number(intervaloInicial);
    window.KingReviewTrailCore.start(topico, intervalos, dataLocalISO(), dataProvaParaTrilha());
    sincronizarEspelhoTrilha(materia, topico);
    return true;
}

function atualizarTopicoAposEstudo(materia, assunto, topicId = '') {
    if (!materia || !assunto) return null;
    if (!Array.isArray(materia.topicos)) materia.topicos = [];
    let topico = (topicId ? materia.topicos.find(item => String(item.id) === String(topicId)) : null)
        || materia.topicos.find(item => normalizarRevisaoTexto(item.nome) === normalizarRevisaoTexto(assunto));
    if (!topico) {
        topico = { id: window.KingTopicCore.makeId('assunto'), nome: String(assunto).trim().slice(0, 100), concluido: false, prioridade: 'media', nivelDominio: 1, notas: '' };
        materia.topicos.push(topico);
    }
    topico.nivelDominio = Math.max(1, obterNivelDominioTopico(topico));
    delete topico.dominio;
    topico.concluido = topico.nivelDominio === 3;
    topico.ultimoEstudoEm = Date.now();
    topico.vezesEstudado = (Number(topico.vezesEstudado) || 0) + 1;
    return topico;
}

function criarItemHistoricoRegistro({ segundos = 0, materia = 'Sem matéria', assunto = '', cor = '#515154', tipo = 'Estudo', comentario = '', atividade = 'estudo', registroRapido = false, data = null }) {
    const d = data || new Date(), usados = new Set(appData.historyItems.map(item => Number(item.id)));
    let id = Date.now() + Math.floor(Math.random() * 1000);
    while (usados.has(id)) id++;
    return { id, dataISO: dataLocalISO(d), dataChave: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
        diaNum: d.getDate().toString().padStart(2, '0'), mesAno: `${['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'][d.getMonth()]}/${d.getFullYear().toString().slice(-2)}`,
        diaStr: ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'][d.getDay()], materia, assunto, tempoSegundos: Number(segundos) || 0, cor, tipo, comentario, atividade, registroRapido };
}

function registrarSessao(segundos, detalhes = null) {
    if(segundos < 5) return false;
    if (!Array.isArray(appData.resolvedStudySessionIds)) appData.resolvedStudySessionIds = [];
    const sessaoOrigem = detalhes?.pendingSession || obterSessaoPendenteAtual() || null;
    const sourceSessionId = String(sessaoOrigem?.id || '');
    if (sourceSessionId && (appData.resolvedStudySessionIds.includes(sourceSessionId)
        || appData.historyItems.some(item => String(item.sourceSessionId || '') === sourceSessionId))) {
        removerSessaoPendente(sourceSessionId);
        saveAppData();
        renderizarAvisoSessaoPendente();
        showToast('Essa sessão já estava registrada. O lembrete antigo foi removido.');
        return true;
    }
    const snapshot = JSON.parse(JSON.stringify(appData));
    const currentSecondsSnapshot = currentSeconds;
    const activeSubjId = detalhes?.subjectId ?? document.getElementById('activeSubjectSelect').value;
    let nome = 'Sem matéria', cor = '#515154', tipo = 'Estudo', materia = null;
    if (activeSubjId) materia = appData.cycleItems.find(item => String(item.id) === String(activeSubjId)) || null;
    if (materia) {
        nome = materia.subject; cor = materia.color;
        materia.executedMin = (materia.executedMin || 0) + (segundos / 60);
    } else if (String(activeSubjId) === 'mixed') { nome = 'Revisão geral / questões mistas'; cor = '#607d8b'; }
    else if (String(activeSubjId) === ID_REDACAO) { nome = 'Redação'; cor = COR_REDACAO; }
    else cor = ['#34c759', '#1d5fd1', '#ff9500', '#ff3b30', '#af52de'][Math.floor(Math.random() * 5)];

    const vinculoPorId = materia && window.KingTopicCore?.findById(appData, detalhes?.topicId);
    const topicoExistente = vinculoPorId && materia && vinculoPorId.subject.id === materia.id ? vinculoPorId.topic
        : (materia ? (window.KingTopicCore?.findByName(appData, materia.id, detalhes?.assunto)?.topic
            || materia.topicos?.find(item => normalizarRevisaoTexto(item.nome) === normalizarRevisaoTexto(detalhes?.assunto))) : null);
    const assunto = String(activeSubjId) === 'mixed' ? ''
        : String(activeSubjId) === ID_REDACAO ? String(detalhes?.redacao?.theme || detalhes?.assunto || '').trim()
        : String(topicoExistente?.nome || detalhes?.assunto || '').trim();
    const comentario = String(detalhes?.comentario || '').trim();
    const atividade = ['estudo', 'simulado', 'redacao'].includes(detalhes?.atividade) ? detalhes.atividade : 'estudo';
    tipo = { estudo: 'Estudo', simulado: 'Simulado', redacao: 'Redação' }[atividade];
    const pendenteCronograma = sessaoOrigem?.scheduleBlockId ? { ...sessaoOrigem } : null;
    const metricas = atividade === 'estudo' ? detalhes?.study : atividade === 'simulado' ? detalhes?.simulado : null;
    const questoes = Math.max(0, Number(metricas?.questoes ?? metricas?.total) || 0);
    const acertos = Math.max(0, Number(metricas?.acertos) || 0);
    const erros = Math.max(0, Number(metricas?.erros) || 0);
    const historico = criarItemHistoricoRegistro({ segundos, materia: nome, assunto, cor, tipo, comentario, atividade, data: dataISOParaLocal(detalhes?.dataISO) });
    if (['teoria', 'questoes', 'revisao'].includes(detalhes?.tipoEstudo)) historico.tipoEstudo = detalhes.tipoEstudo;
    if (detalhes?.itemId) historico.itemId = String(detalhes.itemId);
    // Folha de distrações e modo foco: pensamentos anotados e tempo fora do site no bloco.
    for (const campo of ['distracoes', 'foraSegundos', 'foraDescontado']) if (Number(detalhes?.[campo]) > 0) historico[campo] = Math.round(Number(detalhes[campo]));
    // Trecho dividido entre vários assuntos: o tamanho do trecho inteiro vale para a marcação automática.
    if (Number(detalhes?.trechoSegundos) > 0) Object.assign(historico, { trechoSegundos: Math.round(Number(detalhes.trechoSegundos)), divididoEm: Math.max(1, Math.round(Number(detalhes.divididoEm) || 1)) });
    Object.assign(historico, { questoes, acertos, erros, brancos: Math.max(0, Number(detalhes?.simulado?.brancos) || 0), sourceSessionId, subjectId: materia?.id || '' });
    appData.historyItems.push(historico);
    if (materia && questoes) { materia.questoes = Number(materia.questoes || 0) + questoes; materia.acertos = Number(materia.acertos || 0) + acertos; materia.erros = Number(materia.erros || 0) + erros; }
    let topicoDaSessao = null;
    if (materia && assunto) {
        const topico = atualizarTopicoAposEstudo(materia, assunto, topicoExistente?.id);
        topicoDaSessao = topico;
        if (topico && detalhes?.temaId && materia.temas?.some(theme => theme.id === detalhes.temaId) && !topico.temaId) topico.temaId = detalhes.temaId;
        if (topico) {
            historico.topicId = topico.id;
            topico.questoes = Math.max(0, Number(topico.questoes) || 0) + questoes;
            topico.acertos = Math.max(0, Number(topico.acertos) || 0) + acertos;
            topico.erros = Math.max(0, Number(topico.erros) || 0) + erros;
            if (questoes) topico.desempenhoRecentes = [...(topico.desempenhoRecentes || []), { questoes, acertos, em: Date.now() }].slice(-40);
        }
    }
    if (detalhes?.autoReview && topicoDaSessao) iniciarTrilhaAssunto(materia, topicoDaSessao, detalhes.reviewDelayDays);
    else if (detalhes?.autoReview) criarRevisaoAutomaticaRegistro(nome, assunto, detalhes.reviewDelayDays, `sessao-${atividade}`);
    if (Array.isArray(detalhes?.errorItems)) {
        const ultimoId = appData.cadernoErrosItems.reduce((maior, item) => Math.max(maior, Number(item.id) || 0), Date.now());
        detalhes.errorItems.slice(0, 30).forEach((item, index) => {
            appData.cadernoErrosItems.push(normalizarItemCadernoErro({ ...item, id: ultimoId + index + 1 }));
        });
    }
    if (detalhes?.practiceSession) {
        appData.practiceSessions.push(detalhes.practiceSession);
        appData.practiceSessions = appData.practiceSessions.slice(-30);
    }
    if (detalhes?.questionPaceSession) {
        if (!Array.isArray(appData.questionPaceSessions)) appData.questionPaceSessions = [];
        appData.questionPaceSessions.push(detalhes.questionPaceSession);
        appData.questionPaceSessions = appData.questionPaceSessions.slice(-30);
        appData.questionPaceDraft = null;
    }

    if (atividade === 'simulado' && detalhes?.simulado) {
        const sim = detalhes.simulado;
        appData.simuladosItems.push({ id: Date.now() + 2, title: sim.title || `${nome} — sessão`, date: dataLocalISO(new Date()),
            tempoMin: Math.max(1, Math.round(segundos / 60)), area: sim.area || 'Geral', format: 'sessao', total: sim.total,
            acertos: sim.acertos, brancos: sim.brancos || 0, erros: sim.erros, mainError: sim.mainError || '',
            nextStep: sim.nextStep || '', attachment: '' });
    }
    if (atividade === 'redacao' && detalhes?.redacao) {
        const red = detalhes.redacao;
        appData.redacaoItems.push({ id: Date.now() + 3, theme: red.theme, date: dataLocalISO(new Date()), tempoMin: Math.max(1, Math.round(segundos / 60)),
            status: red.status || 'awaiting', c1: red.scores[0], c2: red.scores[1], c3: red.scores[2], c4: red.scores[3], c5: red.scores[4],
            nextFocus: red.nextFocus || '', attachment: '', aguardandoCorrecao: red.status !== 'corrected' });
    }

    if (sourceSessionId) removerSessaoPendente(sourceSessionId);
    if (sourceSessionId) appData.resolvedStudySessionIds = [...appData.resolvedStudySessionIds.filter(id => id !== sourceSessionId), sourceSessionId].slice(-40);
    try {
        if (detalhes?.externalStudyTime) {
            appData.totalStudySeconds = Number(appData.totalStudySeconds || 0) + segundos;
            const hoje = dataISOParaLocal(detalhes.dataISO) || new Date();
            if (getMonday(hoje) === appData.lastWeekStart) {
                const indice = hoje.getDay() === 0 ? 6 : hoje.getDay() - 1;
                appData.weeklyChart[indice] = Number(appData.weeklyChart[indice] || 0) + segundos;
            }
        }
        const creditedBySchedule = pendenteCronograma
            ? window.KingSchedule?.completeFromSession(pendenteCronograma, { ...detalhes, assunto, comentario, atividade, subjectId: materia?.id || '' }) === true
            : false;
        if (sessaoOrigem?.scheduleCreditNeeded && !creditedBySchedule) {
            appData.totalStudySeconds = Number(appData.totalStudySeconds || 0) + segundos;
            const detachedDay = Number(sessaoOrigem.detachedScheduleDay || sessaoOrigem.scheduleDay);
            if (sessaoOrigem.scheduleWeekKey === window.KingScheduleCore?.monday(new Date())
                && Number.isInteger(detachedDay) && detachedDay >= 1 && detachedDay <= 7) {
                appData.weeklyChart[detachedDay - 1] = Number(appData.weeklyChart[detachedDay - 1] || 0) + segundos;
            }
        }
        if (sessaoOrigem?.holdsTimer && !isRunning) currentSeconds = 0;
        if (String(appData.activeScheduleBlock?.blockId || '') === String(sessaoOrigem?.scheduleBlockId || '')) appData.activeScheduleBlock = null;
        saveAppData();
    } catch (error) {
        appData = snapshot;
        currentSeconds = currentSecondsSnapshot;
        sincronizarFilaSessoesPendentes();
        renderizarAvisoSessaoPendente();
        showToast('Não foi possível concluir o registro. Sua sessão continua protegida para tentar novamente.', true);
        console.error('Falha ao registrar sessão protegida:', error);
        return false;
    }
    renderizarCiclo(); if(document.getElementById('historico').classList.contains('active')) renderizarHistorico();
    if (typeof renderizarRevisoes === 'function') renderizarRevisoes();
    if (atividade === 'simulado' && typeof renderizarSimulados === 'function') renderizarSimulados();
    if (atividade === 'redacao' && typeof renderizarRedacoes === 'function') renderizarRedacoes();
    renderizarAvisoSessaoPendente();
    showToast(detalhes?.autoReview ? '✓ Sessão salva e revisão agendada.' : '✓ Sessão salva no histórico.');
    return true;
}

function abrirRegistroSessaoPendente() {
    const pendente = obterSessaoPendenteAtual();
    if (!pendente || Number(pendente.seconds) < 5) return;
    window.KingEstudo?.finish?.();
}

// Assunto e tipo escolhidos no cronômetro, para o registro já abrir preenchido.
function trechoDeEstudoAtual() {
    const materia = appData.cycleItems.find(item => String(item.id) === String(document.getElementById('activeSubjectSelect').value));
    const topico = materia?.topicos?.find(item => String(item.id) === String(appData.studySegment?.topicId || ''));
    return { tipoEstudo: appData.studySegment?.tipo || 'teoria', ...(topico ? { topicId: topico.id, topic: topico.nome, itemId: appData.studySegment?.itemId || '' } : {}), ...(appData.studySegment?.grupo ? { grupo: appData.studySegment.grupo } : {}), ...(topico && appData.studySegment?.tipo === 'revisao' && appData.studySegment.itens?.length > 1 && !(appData.studySegment.marcados?.length > 1) ? { itens: [...appData.studySegment.itens] } : {}), ...(topico && Array.isArray(appData.studySegment?.marcados) && appData.studySegment.marcados.length > 1 ? { marcados: appData.studySegment.marcados.map(m => ({ topicId: String(m.topicId || ''), itemId: String(m.itemId || '') })).filter(m => materia.topicos.some(t => String(t.id) === m.topicId)) } : {}) };
}
// Revisão com vários assuntos vira um trecho por assunto, com o tempo dividido.
function dividirTrechoRevisao(trecho) {
    return window.KingChecklistCore?.splitReview ? window.KingChecklistCore.splitReview(trecho) : [trecho];
}

function prepararRegistroSessao(segundos = currentSeconds, origem = 'manual') {
    if (Number(segundos) < 5) return false;
    const segundosProtegidos = Math.floor(Number(segundos));
    clearInterval(timerInterval);
    isRunning = false;
    cancelarAvisoMetaTimer();
    stopAlarm();
    playPauseBtn.textContent = '▶';
    const criadaEm = Date.now();
    const trechos = dividirTrechoRevisao({ id: `sessao-${criadaEm}-${Math.random().toString(36).slice(2, 8)}`, seconds: segundosProtegidos, ...trechoDeEstudoAtual(), subjectId: document.getElementById('activeSubjectSelect').value, origem, createdAt: criadaEm, scheduleWeekKey: appData.activeScheduleBlock?.weekKey || '', scheduleBlockId: appData.activeScheduleBlock?.blockId || '', scheduleCreditNeeded: false, holdsTimer: false }), nova = trechos[0];
    // A sessão recém-encerrada sempre abre primeiro. As anteriores continuam protegidas na fila.
    appData.pendingStudySessions = [...trechos, ...sincronizarFilaSessoesPendentes()];
    appData.pendingStudySession = nova;
    currentSeconds = 0;
    alarmTriggered = false;
    lastTickTime = 0;
    document.title = 'King Master';
    try { saveAppData(); } catch (error) {
        console.error('Falha ao salvar sessão encerrada:', error);
        showToast('A sessão está protegida nesta tela, mas houve uma falha ao salvar no dispositivo.', true);
    }
    updateProgress();
    toggleBotaoStopHistorico();
    renderizarAvisoSessaoPendente();
    abrirRegistroSessaoPendente();
    return true;
}

function guardarTempoAoTrocarContexto(origem) {
    if (currentMode !== 'estudo') return;
    tickTimer();
    clearInterval(timerInterval);
    const segundos = Math.floor(currentSeconds);
    isRunning = false;
    playPauseBtn.textContent = '▶';
    cancelarAvisoMetaTimer();
    stopAlarm();
    if (segundos >= 5) {
        const createdAt = Date.now();
        const trechos = dividirTrechoRevisao({ id: `sessao-${createdAt}-${Math.random().toString(36).slice(2, 8)}`, seconds: segundos, ...trechoDeEstudoAtual(),
            subjectId: document.getElementById('activeSubjectSelect').value, origem, createdAt,
            scheduleWeekKey: appData.activeScheduleBlock?.weekKey || '', scheduleBlockId: appData.activeScheduleBlock?.blockId || '',
            scheduleCreditNeeded: false, holdsTimer: false, deferredAt: createdAt });
        appData.pendingStudySessions = [...trechos, ...sincronizarFilaSessoesPendentes()];
        appData.pendingStudySession = trechos[0];
        appData.activeScheduleBlock = null;
        currentSeconds = 0;
        alarmTriggered = false;
        lastTickTime = 0;
        renderizarAvisoSessaoPendente();
        showToast('Tempo protegido para registrar depois. O cronômetro foi pausado.');
    }
    saveAppData(); updateProgress(); toggleBotaoStopHistorico();
}

function adiarRegistroSessao() {
    const pendente = obterSessaoPendenteAtual();
    if (pendente) pendente.deferredAt = Date.now();
    saveAppData();
    renderizarAvisoSessaoPendente();
    showToast('A sessão continua protegida e não abrirá sozinha.');
}

function descartarRegistroSessao() {
    const pendente = obterSessaoPendenteAtual();
    if (!pendente) return;
    const duracao = formatHistoryTime(Number(pendente.seconds) || 0);
    abrirModalDeletar('pendingSession', pendente.id, 'Descartar esta sessão?', `O tempo de ${duracao} será removido definitivamente. Essa ação só acontece depois desta confirmação.`);
}

function confirmarDescarteRegistroSessao(id) {
    const pendente = sincronizarFilaSessoesPendentes().find(sessao => String(sessao.id) === String(id));
    if (!pendente) return;
    if (pendente?.id) appData.resolvedStudySessionIds = [...appData.resolvedStudySessionIds.filter(id => id !== String(pendente.id)), String(pendente.id)].slice(-40);
    removerSessaoPendente(pendente.id);
    // Compatibilidade com sessões criadas antes da separação entre o relógio e a fila protegida.
    // Nessas sessões, descartar removia a fila, mas deixava o mesmo tempo preso na tela.
    if (pendente.holdsTimer && !isRunning) {
        currentSeconds = 0;
        alarmTriggered = false;
        lastTickTime = 0;
        playPauseBtn.textContent = '▶';
        cancelarAvisoMetaTimer();
        stopAlarm();
        document.title = 'King Master';
    }
    if (String(appData.activeScheduleBlock?.blockId || '') === String(pendente.scheduleBlockId || '')) appData.activeScheduleBlock = null;
    fecharModal('sessionCompleteModal');
    saveAppData();
    updateProgress();
    toggleBotaoStopHistorico();
    renderizarAvisoSessaoPendente();
    showToast('Registro pendente descartado. Ele não aparecerá novamente.');
}

async function prepararAvisoMetaTimer(segundosRestantes) {
    if (!('Notification' in window) || !window.isSecureContext || Number(segundosRestantes) <= 0) return;
    try {
        if (Notification.permission === 'default') await Notification.requestPermission();
        if (Notification.permission !== 'granted') return;
        const registro = await navigator.serviceWorker?.ready;
        if (!registro || typeof window.TimestampTrigger !== 'function') return;
        const existentes = await registro.getNotifications({ tag: 'king-master-timer-goal' });
        existentes.forEach(notificacao => notificacao.close());
        await registro.showNotification('Meta de estudo atingida', {
            body: 'O cronômetro continua contando. Volte quando quiser encerrar e registrar a sessão.',
            icon: './assets/app-icon-192.png', badge: './assets/app-icon-192.png',
            tag: 'king-master-timer-goal', renotify: true,
            showTrigger: new window.TimestampTrigger(Date.now() + Number(segundosRestantes) * 1000)
        });
    } catch { /* O aviso normal do relógio continua sendo o fallback. */ }
}

async function cancelarAvisoMetaTimer() {
    try {
        const registro = await navigator.serviceWorker?.ready;
        const existentes = await registro?.getNotifications?.({ tag: 'king-master-timer-goal' }) || [];
        existentes.forEach(notificacao => notificacao.close());
    } catch { /* Sem impacto no cronômetro. */ }
}

async function notificarMetaTimer() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
        const registro = await navigator.serviceWorker?.ready;
        if (registro) await registro.showNotification('Meta de estudo atingida', {
            body: 'O tempo continua contando. Abra o King Master quando quiser encerrar a sessão.',
            icon: './assets/app-icon-192.png', badge: './assets/app-icon-192.png',
            tag: 'king-master-timer-goal', renotify: true, requireInteraction: true
        });
        else new Notification('Meta de estudo atingida', { body: 'O tempo continua contando no King Master.' });
    } catch { /* O áudio e o aviso visual continuam disponíveis. */ }
}

function toggleTimer() {
    if (isRunning) { 
        tickTimer();
        clearInterval(timerInterval); 
        playPauseBtn.textContent = '▶'; 
        isRunning = false; 
        cancelarAvisoMetaTimer();
        saveAppData(); 
        updateProgress(); 
    } else {
        prepararAudioAlarme();
        const sessaoQueSeguraCronometro = sincronizarFilaSessoesPendentes().find(sessao => sessao.holdsTimer);
        if (sessaoQueSeguraCronometro) {
            sessaoQueSeguraCronometro.holdsTimer = false;
            currentSeconds = 0;
            alarmTriggered = false;
        }
        let target = getTargetSeconds();
        if (currentMode === 'descanso' && currentSeconds <= 0) currentSeconds = target;
        if (target <= 0 && currentMode === 'descanso') return showToast('⚠️ Defina um tempo maior que zero.', true);
        
        lastTickTime = Date.now(); 
        
        alarmTriggered = (target > 0 && segundosDoBloco() >= target); 
        
        timerInterval = setInterval(tickTimer, 500);
        playPauseBtn.innerHTML = '&#10074;&#10074;';
        isRunning = true;
        if (currentMode === 'estudo' && target > segundosDoBloco()) prepararAvisoMetaTimer(target - segundosDoBloco());
        lastTimerCloudSave = Date.now();
        saveAppData();
        updateProgress();
    }
    toggleBotaoStopHistorico();
}

function tickTimer() {
            if (!isRunning) return;
            let now = Date.now();
            let deltaSecs = Math.floor((now - lastTickTime) / 1000);
            
            if (deltaSecs >= 1) {
                lastTickTime = lastTickTime + (deltaSecs * 1000); 
                const target = getTargetSeconds();
                
                if (currentMode === 'estudo') {
                    currentSeconds += deltaSecs; 
                    window.KingTimerRecovery.creditStudy(appData, lastTickTime - deltaSecs * 1000, lastTickTime);
                    
                    updateProgress();
                    
                    if (target > 0 && segundosDoBloco() >= target && !alarmTriggered) { 
                        alarmTriggered = true; 
                        document.title = "⏰ META ATINGIDA! - King Master";
                        triggerAlarm(); 
                        notificarMetaTimer();
                        showToast('🎯 Meta atingida! O cronômetro continua contando até você encerrar.');
                    }
                } else { 
                    currentSeconds -= deltaSecs;
                    if (currentSeconds <= 0) { 
                        currentSeconds = 0; 
                        clearInterval(timerInterval); 
                        isRunning = false; 
                        playPauseBtn.textContent = '▶'; 
                        document.title = "⏰ DE VOLTA À MISSÃO! - King Master";
                        updateProgress(); 
                        triggerAlarm(); 
                        toggleBotaoStopHistorico(); 
                    } else {
                        updateProgress();
                    }
                }
                toggleBotaoStopHistorico();
                persistTimerCheckpoint();
                if (now - lastTimerCloudSave >= 15000) {
                    lastTimerCloudSave = now;
                    try { saveAppData(); } catch { /* O checkpoint pequeno continua preservando o relógio. */ }
                }
            }
}

// O relógio permanece rodando ao sair. Na volta, a diferença de horário é creditada uma única vez.
window.addEventListener('pagehide', () => {
    if (!timerPersistenceReady) return;
    tickTimer();
    clearInterval(timerInterval);
    updateProgress();
    toggleBotaoStopHistorico();
    try { saveAppData(); } catch { persistTimerCheckpoint(); }
});
window.addEventListener('pageshow', () => {
    if (!timerPersistenceReady || !isRunning) return;
    tickTimer();
    clearInterval(timerInterval);
    timerInterval = setInterval(tickTimer, 500);
    playPauseBtn.innerHTML = '&#10074;&#10074;';
});
document.addEventListener('visibilitychange', () => {
    if (!timerPersistenceReady) return;
    tickTimer();
    // Cada alteração já é salva na hora; ao trocar de aba só o cronômetro em andamento precisa de um envio completo.
    if (document.hidden) {
        if (isRunning) { try { saveAppData(); } catch { persistTimerCheckpoint(); } }
        else persistTimerCheckpoint();
    }
});

function prepararAudioAlarme() {
    if (!alarmAudioContext) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) alarmAudioContext = new AudioContextClass();
    }
    if (alarmAudioContext?.state === 'suspended') alarmAudioContext.resume().catch(() => undefined);
}

function tocarPulsoAlarme() {
    if (!alarmAudioContext || alarmAudioContext.state === 'closed') return;
    const inicio = alarmAudioContext.currentTime;
    [0, .28].forEach((atraso, indice) => {
        const oscillator = alarmAudioContext.createOscillator();
        const gain = alarmAudioContext.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(indice ? 880 : 660, inicio + atraso);
        gain.gain.setValueAtTime(.0001, inicio + atraso);
        gain.gain.exponentialRampToValueAtTime(.16, inicio + atraso + .025);
        gain.gain.exponentialRampToValueAtTime(.0001, inicio + atraso + .22);
        oscillator.connect(gain).connect(alarmAudioContext.destination);
        oscillator.start(inicio + atraso);
        oscillator.stop(inicio + atraso + .24);
    });
}

function triggerAlarm() { 
    saveAppData(); 
    timerGoalActions?.classList.add('active');
    prepararAudioAlarme();
    tocarPulsoAlarme();
    clearInterval(alarmLoopTimer);
    alarmLoopTimer = setInterval(tocarPulsoAlarme, 1800);
}

function stopAlarm() { 
    clearInterval(alarmLoopTimer);
    alarmLoopTimer = null;
    if(alarmAudio) {
        if (typeof alarmAudio.pause === 'function') alarmAudio.pause();
        if (typeof alarmAudio.removeAttribute === 'function') alarmAudio.removeAttribute('src');
        alarmAudio.currentTime = 0;
        alarmAudio.loop = false;
    }
    timerGoalActions?.classList.remove('active');
}

function executarResetTimer() { fecharModal('confirmResetModal'); clearInterval(timerInterval); cancelarAvisoMetaTimer(); stopAlarm(); isRunning = false; alarmTriggered = false; playPauseBtn.textContent = '▶'; currentSeconds = currentMode === 'estudo' ? 0 : getTargetSeconds(); saveAppData(); updateProgress(); toggleBotaoStopHistorico(); document.title = "King Master"; }
function encerrarSessaoDashboard() {
    // Congela o relógio antes de abrir o registro. Assim nenhum novo segundo, alarme
    // ou clique duplo consegue manter a sessão aparentemente ativa.
    tickTimer();
    const segundosFinais = Math.floor(currentSeconds);
    clearInterval(timerInterval);
    isRunning = false;
    cancelarAvisoMetaTimer();
    stopAlarm();
    playPauseBtn.textContent = '▶';
    if (segundosFinais >= 5) {
        prepararRegistroSessao(segundosFinais, 'manual');
        return;
    }
    showToast('⚠️ Sessão muito curta (mínimo 5s).', true);
    alarmTriggered = false;
    currentSeconds = 0;
    lastTickTime = 0;
    saveAppData();
    updateProgress();
    toggleBotaoStopHistorico();
    document.title = "King Master";
}
function setDescansoTime(mins) {
    descansoTempoAtual = mins;
    executarResetTimer();
}

function setMode(mode) {
    if (mode === currentMode) return;
    if (currentMode === 'estudo' && currentSeconds >= 5) guardarTempoAoTrocarContexto('troca-modo');
    else tickTimer();
    currentMode = mode;
    alarmTriggered = false;
    clearInterval(timerInterval); isRunning = false; playPauseBtn.textContent = '▶'; currentSeconds = mode === 'estudo' ? 0 : getTargetSeconds(); updateProgress(); toggleBotaoStopHistorico();
    saveAppData();
}

const ID_REDACAO = 'redacao';
const COR_REDACAO = '#c2255c';
function atualizarSeletorDeMaterias() {
    window.KingEstudo?.render?.();
}

let filtroAgendamentoAtual = 'todos';
let filtroSimuladosAtual = 'todas';
let filtroHistoricoAtual = { busca: '', periodo: 'tudo' };

function pluralizar(total, singular, plural = `${singular}s`) {
    return `${total} ${total === 1 ? singular : plural}`;
}

function corSegura(valor, fallback = 'var(--accent-color)') {
    return /^#[0-9a-f]{3,8}$/i.test(String(valor || '')) ? valor : fallback;
}

function anexoSeguro(valor) {
    return /^data:(image\/(png|jpeg|webp|gif)|application\/pdf);base64,/i.test(String(valor || '')) ? valor : '';
}

function renderizarCiclo() {
    atualizarSeletorDeMaterias();
    window.KingMaterias?.render?.();
}

function obterNivelDominioTopico(topico) {
    if (Number.isFinite(Number(topico?.nivelDominio))) return Math.max(0, Math.min(3, Number(topico.nivelDominio) || 0));
    if (topico?.dominio) {
        if (topico.dominio.dominio) return 3;
        if (topico.dominio.pratica) return 2;
        if (topico.dominio.teoria) return 1;
        return 0;
    }
    if (topico?.concluido) return 3;
    if (Number(topico?.vezesEstudado) > 0) return 1;
    return 0;
}

function abrirModalEditarHistorico(id) { const h = appData.historyItems.find(i => i.id === id); if(h) { document.getElementById('histEditId').value = h.id; document.getElementById('histSubject').value = h.materia; document.getElementById('histComment').value = h.comentario || ''; const min = document.getElementById('histMinutes'); min.value = Math.max(1, Math.round((Number(h.tempoSegundos) || 0) / 60)); min.dataset.antes = min.value; min.closest('.cycle-form-group').hidden = Boolean(h.registroRapido); document.getElementById('editHistoryModal').classList.add('active'); } }
// Ao trocar a matéria, o tempo sai da antiga e entra na nova em todas as telas.
function trocarMateriaDaSessao(sessao, nome) {
    if (!nome || normalizarRevisaoTexto(nome) === normalizarRevisaoTexto(sessao.materia)) return;
    const materia = appData.cycleItems.find(item => normalizarRevisaoTexto(item.subject) === normalizarRevisaoTexto(nome));
    ajustarQuestoesDaSessao(sessao, -1);
    Object.assign(sessao, { materia: materia?.subject || nome, subjectId: materia?.id || '', cor: materia?.color || sessao.cor, assunto: '' });
    delete sessao.topicId; delete sessao.itemId;
    ajustarQuestoesDaSessao(sessao, 1);
}
function salvarEdicaoHistorico(e) { e.preventDefault(); const idx = appData.historyItems.findIndex(h => h.id === parseInt(document.getElementById('histEditId').value)); if(idx > -1) { trocarMateriaDaSessao(appData.historyItems[idx], document.getElementById('histSubject').value.trim()); appData.historyItems[idx].comentario = document.getElementById('histComment').value; const min = document.getElementById('histMinutes'); if (!appData.historyItems[idx].registroRapido && min.value !== min.dataset.antes) appData.historyItems[idx].tempoSegundos = Math.max(1, Math.min(1080, Math.round(Number(min.value) || 1))) * 60; saveAppData(); renderizarHistorico(); renderizarCiclo(); window.KingMaterias?.render(); window.KingDesempenho?.render(); fecharModal('editHistoryModal'); showToast('✏️ Histórico atualizado!'); } }

let historicoVisivel = 30;
function filtrarHistorico(alteracao = {}) {
    historicoVisivel = 30;
    filtroHistoricoAtual = { ...filtroHistoricoAtual, ...alteracao };
    document.querySelectorAll('[data-history-period]').forEach(botao => botao.setAttribute('aria-pressed', String(botao.dataset.historyPeriod === filtroHistoricoAtual.periodo)));
    renderizarHistorico();
}

function renderizarHistorico() {
    const cont = document.getElementById('historyListContainer');
    if (!cont) return;
    const todos = Array.isArray(appData.historyItems) ? appData.historyItems : [];
    const busca = String(filtroHistoricoAtual.busca || '').trim().toLocaleLowerCase('pt-BR');
    let limite = null;
    if (filtroHistoricoAtual.periodo !== 'tudo') {
        limite = new Date(); limite.setHours(0, 0, 0, 0);
        limite.setDate(limite.getDate() - (Number(filtroHistoricoAtual.periodo) - 1));
    }
    const itens = todos.filter(item => {
        const corresponde = !busca || `${item.materia || ''} ${item.assunto || ''} ${item.tipo || ''} ${item.comentario || ''}`.toLocaleLowerCase('pt-BR').includes(busca);
        const data = dataISOParaLocal(dataHistoricoISO(item));
        return corresponde && (!limite || (data && data >= limite));
    }).sort((a, b) => String(dataHistoricoISO(b) || '').localeCompare(String(dataHistoricoISO(a) || '')) || b.id - a.id);
    const resultado = document.getElementById('historicoResultado');
    if (resultado) resultado.textContent = pluralizar(itens.length, 'sessão', 'sessões');
    if (!itens.length) {
        cont.innerHTML = todos.length
            ? '<div class="workspace-empty"><strong>Nenhuma sessão neste recorte</strong><button type="button" class="qg-btn light" onclick="limparFiltrosHistorico()">Limpar filtros</button></div>'
            : '<div class="workspace-empty"><strong>Suas sessões aparecem aqui</strong></div>';
        return;
    }
    const grupos = {};
    itens.slice(0, historicoVisivel).forEach(item => {
        const chave = dataHistoricoISO(item) || item.dataChave || 'sem-data';
        if (!grupos[chave]) grupos[chave] = { itens: [], total: 0 };
        grupos[chave].itens.push(item);
        grupos[chave].total += Number(item.tempoSegundos) || 0;
    });
    const { icon, ph, hydrate } = window.KingBase;
    const corDe = sessao => { const materia = appData.cycleItems.find(item => String(item.id) === String(sessao.subjectId || '')) || appData.cycleItems.find(item => normalizarRevisaoTexto(item.subject) === normalizarRevisaoTexto(sessao.materia)); return materia && window.KingMaterias ? window.KingMaterias.color(materia) : 'data-subject-color="outra"'; };
    cont.innerHTML = Object.entries(grupos).map(([chave, grupo]) => {
        const data = dataISOParaLocal(chave);
        const titulo = data ? data.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Sem data';
        return `<h3 class="dp-day"><span>${titulo}</span><small>${formatShortTime(grupo.total)}</small><button type="button" class="qs-link" onclick="apagarDiaDoHistorico('${chave}')">Apagar dia</button></h3>${grupo.itens.map(sessao => {
            const materia = escaparRevisaoHtml(sessao.materia || 'Sem matéria');
            const atividade = sessao.registroRapido ? 'Registro rápido' : ({ simulado: 'Simulado', redacao: 'Redação' }[sessao.atividade] || ({ questoes: 'Questões', revisao: 'Revisão' }[sessao.tipoEstudo] || 'Estudo'));
            return `<article class="dp-session" ${corDe(sessao)}>${icon(sessao.materia, 34)}<div><b>${escaparRevisaoHtml(sessao.assunto || 'Sessão livre')}</b><small>${materia} · ${atividade}${sessao.questoes ? ` · ${Number(sessao.acertos) || 0} de ${Number(sessao.questoes)} certas` : ''}</small>${sessao.comentario ? `<p>${escaparRevisaoHtml(sessao.comentario)}</p>` : ''}</div><strong>${sessao.registroRapido ? '' : formatShortTime(Number(sessao.tempoSegundos) || 0)}</strong><button type="button" class="qg-pill" onclick="abrirModalEditarHistorico(${Number(sessao.id)})" aria-label="Editar sessão de ${materia}">${ph('pencil-simple')}</button><button type="button" class="qg-pill" onclick="abrirModalDeletar('history', ${Number(sessao.id)}, 'Excluir registro?', 'O tempo sai dos totais e dos gráficos. Dá para desfazer logo depois.')" aria-label="Excluir sessão de ${materia}">${ph('trash')}</button></article>`;
        }).join('')}`;
    }).join('') + (itens.length > historicoVisivel ? `<button type="button" class="qg-btn light dp-more" onclick="historicoVisivel += 30; renderizarHistorico()">Ver mais</button>` : '');
    hydrate(cont);
}

function limparFiltrosHistorico() {
    filtroHistoricoAtual = { busca: '', periodo: 'tudo' };
    const busca = document.getElementById('historicoBusca');
    if (busca) busca.value = '';
    document.querySelectorAll('[data-history-period]').forEach(botao => botao.setAttribute('aria-pressed', String(botao.dataset.historyPeriod === 'tudo')));
    renderizarHistorico();
}

function abrirModalAgendamento() {
    document.getElementById('formAddAgendamento').reset();
    document.getElementById('agendamentoEditId').value = "";
    document.getElementById('agendamentoModalTitle').textContent = "Novo Compromisso";
    document.getElementById('agendamentoDateInput').value = dataLocalISO();
    window.KingAgenda?.renderCategorySelect();
    document.getElementById('agendamentoModal').classList.add('active');
}

function salvarAgendamentoNovo(e) {
    e.preventDefault();
    const idEdit = document.getElementById('agendamentoEditId').value;
    const title = document.getElementById('agendamentoTitleInput').value.trim().slice(0, 120);
    const date = document.getElementById('agendamentoDateInput').value;
    const time = document.getElementById('agendamentoTimeInput').value;
    const category = window.KingAgenda?.getCategory(document.getElementById('agendamentoTypeInput').value);
    const description = document.getElementById('agendamentoDescInput').value.trim().slice(0, 1000);
    if (!title || !window.KingAgenda?.validDate(date) || !category || (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) { showToast('Confira título, data, hora e categoria.', true); return; }

    if (idEdit) {
        const idx = appData.agendamentoItems.findIndex(i => i.id == idEdit);
        if (idx > -1) appData.agendamentoItems[idx] = { ...appData.agendamentoItems[idx], title, date, time, type: category.name, categoryId: category.id, description };
    } else {
        appData.agendamentoItems.push({ id: Date.now(), title, date, time, type: category.name, categoryId: category.id, description, duration: 30, completed: false });
    }
    saveAppData(); renderizarAgendamento(); fecharModal('agendamentoModal'); showToast('📅 Agendado com sucesso!');
    window.kingCalendar?.syncIfConnected();
}

function toggleAgendamentoStatus(id) {
    const idx = appData.agendamentoItems.findIndex(i => i.id === id);
    if(idx > -1) {
        appData.agendamentoItems[idx].completed = !appData.agendamentoItems[idx].completed;
        saveAppData(); renderizarAgendamento();
        window.kingCalendar?.syncIfConnected();
    }
}

function filtrarAgendamento(filtro = 'todos') {
    filtroAgendamentoAtual = ['todos', 'hoje', 'proximos', 'concluidos'].includes(filtro) ? filtro : 'todos';
    document.querySelectorAll('[data-agenda-filter]').forEach(botao => botao.setAttribute('aria-pressed', String(botao.dataset.agendaFilter === filtroAgendamentoAtual)));
    renderizarAgendamento();
}

function editarAgendamentoItem(id) {
    const item = appData.agendamentoItems.find(i => i.id === id);
    if(item) {
        document.getElementById('agendamentoEditId').value = item.id;
        document.getElementById('agendamentoTitleInput').value = item.title;
        document.getElementById('agendamentoDateInput').value = item.date;
        document.getElementById('agendamentoTimeInput').value = item.time;
        window.KingAgenda?.renderCategorySelect();
        document.getElementById('agendamentoTypeInput').value = window.KingAgenda?.categoryForItem(item)?.id || 'sem-categoria';
        document.getElementById('agendamentoDescInput').value = item.description || "";
        document.getElementById('agendamentoModalTitle').textContent = "Editar Compromisso";
        document.getElementById('agendamentoModal').classList.add('active');
    }
}

function renderizarAgendamento() {
    const list = document.getElementById('agendamentoList');
    const highlight = document.getElementById('agendamentoHighlight');
    if (!list) return;

    const todos = Array.isArray(appData.agendamentoItems) ? appData.agendamentoItems : [];
    window.KingAgenda?.renderCategorySelect();
    const busca = String(document.getElementById('agendaSearchInput')?.value || '').trim().toLocaleLowerCase('pt-BR');
    const categoriaFiltro = document.getElementById('agendaCategoryFilter')?.value || '';
    const hoje = dataLocalISO();
    const agora = new Date();
    const pendentesHoje = todos.filter(item => !item.completed && item.date === hoje).length;
    const atrasados = todos.filter(item => !item.completed && item.date && item.date < hoje).length;
    const concluidos = todos.filter(item => item.completed).length;
    const definirTexto = (id, texto) => { const elemento = document.getElementById(id); if (elemento) elemento.textContent = texto; };
    definirTexto('agendaHojeTotal', pendentesHoje);
    definirTexto('agendaAtrasadosTotal', atrasados);
    definirTexto('agendaConcluidosTotal', concluidos);

    const filtrados = todos.filter(item => {
        if (categoriaFiltro && window.KingAgenda?.categoryForItem(item)?.id !== categoriaFiltro) return false;
        if (busca && ![item.title, item.description, item.type].some(valor => String(valor || '').toLocaleLowerCase('pt-BR').includes(busca))) return false;
        if (filtroAgendamentoAtual === 'hoje') return !item.completed && item.date === hoje;
        if (filtroAgendamentoAtual === 'proximos') return !item.completed && item.date > hoje;
        if (filtroAgendamentoAtual === 'concluidos') return item.completed;
        return true;
    });
    let itens = [...filtrados].sort((a, b) => {
        const dtA = new Date(`${a.date}T${a.time || '23:59'}`);
        const dtB = new Date(`${b.date}T${b.time || '23:59'}`);
        return dtA - dtB;
    });

    itens.sort((a, b) => (a.completed === b.completed) ? 0 : a.completed ? 1 : -1);

    definirTexto('agendaResultado', pluralizar(itens.length, 'compromisso'));
    if (!todos.length) {
        list.innerHTML = '<div class="workspace-empty"><b aria-hidden="true">◷</b><strong>Sua agenda está livre</strong><p>Adicione apenas os compromissos que realmente precisam de horário ou data.</p><button type="button" class="cycle-btn primary" onclick="abrirModalAgendamento()">Criar compromisso</button></div>';
    } else if (!itens.length) {
        const textos = { hoje: ['Nada pendente hoje', 'Seu dia está livre ou tudo já foi concluído.'], proximos: ['Nenhum compromisso futuro', 'Você pode planejar o próximo bloco quando quiser.'], concluidos: ['Nada concluído ainda', 'Marque um compromisso como feito para encontrá-lo aqui.'] };
        const mensagem = textos[filtroAgendamentoAtual] || ['Nenhum resultado', 'Escolha outro filtro para ver seus compromissos.'];
        list.innerHTML = `<div class="workspace-empty"><b aria-hidden="true">✓</b><strong>${mensagem[0]}</strong><p>${mensagem[1]}</p><button type="button" class="cycle-btn" onclick="filtrarAgendamento('todos')">Ver todos</button></div>`;
    } else {
        list.innerHTML = itens.map(item => {
            const data = dataISOParaLocal(item.date);
            const dataTexto = data ? data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') : 'Sem data';
            const dataHora = item.date ? new Date(`${item.date}T${item.time || '23:59'}`) : null;
            const atrasado = !item.completed && dataHora && dataHora < agora;
            const titulo = escaparRevisaoHtml(item.title || 'Compromisso');
            const categoria = window.KingAgenda?.categoryForItem(item);
            const tipo = escaparRevisaoHtml(categoria?.name || item.type || 'Sem categoria');
            const descricao = escaparRevisaoHtml(item.description || '');
            const corUrgencia = item.completed ? 'var(--border-color)' : (atrasado ? '#e2594c' : (categoria?.color || 'var(--accent-color)'));
            return `<article class="agenda-card agenda-card-pro ${item.completed ? 'completed' : ''}" style="--urgency-color:${corUrgencia};"><button type="button" class="agenda-check" onclick="toggleAgendamentoStatus(${item.id})" aria-label="${item.completed ? 'Reabrir' : 'Concluir'} ${titulo}" aria-pressed="${item.completed}">${item.completed ? '✓' : '○'}</button><div class="agenda-card-copy"><h3>${titulo}</h3><div class="agenda-card-meta"><span>${escaparRevisaoHtml(item.time || 'Sem hora marcada')}</span><span>${dataTexto}</span><span class="agenda-category-chip" style="--category-color:${window.KingAgenda?.validColor(categoria?.color) || '#6b7280'}">${tipo}</span>${atrasado ? '<span class="overdue">Atrasado</span>' : ''}</div>${descricao ? `<p>${descricao}</p>` : ''}${item.importSource ? `<small class="agenda-import-source">Origem: ${escaparRevisaoHtml(item.importSource)}</small>` : ''}</div><div class="workspace-card-actions">${atrasado ? `<button type="button" class="cycle-btn agenda-today-button" onclick="KingAgenda.moveToToday(${item.id})">Para hoje</button>` : ''}<button type="button" class="workspace-icon-button" onclick="editarAgendamentoItem(${item.id})" aria-label="Editar ${titulo}" title="Editar">✎</button><button type="button" class="workspace-icon-button danger" onclick="abrirModalDeletar('agendamentoTab', ${item.id}, 'Remover compromisso?', 'Deseja apagar este compromisso?')" aria-label="Apagar ${titulo}" title="Apagar">×</button></div></article>`;
        }).join('');
    }

    const pendentes = todos.filter(item => !item.completed).sort((a, b) => new Date(`${a.date || '9999-12-31'}T${a.time || '23:59'}`) - new Date(`${b.date || '9999-12-31'}T${b.time || '23:59'}`));
    const proximo = pendentes.find(item => new Date(`${item.date}T${item.time || '23:59'}`) >= agora) || pendentes[0];
    if (highlight) {
        if (!proximo) {
            highlight.hidden = true;
        } else {
            highlight.hidden = false;
            const data = dataISOParaLocal(proximo.date);
            const dataTexto = proximo.date === hoje ? 'Hoje' : (data ? data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') : 'Sem data');
            const vencido = proximo.date && new Date(`${proximo.date}T${proximo.time || '23:59'}`) < agora;
            highlight.innerHTML = `<span class="workspace-kicker">${vencido ? 'PRECISA REPLANEJAR' : 'PRÓXIMA AÇÃO'}</span><p>${escaparRevisaoHtml(proximo.title || 'Compromisso')}</p><small>${[dataTexto, proximo.time, proximo.type].filter(Boolean).map(escaparRevisaoHtml).join(' • ')}</small>`;
        }
    }
}

function normalizarRevisaoTexto(valor) {
    return (valor || '').trim().toLocaleLowerCase('pt-PT');
}

function escaparRevisaoHtml(valor) {
    return String(valor || '').replace(/[&<>"']/g, caractere => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[caractere]);
}

function normalizarImagemRevisao(imagem) {
    if (!imagem?.id) return null;
    return {
        id: String(imagem.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 90),
        name: String(imagem.name || 'Foto da revisão').slice(0, 100),
        type: ['image/png', 'image/jpeg', 'image/webp'].includes(imagem.type) ? imagem.type : 'image/webp',
        width: Math.max(1, Math.min(2400, Number(imagem.width) || 1)),
        height: Math.max(1, Math.min(2400, Number(imagem.height) || 1))
    };
}

function normalizarItemRevisao(item = {}) {
    const agora = Date.now();
    const id = Number(item.id) || agora + Math.floor(Math.random() * 1000);
    const criadoEm = Number(item.criadoEm) || (id > 1e11 ? id : agora);
    const motivos = [...new Set((Array.isArray(item.motivos) ? item.motivos : []).filter(motivo => REVISAO_MOTIVOS[motivo]))];
    const status = ['pendente', 'fraco', 'revisado'].includes(item.status) ? item.status : 'pendente';
    const dataCriacao = new Date(criadoEm);
    const materiaRecebida = String(item.materia || '').trim();
    const materiaCadastrada = (Array.isArray(appData?.cycleItems) ? appData.cycleItems : []).find(materia =>
        String(materia.id) === materiaRecebida || normalizarRevisaoTexto(materia.subject) === normalizarRevisaoTexto(materiaRecebida)
    );
    const materiaIds = [...new Set([...(Array.isArray(item.materiaIds) ? item.materiaIds : []), ...(materiaCadastrada ? [materiaCadastrada.id] : [])].map(String))]
        .filter(id => appData.cycleItems.some(materia => String(materia.id) === id));
    const principal = appData.cycleItems.find(materia => String(materia.id) === materiaIds[0]);
    return {
        ...item,
        id,
        materia: String(principal?.subject || materiaCadastrada?.subject || materiaRecebida || 'Sem matéria').trim().slice(0, 60),
        materiaIds,
        assunto: String(item.assunto || '').trim().slice(0, 120),
        prioridade: ['baixa', 'media', 'alta'].includes(item.prioridade) ? item.prioridade : 'media',
        motivos,
        observacao: String(item.observacao || '').trim().slice(0, 500),
        questao: String(item.questao || '').trim().slice(0, 1000),
        link: /^https?:\/\//i.test(String(item.link || '').trim()) ? String(item.link).trim().slice(0, 500) : '',
        fonte: String(item.fonte || '').trim().slice(0, 120),
        numeroQuestao: String(item.numeroQuestao || '').trim().slice(0, 30),
        dataEstudo: /^\d{4}-\d{2}-\d{2}$/.test(item.dataEstudo || '') ? item.dataEstudo : dataLocalISO(dataCriacao),
        horaEstudo: /^\d{2}:\d{2}$/.test(item.horaEstudo || '') ? item.horaEstudo : dataCriacao.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        dataAlvo: /^\d{4}-\d{2}-\d{2}$/.test(item.dataAlvo || '') ? item.dataAlvo : '',
        origem: String(item.origem || 'manual').slice(0, 50),
        scheduleBlockId: String(item.scheduleBlockId || '').slice(0, 100),
        scheduleWeekKey: String(item.scheduleWeekKey || '').slice(0, 20),
        blocoTitulo: String(item.blocoTitulo || '').slice(0, 140),
        imagem: normalizarImagemRevisao(item.imagem),
        tags: [...new Set((Array.isArray(item.tags) ? item.tags : []).map(String).filter(Boolean).slice(0, 12))],
        status,
        estimativaMin: Math.max(1, Math.min(60, Number(item.estimativaMin) || 5)),
        historicoRevisoes: Array.isArray(item.historicoRevisoes) ? item.historicoRevisoes.slice(-20) : [],
        criadoEm,
        atualizadoEm: Number(item.atualizadoEm) || criadoEm,
        revisadoEm: Number(item.revisadoEm) || null,
        dominadoEm: Number(item.dominadoEm) || null
    };
}

function dataRevisaoComDias(dias = 1, base = new Date()) {
    const data = new Date(base);
    data.setHours(12, 0, 0, 0);
    data.setDate(data.getDate() + Number(dias || 0));
    return dataLocalISO(data);
}

function obterBlocoCronogramaRevisao() {
    const ativo = appData.activeScheduleBlock;
    if (!ativo?.weekKey || !ativo?.blockId) return null;
    return appData.studySchedule?.weeks?.[ativo.weekKey]?.blocks?.find(bloco => String(bloco.id) === String(ativo.blockId)) || null;
}

function obterContextoRevisaoRapida() {
    const agora = new Date();
    const bloco = obterBlocoCronogramaRevisao();
    const materiaId = bloco?.subjectId || document.getElementById('activeSubjectSelect')?.value || '';
    const materia = appData.cycleItems.find(item => String(item.id) === String(materiaId)) || null;
    return {
        materia,
        assunto: bloco?.topic || '',
        dataEstudo: dataLocalISO(agora),
        horaEstudo: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        scheduleBlockId: bloco?.id || '', scheduleWeekKey: appData.activeScheduleBlock?.weekKey || '', blocoTitulo: bloco?.topic || ''
    };
}

function obterTagsSelecionadasFormulario() {
    return [...document.querySelectorAll('#revisaoTagsSelecao input[type="checkbox"]:checked')].map(input => input.value);
}

function renderTagsRevisaoSelecionaveis(selecionadas = []) {
    const container = document.getElementById('revisaoTagsSelecao');
    if (!container) return;
    if (!appData.revisaoTags.length) {
        container.innerHTML = '<span class="revision-tag-empty">Nenhuma tag criada.</span>';
        return;
    }
    container.innerHTML = [...appData.revisaoTags].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(tag => {
        const segura = escaparRevisaoHtml(tag);
        return `<label class="revision-tag-option"><input type="checkbox" value="${segura}" ${selecionadas.includes(tag) ? 'checked' : ''}><span>${segura}</span></label>`;
    }).join('');
}

let revisaoImagemRascunho = null;
let revisaoImagemProcessando = false;
let revisaoImagemOriginalId = '';
const revisaoImagemCache = new Map();
let revisaoSubjectPicker = null;
function obterSeletorMateriasRevisao() {
    if (!revisaoSubjectPicker) revisaoSubjectPicker = window.KingSubjectPicker.create(document.getElementById('revisaoSubjectsPicker'), {
        subjects: () => appData.cycleItems,
        allowAll: false,
        placeholder: 'Selecione uma ou mais matérias',
        onChange: ids => {
            const principal = appData.cycleItems.find(item => String(item.id) === ids[0]);
            document.getElementById('revisaoMateria').value = principal?.subject || '';
            atualizarAssuntosRevisao();
        }
    });
    revisaoSubjectPicker.refresh();
    return revisaoSubjectPicker;
}

function definirStatusImagemRevisao(mensagem = '', erro = false) {
    const status = document.getElementById('revisaoImagemStatus');
    if (!status) return;
    status.textContent = mensagem;
    status.classList.toggle('error', erro);
}

async function obterImagemRevisao(imageId) {
    if (revisaoImagemCache.has(imageId)) return revisaoImagemCache.get(imageId);
    if (!window.kingCloud?.getReviewImage) throw new Error('A nuvem da foto ainda está sendo preparada.');
    const imagem = await window.kingCloud.getReviewImage(imageId);
    revisaoImagemCache.set(imageId, imagem);
    return imagem;
}

function renderizarPreviaImagemRevisao() {
    const container = document.getElementById('revisaoImagemPreview');
    if (!container) return;
    container.replaceChildren();
    if (!revisaoImagemRascunho) return;
    const figura = document.createElement('figure');
    const img = document.createElement('img');
    img.alt = revisaoImagemRascunho.name || 'Foto da revisão';
    img.hidden = !revisaoImagemRascunho.dataUrl;
    if (revisaoImagemRascunho.dataUrl) img.src = revisaoImagemRascunho.dataUrl;
    const nome = document.createElement('span');
    nome.textContent = revisaoImagemRascunho.name || 'Foto da revisão';
    const remover = document.createElement('button');
    remover.type = 'button';
    remover.textContent = '×';
    remover.setAttribute('aria-label', 'Remover foto da revisão');
    remover.onclick = removerImagemRevisao;
    figura.append(img, nome, remover);
    container.append(figura);
    if (!revisaoImagemRascunho.dataUrl) obterImagemRevisao(revisaoImagemRascunho.id).then(imagem => {
        if (!revisaoImagemRascunho || revisaoImagemRascunho.id !== imagem.id) return;
        revisaoImagemRascunho = { ...revisaoImagemRascunho, dataUrl: imagem.dataUrl };
        img.src = imagem.dataUrl;
        img.hidden = false;
    }).catch(error => definirStatusImagemRevisao(error.message, true));
}

async function selecionarImagemRevisao(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || revisaoImagemProcessando) return;
    const fingerprint = `${file.name}:${file.size}:${file.lastModified}`;
    if (revisaoImagemRascunho?.fingerprint === fingerprint) return definirStatusImagemRevisao('Essa foto já foi selecionada.');
    revisaoImagemProcessando = true;
    definirStatusImagemRevisao('Otimizando a foto para a nuvem…');
    try {
        const imagem = await otimizarImagemCadernoErro(file, 'question');
        revisaoImagemRascunho = { ...imagem, name: file.name || 'Foto da revisão', fingerprint, nova: true };
        renderizarPreviaImagemRevisao();
        definirStatusImagemRevisao('Foto pronta para salvar.');
    } catch (error) {
        definirStatusImagemRevisao(error.message || 'Não foi possível preparar a foto.', true);
    } finally { revisaoImagemProcessando = false; }
}

function removerImagemRevisao() {
    revisaoImagemRascunho = null;
    renderizarPreviaImagemRevisao();
    definirStatusImagemRevisao('A foto será removida ao salvar.');
}

function definirPrazoRevisaoRapida(dias) {
    const input = document.getElementById('revisaoDataAlvo');
    if (!input) return;
    input.value = dataRevisaoComDias(Number(dias) || 0);
    sincronizarPrazoRevisaoRapida();
}

function sincronizarPrazoRevisaoRapida() {
    const valor = document.getElementById('revisaoDataAlvo')?.value || '';
    document.querySelectorAll('[data-review-days]').forEach(botao => {
        const ativo = valor === dataRevisaoComDias(Number(botao.dataset.reviewDays) || 0);
        botao.classList.toggle('active', ativo);
        botao.setAttribute('aria-pressed', String(ativo));
    });
}

function abrirModalRevisao(id = null) {
    if (isRunning && currentMode === 'estudo') toggleTimer();
    const form = document.getElementById('formAddRevisao');
    const select = document.getElementById('revisaoMateria');
    const assunto = document.getElementById('revisaoAssunto');
    const aviso = document.getElementById('revisaoSemMaterias');
    const submit = document.getElementById('revisaoSalvarBotao');
    const itemEncontrado = id ? appData.revisoesItems.find(revisao => revisao.id === Number(id)) : null;
    const item = itemEncontrado ? normalizarItemRevisao(itemEncontrado) : null;
    const contexto = obterContextoRevisaoRapida();
    const temMaterias = appData.cycleItems.length > 0 || Boolean(item);
    form.reset();
    document.getElementById('revisaoModalTitle').textContent = item ? 'Abrir revisão' : 'Revisar depois';
    document.getElementById('revisaoEditId').value = item?.id || '';
    document.getElementById('revisaoOrigem').value = item?.origem || (contexto.scheduleBlockId ? 'cronograma-rapido' : 'captura-rapida');
    document.getElementById('revisaoDataEstudo').value = item?.dataEstudo || contexto.dataEstudo;
    document.getElementById('revisaoHoraEstudo').value = item?.horaEstudo || contexto.horaEstudo;
    document.getElementById('revisaoBlocoId').value = item?.scheduleBlockId || contexto.scheduleBlockId;
    document.getElementById('revisaoSemanaChave').value = item?.scheduleWeekKey || contexto.scheduleWeekKey;
    const materias = appData.cycleItems.map(materia => materia.subject);
    if (item?.materia && !materias.includes(item.materia)) materias.unshift(item.materia);
    select.innerHTML = temMaterias
        ? materias.map(materia => `<option value="${escaparRevisaoHtml(materia)}">${escaparRevisaoHtml(materia)}</option>`).join('')
        : '<option value="">Nenhuma matéria cadastrada</option>';
    const materiaPreferida = item?.materia || contexto.materia?.subject || materias[0] || '';
    select.value = materiaPreferida;
    const ids = item?.materiaIds?.length ? item.materiaIds : [appData.cycleItems.find(materia => materia.subject === materiaPreferida)?.id].filter(Boolean);
    obterSeletorMateriasRevisao().set(ids);
    atualizarAssuntosRevisao();
    assunto.value = item?.assunto || contexto.assunto || '';
    document.getElementById('revisaoDataAlvo').value = item?.dataAlvo || dataRevisaoComDias(1);
    const prioridade = document.querySelector(`#revisaoModal input[name="revisaoPrioridade"][value="${item?.prioridade || 'media'}"]`);
    if (prioridade) prioridade.checked = true;
    document.getElementById('revisaoObservacao').value = item?.observacao || '';
    document.getElementById('revisaoQuestao').value = item?.questao || '';
    document.getElementById('revisaoFonte').value = item?.fonte || '';
    document.getElementById('revisaoNumeroQuestao').value = item?.numeroQuestao || '';
    document.getElementById('revisaoLink').value = item?.link || '';
    document.querySelectorAll('#revisaoMotivos input[type="checkbox"]').forEach(input => { input.checked = Boolean(item?.motivos?.includes(input.value)); });
    revisaoImagemRascunho = item?.imagem ? { ...item.imagem, nova: false } : null;
    revisaoImagemOriginalId = item?.imagem?.id || '';
    definirStatusImagemRevisao('');
    renderizarPreviaImagemRevisao();
    renderTagsRevisaoSelecionaveis(item?.tags || []);
    const possuiDetalhes = Boolean(item && (item.observacao || item.questao || item.fonte || item.numeroQuestao || item.link || item.imagem || item.tags?.length));
    const detalhes = document.querySelector('#revisaoModal .review-optional-details');
    if (detalhes) detalhes.open = possuiDetalhes;
    select.disabled = !temMaterias;
    assunto.disabled = !temMaterias;
    document.getElementById('revisaoDataAlvo').disabled = !temMaterias;
    submit.disabled = !temMaterias;
    submit.textContent = item ? 'Salvar alterações' : 'Adicionar revisão';
    aviso.style.display = temMaterias ? 'none' : 'block';
    document.getElementById('revisaoContextoTitulo').textContent = item ? 'Registro da revisão' : (contexto.blocoTitulo || 'Captura rápida');
    document.getElementById('revisaoContextoDetalhe').textContent = item
        ? `${item.dataEstudo.split('-').reverse().join('/')} às ${item.horaEstudo}`
        : `${contexto.dataEstudo.split('-').reverse().join('/')} às ${contexto.horaEstudo}${contexto.scheduleBlockId ? ' · vinculado ao bloco atual' : ''}`;
    sincronizarPrazoRevisaoRapida();
    document.getElementById('revisaoModal').classList.add('active');
    setTimeout(() => (assunto.value ? document.querySelector('#revisaoMotivos input') : assunto)?.focus(), 80);
}

function atualizarAssuntosRevisao() {
    const materiaNome = document.getElementById('revisaoMateria')?.value;
    const ids = revisaoSubjectPicker?.get() || [];
    const materias = ids.length ? appData.cycleItems.filter(item => ids.includes(String(item.id)))
        : appData.cycleItems.filter(item => normalizarRevisaoTexto(item.subject) === normalizarRevisaoTexto(materiaNome));
    const datalist = document.getElementById('revisaoAssuntosOptions');
    if (!datalist) return;
    datalist.innerHTML = [...new Set(materias.flatMap(materia => (materia.topicos || []).map(topico => topico.nome)))].map(nome => `<option value="${escaparRevisaoHtml(nome)}"></option>`).join('');
}

async function salvarRevisao(e) {
    e.preventDefault();
    if (document.getElementById('revisaoSalvarBotao')?.disabled) return;
    const idEdit = Number(document.getElementById('revisaoEditId').value) || null;
    if (!appData.cycleItems.length && !idEdit) return;
    const motivos = [...document.querySelectorAll('#revisaoMotivos input[type="checkbox"]:checked')].map(input => input.value).filter(motivo => REVISAO_MOTIVOS[motivo]);
    if (!motivos.length) return showToast('Escolha pelo menos um motivo para a revisão.', true);
    const assunto = document.getElementById('revisaoAssunto').value.trim();
    if (!assunto) return showToast('Informe o assunto que precisa voltar ao foco.', true);
    const materiaIds = obterSeletorMateriasRevisao().get();
    if (!materiaIds.length) return showToast('Escolha pelo menos uma matéria.', true);
    const materiaPrincipal = appData.cycleItems.find(item => String(item.id) === materiaIds[0]);
    if (!materiaPrincipal) return showToast('A matéria escolhida não está mais disponível.', true);
    const submit = document.getElementById('revisaoSalvarBotao');
    const idRegistro = idEdit || Date.now();
    const itemAnterior = idEdit ? appData.revisoesItems.find(item => item.id === idEdit) : null;
    const revisoesAntes = structuredClone(appData.revisoesItems);
    let imagemSalva = revisaoImagemRascunho ? normalizarImagemRevisao(revisaoImagemRascunho) : null;
    submit.disabled = true;
    submit.textContent = revisaoImagemRascunho?.nova ? 'Enviando foto…' : 'Salvando…';
    try {
        if (revisaoImagemRascunho?.nova) {
            if (!window.kingCloud?.saveReviewImage) throw new Error('A nuvem da foto ainda não está disponível. Aguarde e tente novamente.');
            imagemSalva = await window.kingCloud.saveReviewImage({ ...revisaoImagemRascunho, reviewId: idRegistro });
            revisaoImagemCache.set(imagemSalva.id, { ...imagemSalva, dataUrl: revisaoImagemRascunho.dataUrl });
        }
    const dados = {
        materia: materiaPrincipal.subject,
        materiaIds,
        assunto,
        motivos,
        observacao: document.getElementById('revisaoObservacao').value.trim(),
        questao: document.getElementById('revisaoQuestao').value.trim(),
        fonte: document.getElementById('revisaoFonte').value.trim(),
        numeroQuestao: document.getElementById('revisaoNumeroQuestao').value.trim(),
        link: document.getElementById('revisaoLink').value.trim(),
        dataEstudo: document.getElementById('revisaoDataEstudo').value,
        horaEstudo: document.getElementById('revisaoHoraEstudo').value,
        dataAlvo: document.getElementById('revisaoDataAlvo').value,
        prioridade: document.querySelector('#revisaoModal input[name="revisaoPrioridade"]:checked')?.value || 'media',
        origem: document.getElementById('revisaoOrigem').value || 'manual',
        scheduleBlockId: document.getElementById('revisaoBlocoId').value,
        scheduleWeekKey: document.getElementById('revisaoSemanaChave').value,
        blocoTitulo: itemAnterior?.blocoTitulo || obterContextoRevisaoRapida().blocoTitulo,
        imagem: imagemSalva,
        tags: obterTagsSelecionadasFormulario(),
        atualizadoEm: Date.now()
    };
    if (idEdit) {
        const indice = appData.revisoesItems.findIndex(item => item.id === idEdit);
        if (indice < 0) return;
        // Trocou a data aqui: ela passa a ser sua (manual).
        if (dados.dataAlvo && dados.dataAlvo !== itemAnterior.dataAlvo) Object.assign(dados, { dataManual: true, dataAutomatica: itemAnterior.dataAutomatica || itemAnterior.dataAlvo });
        appData.revisoesItems[indice] = normalizarItemRevisao({ ...appData.revisoesItems[indice], ...dados });
    } else {
        appData.revisoesItems.push(normalizarItemRevisao({ id: idRegistro, ...dados, dataManual: Boolean(dados.dataAlvo), status: 'pendente', criadoEm: Date.now() }));
    }
    saveAppData();
    renderizarRevisoes();
    fecharModal('revisaoModal');
        if (revisaoImagemOriginalId && revisaoImagemOriginalId !== imagemSalva?.id) {
            revisaoImagemCache.delete(revisaoImagemOriginalId);
            window.kingCloud?.deleteReviewImage?.(revisaoImagemOriginalId).catch(() => {});
        }
        showToast(idEdit ? 'Revisão atualizada.' : '✓ Revisão adicionada. Continue seu estudo.');
    } catch (error) {
        appData.revisoesItems = revisoesAntes;
        renderizarRevisoes();
        if (revisaoImagemRascunho?.nova && imagemSalva?.id && imagemSalva.id !== revisaoImagemOriginalId) {
            revisaoImagemCache.delete(imagemSalva.id);
            window.kingCloud?.deleteReviewImage?.(imagemSalva.id).catch(() => {});
        }
        definirStatusImagemRevisao(error.message || 'Não foi possível salvar a revisão.', true);
        showToast(error.message || 'Não foi possível salvar a revisão.', true);
    } finally {
        submit.disabled = false;
        submit.textContent = idEdit ? 'Salvar alterações' : 'Adicionar revisão';
    }
}

function marcarRevisaoDominada(id, quieto = false) {
    const item = appData.revisoesItems.find(revisao => revisao.id === Number(id));
    if (!item || item.dominadoEm) return;
    const agora = Date.now();
    if (item.origem === 'trilha') {
        const topico = encontrarAssuntoDaTrilha(item)?.topic;
        if (topico?.trilha) {
            topico.trilha.encerradaEm = dataLocalISO();
            topico.trilha.motivoEncerramento = 'dominado';
            appData.revisoesItems.filter(revisao => revisao.origem === 'trilha' && String(revisao.topicId) === String(item.topicId)
                && revisao.status !== 'revisado').forEach(revisao => {
                revisao.status = 'revisado';
                revisao.dataAlvo = '';
                revisao.dominadoEm = agora;
                revisao.revisadoEm = agora;
                revisao.atualizadoEm = agora;
            });
        }
    }
    item.status = 'revisado';
    item.dataAlvo = '';
    item.dominadoEm = agora;
    item.revisadoEm = agora;
    item.atualizadoEm = agora;
    item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: 'dominado', em: agora }].slice(-20);
    saveAppData();
    renderizarRevisoes();
    if (!quieto) showToast('Assunto dominado. Ele não será agendado para novas revisões.');
}

function adiarRevisao(id, dias = 1) {
    const item = appData.revisoesItems.find(revisao => revisao.id === Number(id));
    if (!item) return;
    const hoje = dataISOParaLocal(dataLocalISO());
    const atual = dataISOParaLocal(window.KingRevisoes?.dueOf?.(item) || item.dataAlvo);
    const base = atual && atual > hoje ? atual : hoje;
    item.dataAlvo = dataRevisaoComDias(Math.max(1, Number(dias) || 1), base);
    if (item.origem === 'trilha') window.KingReviewTrailCore?.reschedule(encontrarAssuntoDaTrilha(item)?.topic, item.dataAlvo);
    if (item.status !== 'fraco') item.status = 'pendente';
    item.atualizadoEm = Date.now();
    item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: 'adiada', dias: Number(dias) || 1, em: Date.now(), dataAlvo: item.dataAlvo }].slice(-20);
    saveAppData(); renderizarRevisoes();
    showToast(`Revisão adiada para ${new Date(`${item.dataAlvo}T12:00:00`).toLocaleDateString('pt-BR')}.`);
}

function abrirReagendamentoRevisao(id) {
    const item = appData.revisoesItems.find(revisao => revisao.id === id);
    if (!item) return;
    document.getElementById('reagendarRevisaoId').value = item.id;
    document.getElementById('reagendarRevisaoResumo').textContent = `${item.materia} • ${item.assunto}`;
    document.getElementById('reagendarRevisaoData').value = item.dataAlvo || '';
    document.getElementById('reagendarRevisaoModal').classList.add('active');
}

function salvarReagendamentoRevisao(e) {
    e.preventDefault();
    const id = Number(document.getElementById('reagendarRevisaoId').value);
    const item = appData.revisoesItems.find(revisao => revisao.id === id);
    if (!item) return;
    if (!item.dataManual) item.dataAutomatica = window.KingRevisoes?.dueOf?.(item) || item.dataAlvo;
    item.dataManual = true;
    item.dataAlvo = document.getElementById('reagendarRevisaoData').value;
    if (item.origem === 'trilha') window.KingReviewTrailCore?.reschedule(encontrarAssuntoDaTrilha(item)?.topic, item.dataAlvo);
    item.status = 'pendente';
    item.ultimaRevisaoEm = dataLocalISO();
    item.atualizadoEm = Date.now();
    item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: 'reagendada', em: Date.now(), dataAlvo: item.dataAlvo }].slice(-20);
    saveAppData();
    renderizarRevisoes();
    fecharModal('reagendarRevisaoModal');
    showToast('Nova data de revisão marcada.');
}

function abrirModalTagsRevisao() {
    cancelarEdicaoTagRevisao();
    renderGerenciadorTagsRevisao();
    document.getElementById('tagsRevisaoModal').classList.add('active');
    setTimeout(() => document.getElementById('novaTagRevisao')?.focus(), 50);
}

function renderGerenciadorTagsRevisao() {
    const lista = document.getElementById('revisaoTagsLista');
    if (!lista) return;
    lista.innerHTML = appData.revisaoTags.length
        ? [...appData.revisaoTags].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(tag => `<span class="revision-tag-chip revision-tag-manage"><span>${escaparRevisaoHtml(tag)}</span><button type="button" onclick="editarTagRevisao('${encodeURIComponent(tag)}')" aria-label="Alterar ${escaparRevisaoHtml(tag)}">✎</button><button type="button" onclick="excluirTagRevisao('${encodeURIComponent(tag)}')" aria-label="Excluir ${escaparRevisaoHtml(tag)}">×</button></span>`).join('')
        : '<span class="revision-tag-empty">Crie sua primeira tag para reutilizá-la nas revisões.</span>';
}

let tagRevisaoEmEdicao = '';

function editarTagRevisao(tagCodificada) {
    const tag = decodeURIComponent(tagCodificada || '');
    if (!appData.revisaoTags.includes(tag)) return;
    tagRevisaoEmEdicao = tag;
    document.getElementById('novaTagRevisao').value = tag;
    document.getElementById('salvarTagRevisaoButton').textContent = 'Salvar';
    document.getElementById('cancelarEdicaoTagRevisao').hidden = false;
    document.getElementById('novaTagRevisao').focus();
}

function cancelarEdicaoTagRevisao() {
    tagRevisaoEmEdicao = '';
    const input = document.getElementById('novaTagRevisao');
    if (input) input.value = '';
    const botao = document.getElementById('salvarTagRevisaoButton');
    if (botao) botao.textContent = 'Criar';
    const cancelar = document.getElementById('cancelarEdicaoTagRevisao');
    if (cancelar) cancelar.hidden = true;
}

function excluirTagRevisao(tagCodificada) {
    const tag = decodeURIComponent(tagCodificada || '');
    if (!appData.revisaoTags.includes(tag)) return;
    abrirModalDeletar('revisaoTag', tag, 'Excluir esta tag?', `A tag “${tag}” será retirada também das revisões em que foi usada. As revisões não serão apagadas.`);
}

function salvarTagRevisao(e) {
    e.preventDefault();
    const input = document.getElementById('novaTagRevisao');
    const tag = input.value.trim();
    if (!tag) return;
    if (appData.revisaoTags.some(item => item !== tagRevisaoEmEdicao && normalizarRevisaoTexto(item) === normalizarRevisaoTexto(tag))) {
        return showToast('Essa tag já existe.', true);
    }
    const selecionadas = obterTagsSelecionadasFormulario();
    const tagAntiga = tagRevisaoEmEdicao;
    if (tagRevisaoEmEdicao) {
        const antiga = tagRevisaoEmEdicao;
        appData.revisaoTags = appData.revisaoTags.map(item => item === antiga ? tag : item);
        appData.revisoesItems.forEach(revisao => revisao.tags = (revisao.tags || []).map(item => item === antiga ? tag : item));
    } else appData.revisaoTags.push(tag);
    saveAppData();
    const editada = Boolean(tagRevisaoEmEdicao);
    cancelarEdicaoTagRevisao();
    renderGerenciadorTagsRevisao();
    renderTagsRevisaoSelecionaveis(selecionadas.map(item => editada && item === tagAntiga ? tag : item));
    renderizarRevisoes();
    showToast(editada ? 'Tag alterada em todas as revisões.' : 'Tag criada e pronta para usar.');
}

function revisaoEstaAtiva(item) {
    return item?.status !== 'revisado';
}

function formatarPrazoRevisao(item) {
    if (item.dominadoEm) return 'Sem novas revisões';
    if (!item.dataAlvo) return 'Sem data definida';
    const hoje = dataLocalISO();
    // Sem cobrança: a que passou da data aparece como de hoje.
    if (item.dataAlvo <= hoje) return 'Hoje';
    if (item.dataAlvo === dataRevisaoComDias(1)) return 'Amanhã';
    return new Date(`${item.dataAlvo}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '');
}

function atualizarResumoRevisoesCronograma() {
    const painel = document.getElementById('scheduleReviewQueue'), titulo = document.getElementById('scheduleReviewQueueTitle');
    if (!painel || !titulo || !window.KingRevisoes) return;
    const dia = window.KingRevisoes.view();
    painel.hidden = !dia.today.length;
    titulo.textContent = dia.today.length ? `${pluralizar(dia.today.length, 'revisão', 'revisões')} para hoje · cerca de ${dia.minutes} min` : 'Nenhuma revisão para hoje';
}

function iniciarFilaRevisoesHoje() { showSection('revisoes'); window.KingRevisoes?.start(); }

async function abrirImagemRevisao(imageId, nome = 'Foto da revisão') {
    try { nome = decodeURIComponent(nome); } catch (_) { /* nome já estava legível */ }
    const modal = document.getElementById('errorImageViewerModal');
    const conteudo = document.getElementById('errorImageViewerContent');
    const legenda = document.getElementById('errorImageViewerCaption');
    const carregando = document.getElementById('errorImageViewerLoading');
    if (!modal || !conteudo || !carregando) return;
    modal.classList.add('active');
    conteudo.hidden = true;
    carregando.hidden = false;
    carregando.textContent = 'Carregando foto…';
    legenda.textContent = nome;
    try {
        const imagem = await obterImagemRevisao(imageId);
        conteudo.src = imagem.dataUrl;
        conteudo.alt = imagem.name || nome;
        conteudo.hidden = false;
        carregando.hidden = true;
        legenda.textContent = imagem.name || nome;
    } catch (error) {
        carregando.textContent = error.message || 'Não foi possível abrir a foto.';
    }
}

function definirDataRevisaoFechamento(id, dias) {
    const item = appData.revisoesItems.find(revisao => revisao.id === Number(id));
    if (!item) return;
    if (!item.dataManual) item.dataAutomatica = window.KingRevisoes?.dueOf?.(item) || item.dataAlvo;
    item.dataManual = true;
    item.dataAlvo = dataRevisaoComDias(Number(dias) || 0);
    if (item.origem === 'trilha') window.KingReviewTrailCore?.reschedule(encontrarAssuntoDaTrilha(item)?.topic, item.dataAlvo);
    item.status = 'pendente';
    item.atualizadoEm = Date.now();
    item.historicoRevisoes = [...(item.historicoRevisoes || []), { acao: 'reagendada', em: Date.now(), dataAlvo: item.dataAlvo }].slice(-20);
    saveAppData();
    renderizarRevisoes();
    const dataDoFechamento = document.getElementById('scheduleDayCloseReviews')?.dataset.date || dataLocalISO();
    renderizarRevisoesFechamentoDia(dataDoFechamento);
    showToast(`Revisão organizada para ${formatarPrazoRevisao(item).toLocaleLowerCase('pt-BR')}.`);
}

function renderizarRevisoesFechamentoDia(dataISO = dataLocalISO()) {
    const lista = document.getElementById('scheduleDayCloseReviewsList');
    const contador = document.getElementById('scheduleDayCloseReviewsCount');
    const secao = document.getElementById('scheduleDayCloseReviews');
    if (!lista || !contador || !secao) return;
    secao.dataset.date = dataISO;
    const itens = appData.revisoesItems.filter(item => {
        const criadoEm = Number(item.criadoEm);
        const dataCriacao = criadoEm > 0 ? dataLocalISO(new Date(criadoEm)) : '';
        return item.dataEstudo === dataISO || dataCriacao === dataISO;
    });
    contador.textContent = pluralizar(itens.length, 'revisão registrada', 'revisões registradas');
    secao.classList.toggle('empty', !itens.length);
    if (!itens.length) {
        lista.innerHTML = '<p>Nenhuma revisão foi adicionada neste dia.</p>';
        return;
    }
    lista.innerHTML = itens.map(item => `<article><div><strong>${escaparRevisaoHtml(item.materia)} — ${escaparRevisaoHtml(item.assunto)}</strong><small>${formatarPrazoRevisao(item)}</small></div><span><button type="button" onclick="definirDataRevisaoFechamento(${item.id},1)">Amanhã</button><button type="button" onclick="definirDataRevisaoFechamento(${item.id},3)">+3 dias</button><button type="button" onclick="abrirReagendamentoRevisao(${item.id})">Outra data</button></span></article>`).join('');
}

function renderizarRevisoes() {
    appData.revisoesItems = appData.revisoesItems.map(normalizarItemRevisao);
    window.KingRevisoes?.render();
    window.KingRevisoes?.renderMap();
    atualizarResumoRevisoesCronograma();
    atualizarIndicadoresNavegacao();
}

const CADERNO_ERROS_TIPOS = {
    conteudo: { nome: 'Lacuna de conteúdo', curto: 'Conteúdo', icone: '◇' },
    interpretacao: { nome: 'Interpretação', curto: 'Interpretação', icone: '⌕' },
    calculo: { nome: 'Cálculo ou execução', curto: 'Cálculo', icone: '±' },
    atencao: { nome: 'Atenção', curto: 'Atenção', icone: '!' },
    estrategia: { nome: 'Estratégia ou tempo', curto: 'Estratégia', icone: '⌁' }
};
const cadernoErroImagemCache = new Map();
function normalizarItemCadernoErro(item) {
    item = window.KingErrosCore.migrate(item || {});
    const agora = Date.now();
    const tipo = CADERNO_ERROS_TIPOS[item?.tipo] ? item.tipo : 'conteudo';
    const etapa = Math.max(0, Math.min(3, Number(item?.etapaRevisao) || 0));
    const status = item?.status === 'dominado' ? 'dominado' : 'aprendendo';
    return {
        id: Number(item?.id) || agora,
        materia: String(item?.materia || 'Sem matéria').slice(0, 50),
        assunto: String(item?.assunto || 'Assunto não informado').slice(0, 80),
        origem: String(item?.origem || '').slice(0, 80),
        tipo,
        questao: String(item?.questao || '').slice(0, 1200),
        minhaResposta: String(item?.minhaResposta || '').slice(0, 700),
        respostaCorreta: String(item?.respostaCorreta || '').slice(0, 900),
        causa: String(item?.causa || '').slice(0, 500),
        regra: String(item?.regra || '').slice(0, 240),
        gatilho: String(item?.gatilho || '').slice(0, 120),
        pendente: item?.pendente === true,
        ...(item?.topicId ? { topicId: String(item.topicId) } : {}),
        ...(item?.questaoId ? { questaoId: String(item.questaoId).slice(0, 80), dif: Number(item.dif) || 0 } : {}),
        ...(item?.causaOk === false ? { causaOk: false } : {}),
        ...(item?.sugestao ? { sugestao: { resposta: String(item.sugestao.resposta || '').slice(0, 900), regra: String(item.sugestao.regra || '').slice(0, 240) } } : {}),
        imagens: (Array.isArray(item?.imagens) ? item.imagens : []).filter(imagem => imagem?.id).slice(0, 8).map(imagem => ({
            id: String(imagem.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 90),
            name: String(imagem.name || 'Imagem da questão').slice(0, 100),
            context: imagem.context === 'rule' ? 'rule' : 'question',
            type: ['image/png', 'image/jpeg', 'image/webp'].includes(imagem.type) ? imagem.type : 'image/webp',
            width: Math.max(1, Math.min(2400, Number(imagem.width) || 1)),
            height: Math.max(1, Math.min(2400, Number(imagem.height) || 1))
        })).filter(imagem => imagem.id),
        ciclo: 1,
        etapaRevisao: etapa,
        ...(Number(item?.recaidas) ? { recaidas: Number(item.recaidas) } : {}),
        proximaRevisao: status === 'dominado' ? '' : (item?.proximaRevisao || dataLocalISO()),
        status,
        revisoes: Math.max(0, Number(item?.revisoes) || 0),
        historicoRevisoes: Array.isArray(item?.historicoRevisoes) ? item.historicoRevisoes.slice(-12) : [],
        criadoEm: Number(item?.criadoEm) || agora,
        atualizadoEm: Number(item?.atualizadoEm) || Number(item?.criadoEm) || agora,
        ultimaRevisaoEm: Number(item?.ultimaRevisaoEm) || null,
        dominadoEm: Number(item?.dominadoEm) || null
    };
}

function obterItensCadernoErros() {
    appData.cadernoErrosItems = (Array.isArray(appData.cadernoErrosItems) ? appData.cadernoErrosItems : []).map(normalizarItemCadernoErro);
    return appData.cadernoErrosItems;
}

function dataCadernoErroComDias(dias) {
    const data = new Date();
    data.setHours(12, 0, 0, 0);
    data.setDate(data.getDate() + dias);
    return dataLocalISO(data);
}

function formatarDataCadernoErro(valor) {
    if (!valor) return 'Sem nova revisão';
    const data = dataISOParaLocal(valor);
    if (!data) return 'Data a definir';
    const hoje = dataISOParaLocal(dataLocalISO());
    const diferenca = Math.round((data - hoje) / 86400000);
    if (diferenca <= 0) return 'Revisar hoje';
    if (diferenca === 1) return 'Revisar amanhã';
    return `Revisar em ${data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}`;
}

function identificadorImagemCadernoErro() {
    return `img_${crypto.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function carregarArquivoImagem(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const imagem = new Image();
        imagem.onload = () => { URL.revokeObjectURL(url); resolve(imagem); };
        imagem.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler uma das imagens.')); };
        imagem.src = url;
    });
}

async function otimizarImagemCadernoErro(file, contexto = 'question') {
    if (!file?.type?.startsWith('image/')) throw new Error('Selecione apenas imagens.');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Use imagens PNG, JPG ou WebP.');
    if (file.size > 12 * 1024 * 1024) throw new Error('Cada imagem pode ter no máximo 12 MB antes da otimização.');
    const imagem = await carregarArquivoImagem(file);
    const limite = 1800;
    let escala = Math.min(1, limite / Math.max(imagem.naturalWidth, imagem.naturalHeight));
    let largura = Math.max(1, Math.round(imagem.naturalWidth * escala));
    let altura = Math.max(1, Math.round(imagem.naturalHeight * escala));
    const canvas = document.createElement('canvas');
    const contextoCanvas = canvas.getContext('2d', { alpha: false });
    if (!contextoCanvas) throw new Error('Seu navegador não conseguiu preparar a imagem.');
    let qualidade = .88;
    let dataUrl = '';
    for (let tentativa = 0; tentativa < 8; tentativa += 1) {
        canvas.width = largura;
        canvas.height = altura;
        contextoCanvas.fillStyle = '#ffffff';
        contextoCanvas.fillRect(0, 0, largura, altura);
        contextoCanvas.drawImage(imagem, 0, 0, largura, altura);
        dataUrl = canvas.toDataURL('image/webp', qualidade);
        if (dataUrl.length <= 680000) break;
        largura = Math.max(480, Math.round(largura * .82));
        altura = Math.max(320, Math.round(altura * .82));
        qualidade = Math.max(.58, qualidade - .06);
    }
    if (!dataUrl || dataUrl.length > 680000) throw new Error('A imagem ficou grande demais. Recorte-a e tente novamente.');
    return { id: identificadorImagemCadernoErro(), name: file.name || (contexto === 'rule' ? 'Imagem da regra anti-erro' : 'Imagem da questão'), context: contexto === 'rule' ? 'rule' : 'question', type: 'image/webp', width: largura, height: altura, dataUrl, nova: true };
}

async function obterImagemCadernoErro(imageId) {
    if (cadernoErroImagemCache.has(imageId)) return cadernoErroImagemCache.get(imageId);
    if (!window.kingCloud?.getErrorImage) throw new Error('A nuvem de imagens ainda está sendo preparada.');
    const imagem = await window.kingCloud.getErrorImage(imageId);
    cadernoErroImagemCache.set(imageId, imagem);
    return imagem;
}

function carregarImagensCadernoErro(container = document) {
    container.querySelectorAll('.error-image-open:not(.loaded):not(.loading)').forEach(botao => {
        botao.classList.add('loading');
        obterImagemCadernoErro(botao.dataset.imageId).then(imagem => {
            const img = botao.querySelector('img');
            if (img) img.src = imagem.dataUrl;
            botao.classList.remove('loading');
            botao.classList.add('loaded');
        }).catch(() => {
            botao.classList.remove('loading');
            botao.classList.add('failed');
            const placeholder = botao.querySelector('.error-image-placeholder');
            if (placeholder) placeholder.textContent = '!';
        });
    });
}

async function abrirImagemCadernoErro(imageId) {
    const modal = document.getElementById('errorImageViewerModal');
    const conteudo = document.getElementById('errorImageViewerContent');
    const carregando = document.getElementById('errorImageViewerLoading');
    const legenda = document.getElementById('errorImageViewerCaption');
    if (!modal || !conteudo || !carregando || !legenda) return;
    modal.classList.add('active');
    conteudo.hidden = true;
    conteudo.removeAttribute('src');
    carregando.hidden = false;
    carregando.textContent = 'Carregando imagem…';
    legenda.textContent = '';
    try {
        const imagem = await obterImagemCadernoErro(imageId);
        conteudo.src = imagem.dataUrl;
        conteudo.alt = imagem.name;
        conteudo.hidden = false;
        carregando.hidden = true;
        legenda.textContent = imagem.name;
    } catch (error) {
        carregando.textContent = error.message || 'Não foi possível abrir a imagem.';
    }
}

function htmlMiniaturasCadernoErro(imagens = [], contexto = 'card') {
    if (!imagens.length) return '';
    return `<div class="error-saved-images ${contexto}">${imagens.map(imagem => `<button type="button" class="error-image-open" data-image-id="${escaparRevisaoHtml(imagem.id)}" onclick="abrirImagemCadernoErro(this.dataset.imageId)" aria-label="Abrir ${escaparRevisaoHtml(imagem.name)}"><img alt="${escaparRevisaoHtml(imagem.name)}" loading="lazy"><span class="error-image-placeholder" aria-hidden="true">▧</span></button>`).join('')}</div>`;
}

function renderizarCadernoErros() { window.KingErros?.render(); }

const SIMULADO_FORMATOS = {
    area: { total: 45, area: '' },
    dia1: { total: 90, area: '1º dia ENEM' },
    dia2: { total: 90, area: '2º dia ENEM' },
    completo: { total: 180, area: 'ENEM completo' },
    personalizado: { total: 45, area: 'Geral' }
};
let simuladoSubjectPicker = null;
function obterSeletorMateriasSimulado() {
    if (!simuladoSubjectPicker) simuladoSubjectPicker = window.KingSubjectPicker.create(document.getElementById('simSubjectsPicker'), {
        subjects: () => appData.cycleItems,
        placeholder: 'Relacionar matérias cadastradas'
    });
    simuladoSubjectPicker.refresh();
    return simuladoSubjectPicker;
}

function selecionarAreaSimulado(valor) {
    const select = document.getElementById('simArea');
    const area = String(valor || 'Geral');
    if (![...select.options].some(option => option.value === area)) select.add(new Option(area, area));
    select.value = area;
}

function atualizarFormatoSimulado(aplicarPadrao = true) {
    const formato = document.getElementById('simFormat').value || 'area';
    const configuracao = SIMULADO_FORMATOS[formato] || SIMULADO_FORMATOS.personalizado;
    document.getElementById('simAreaGroup').hidden = formato !== 'area' && formato !== 'personalizado';
    if (aplicarPadrao) {
        document.getElementById('simTotal').value = configuracao.total;
        if (configuracao.area) selecionarAreaSimulado(configuracao.area);
    }
    atualizarResumoSimulado();
}

function atualizarResumoSimulado() {
    const total = Math.max(1, Number(document.getElementById('simTotal')?.value) || 1);
    const acertos = Math.max(0, Number(document.getElementById('simAcertos')?.value) || 0);
    const brancos = Math.max(0, Number(document.getElementById('simBrancos')?.value) || 0);
    const valido = acertos + brancos <= total;
    document.getElementById('simCalculatedErrors').textContent = valido ? String(total - acertos - brancos) : '—';
    document.getElementById('simLiveScore').textContent = valido ? `${Math.round(acertos / total * 100)}%` : 'Confira';
}

function abrirModalSimulado() {
    document.getElementById('formAddSimulado').reset();
    obterSeletorMateriasSimulado().set([]);
    document.getElementById('simEditId').value = '';
    document.getElementById('simFormat').value = 'area';
    selecionarAreaSimulado('Linguagens, Códigos e suas Tecnologias');
    document.getElementById('simTotal').value = 45;
    document.getElementById('simAcertos').value = 0;
    document.getElementById('simBrancos').value = 0;
    document.getElementById('simCreateReview').checked = true;
    document.getElementById('simFileName').textContent = 'Anexar prova, gabarito ou relatório';
    document.getElementById('simAttachmentData').value = '';
    document.getElementById('simuladoModalTitle').textContent = 'Registrar simulado';
    document.getElementById('simDate').value = dataLocalISO(new Date());
    atualizarFormatoSimulado(false);
    document.getElementById('simuladoModal').classList.add('active');
}

function editarSimulado(id) {
    const sim = appData.simuladosItems.find(i => i.id === id);
    if (!sim) return;
    if (sim.generatedExamId) return window.KingMockExams?.openExam(sim.generatedExamId);
    document.getElementById('formAddSimulado').reset();
    obterSeletorMateriasSimulado().set(sim.subjectIds || []);
    document.getElementById('simEditId').value = sim.id;
    document.getElementById('simTitle').value = sim.title || '';
    document.getElementById('simDate').value = sim.date || dataLocalISO(new Date());
    document.getElementById('simTempo').value = sim.tempoMin || '';
    document.getElementById('simFormat').value = SIMULADO_FORMATOS[sim.format] ? sim.format : 'area';
    selecionarAreaSimulado(sim.area || 'Geral');
    document.getElementById('simTotal').value = sim.total || 45;
    document.getElementById('simAcertos').value = sim.acertos || 0;
    document.getElementById('simBrancos').value = sim.brancos || 0;
    document.getElementById('simPreparation').value = sim.preparation || '';
    document.getElementById('simMainError').value = sim.mainError || '';
    document.getElementById('simWeakTopics').value = sim.weakTopics || '';
    document.getElementById('simNextStep').value = sim.nextStep || '';
    document.getElementById('simCreateReview').checked = false;
    document.getElementById('simAttachmentData').value = sim.attachment || '';
    document.getElementById('simFileName').textContent = sim.attachment ? 'Arquivo anexado — clique para trocar' : 'Anexar prova, gabarito ou relatório';
    document.getElementById('simuladoModalTitle').textContent = 'Editar simulado';
    atualizarFormatoSimulado(false);
    document.getElementById('simuladoModal').classList.add('active');
}

function salvarSimulado(e) {
    e.preventDefault();
    const antes = { simulados: structuredClone(appData.simuladosItems), revisoes: structuredClone(appData.revisoesItems) };
    const idEdit = document.getElementById('simEditId').value;
    const title = document.getElementById('simTitle').value.trim();
    const date = document.getElementById('simDate').value;
    const tempoMin = Math.max(1, Number(document.getElementById('simTempo').value) || 1);
    const format = document.getElementById('simFormat').value || 'area';
    const area = format === 'area' || format === 'personalizado' ? document.getElementById('simArea').value : SIMULADO_FORMATOS[format].area;
    const total = Math.max(1, Number(document.getElementById('simTotal').value) || 1);
    const acertos = Math.max(0, Number(document.getElementById('simAcertos').value) || 0);
    const brancos = Math.max(0, Number(document.getElementById('simBrancos').value) || 0);
    if (acertos + brancos > total) return showToast('Acertos e questões em branco não podem ultrapassar o total.', true);
    const registro = {
        title, date, tempoMin, format, area, total, acertos, brancos, erros: total - acertos - brancos,
        subjectIds: obterSeletorMateriasSimulado().get(),
        preparation: document.getElementById('simPreparation').value,
        mainError: document.getElementById('simMainError').value,
        weakTopics: document.getElementById('simWeakTopics').value.trim(),
        nextStep: document.getElementById('simNextStep').value.trim(),
        attachment: document.getElementById('simAttachmentData').value
    };
    if (idEdit) {
        const index = appData.simuladosItems.findIndex(item => item.id == idEdit);
        if (index > -1) appData.simuladosItems[index] = { ...appData.simuladosItems[index], ...registro };
    } else appData.simuladosItems.push({ id: Date.now(), ...registro });
    const materiaPrincipalSimulado = appData.cycleItems.find(item => String(item.id) === String(registro.subjectIds[0]));
    const revisaoCriada = document.getElementById('simCreateReview').checked
        ? criarRevisaoAutomaticaRegistro(materiaPrincipalSimulado?.subject || area, registro.nextStep || registro.weakTopics, 1, 'simulado-reflexao')
        : false;
    if (revisaoCriada) appData.revisoesItems.at(-1).materiaIds = registro.subjectIds;
    try { saveAppData(); }
    catch { appData.simuladosItems = antes.simulados; appData.revisoesItems = antes.revisoes; showToast('Não foi possível salvar o simulado. Seus dados anteriores foram mantidos.', true); return; }
    renderizarSimulados();
    renderizarRevisoes();
    fecharModal('simuladoModal');
    showToast(revisaoCriada ? '🎯 Simulado salvo e próximo foco agendado.' : '🎯 Simulado salvo com seu diagnóstico.');
}

function filtrarSimulados(area = 'todas') {
    filtroSimuladosAtual = area || 'todas';
    renderizarSimulados();
}

function renderizarSimulados() {
    const list = document.getElementById('listaSimulados');
    const trend = document.getElementById('simuladosTrend');
    if (!list) return;
    const todos = Array.isArray(appData.simuladosItems) ? appData.simuladosItems : [];
    const areas = [...new Set(todos.map(item => item.area || 'Geral'))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const seletor = document.getElementById('simuladoAreaFilter');
    if (seletor) {
        seletor.innerHTML = '<option value="todas">Todas as áreas</option>' + areas.map(area => `<option value="${escaparRevisaoHtml(area)}">${escaparRevisaoHtml(area)}</option>`).join('');
        if (!areas.includes(filtroSimuladosAtual)) filtroSimuladosAtual = 'todas';
        seletor.value = filtroSimuladosAtual;
    }

    const totalAcertos = todos.reduce((soma, item) => soma + (Number(item.acertos) || 0), 0);
    const totalQuestoes = todos.reduce((soma, item) => soma + (Number(item.total) || (Number(item.acertos) || 0) + (Number(item.erros) || 0)), 0);
    const totalTempo = todos.reduce((soma, item) => soma + (Number(item.tempoMin) || 0), 0);
    const areasMap = todos.reduce((mapa, item) => {
        const area = item.area || 'Geral';
        if (!mapa[area]) mapa[area] = { acertos: 0, total: 0 };
        mapa[area].acertos += Number(item.acertos) || 0;
        mapa[area].total += Number(item.total) || (Number(item.acertos) || 0) + (Number(item.erros) || 0);
        return mapa;
    }, {});
    const areasOrdenadas = Object.keys(areasMap).filter(area => areasMap[area].total > 0).sort((a, b) => (areasMap[b].acertos / areasMap[b].total) - (areasMap[a].acertos / areasMap[a].total));
    const forte = areasOrdenadas[0] || '-';
    const fraca = areasOrdenadas.at(-1) || '-';
    const tempoQuestao = totalQuestoes ? Math.round(totalTempo * 60 / totalQuestoes) : 0;
    document.getElementById('sim-media-acertos').textContent = totalQuestoes ? `${Math.round(totalAcertos / totalQuestoes * 100)}%` : '0%';
    document.getElementById('sim-tempo-questao').textContent = `${Math.floor(tempoQuestao / 60)}m ${String(tempoQuestao % 60).padStart(2, '0')}s`;
    document.getElementById('sim-ponto-forte').textContent = forte === '-' ? forte : forte.split(',')[0].split(' e ')[0];
    document.getElementById('sim-ponto-fraco').textContent = fraca === '-' ? fraca : fraca.split(',')[0].split(' e ')[0];
    appData.piorAreaGargalo = fraca === '-' ? null : fraca;

    const recentes = [...todos].sort((a, b) => new Date(a.date) - new Date(b.date)).slice(-6);
    if (trend) {
        trend.innerHTML = recentes.length ? recentes.map(item => {
            const total = Number(item.total) || (Number(item.acertos) || 0) + (Number(item.erros) || 0) || 1;
            const percentual = Math.round((Number(item.acertos) || 0) / total * 100);
            const data = dataISOParaLocal(item.date);
            return `<div class="trend-column" title="${escaparRevisaoHtml(item.title || 'Simulado')}: ${percentual}%"><strong>${percentual}%</strong><i style="height:${Math.max(4, percentual)}%"></i><small>${data ? data.toLocaleDateString('pt-BR', { day:'2-digit', month:'short' }).replace('.','') : '—'}</small></div>`;
        }).join('') : '<div class="workspace-empty"><strong>O gráfico aparece após o primeiro simulado</strong><p>Use os resultados para enxergar evolução, não para se comparar com outras pessoas.</p></div>';
    }
    const legenda = document.getElementById('simTrendCaption');
    if (legenda) {
        if (recentes.length < 2) legenda.textContent = recentes.length ? 'Primeiro registro' : 'Sem dados';
        else {
            const nota = item => Math.round((Number(item.acertos) || 0) / (Number(item.total) || (Number(item.acertos) || 0) + (Number(item.erros) || 0) || 1) * 100);
            const diferenca = nota(recentes.at(-1)) - nota(recentes.at(-2));
            legenda.textContent = diferenca === 0 ? 'Estável' : `${diferenca > 0 ? '+' : ''}${diferenca} p.p.`;
        }
    }

    const visiveis = [...todos].filter(item => filtroSimuladosAtual === 'todas' || (item.area || 'Geral') === filtroSimuladosAtual).sort((a, b) => new Date(b.date) - new Date(a.date));
    const resultado = document.getElementById('simuladosResultado');
    if (resultado) resultado.textContent = pluralizar(visiveis.length, 'simulado');
    if (!todos.length) {
        list.innerHTML = '<div class="workspace-empty"><b aria-hidden="true">◎</b><strong>Registre seu primeiro simulado</strong><p>Informe acertos, erros e tempo para descobrir sua tendência e o próximo foco.</p><button type="button" class="cycle-btn primary" onclick="abrirModalSimulado()">Registrar simulado</button></div>';
        return;
    }
    if (!visiveis.length) {
        list.innerHTML = '<div class="workspace-empty"><b aria-hidden="true">⌕</b><strong>Nenhum simulado nesta área</strong><p>Escolha outra área para consultar os resultados.</p><button type="button" class="cycle-btn" onclick="filtrarSimulados(\'todas\')">Ver todos</button></div>';
        return;
    }
    list.innerHTML = visiveis.map(sim => {
        const acertos = Number(sim.acertos) || 0;
        const erros = Number(sim.erros) || 0;
        const brancos = Number(sim.brancos) || 0;
        const total = Number(sim.total) || acertos + erros || 1;
        const percentual = Math.round(acertos / total * 100);
        const cor = percentual >= 70 ? '#34c759' : (percentual >= 50 ? '#ff9500' : '#ff3b30');
        const segundosQuestao = Math.floor((Number(sim.tempoMin) || 0) * 60 / total);
        const titulo = escaparRevisaoHtml(sim.title || 'Simulado');
        const area = escaparRevisaoHtml(sim.area || 'Geral');
        const data = dataISOParaLocal(sim.date);
        const anexo = anexoSeguro(sim.attachment);
        const formato = { area: 'Uma área', dia1: '1º dia', dia2: '2º dia', completo: 'ENEM completo', personalizado: 'Personalizado', sessao: 'Sessão de estudo' }[sim.format] || 'Simulado';
        const causas = { conteudo: 'Lacuna de conteúdo', interpretacao: 'Interpretação', calculo: 'Cálculo ou execução', atencao: 'Atenção', tempo: 'Tempo e estratégia' };
        const materiasRelacionadas = (sim.subjectIds || []).map(id => appData.cycleItems.find(item => String(item.id) === String(id))?.subject).filter(Boolean);
        const diagnostico = [materiasRelacionadas.length ? `Matérias: ${materiasRelacionadas.join(' · ')}` : '', sim.mainError ? causas[sim.mainError] || sim.mainError : '', sim.nextStep ? `Próximo: ${sim.nextStep}` : ''].filter(Boolean);
        return `<article class="agenda-card result-card" style="--urgency-color:${cor};"><div class="result-card-header"><div class="result-card-title"><span class="result-format-chip">${escaparRevisaoHtml(formato)}</span><h3>${titulo}</h3><p>${area} • ${data ? data.toLocaleDateString('pt-BR') : 'Sem data'} • ${formatShortTime((Number(sim.tempoMin) || 0) * 60)}</p></div><div class="result-score">${percentual}%</div></div><div class="result-card-metrics ${brancos ? 'five' : ''}"><div><small>Questões</small><strong>${total}</strong></div><div><small>Acertos</small><strong style="color:#34c759">${acertos}</strong></div><div><small>Erros</small><strong style="color:#ff3b30">${erros}</strong></div>${brancos ? `<div><small>Em branco</small><strong>${brancos}</strong></div>` : ''}<div><small>Por questão</small><strong>${Math.floor(segundosQuestao / 60)}m${String(segundosQuestao % 60).padStart(2,'0')}s</strong></div></div>${diagnostico.length ? `<div class="result-action-note"><span>↗</span><p>${diagnostico.map(texto => escaparRevisaoHtml(texto)).join(' · ')}</p></div>` : ''}<div class="result-card-actions">${anexo ? `<a class="attachment-link" href="${anexo}" download="${titulo}_anexo">↗ Ver anexo</a>` : '<span></span>'}<div><button type="button" class="workspace-icon-button" onclick="editarSimulado(${sim.id})" aria-label="Editar ${titulo}" title="Editar">✎</button><button type="button" class="workspace-icon-button danger" onclick="abrirModalDeletar('simulado', ${sim.id}, 'Apagar simulado?', 'O desempenho será eliminado.')" aria-label="Apagar ${titulo}" title="Apagar">×</button></div></div></article>`;
    }).join('');
    visiveis.filter(sim => sim.generatedExamId).forEach(sim => {
        const botao = list.querySelector(`button[onclick="editarSimulado(${Number(sim.id)})"]`);
        if (botao) { botao.setAttribute('aria-label', `Abrir correção de ${sim.title || 'simulado'}`); botao.title = 'Abrir correção'; botao.textContent = '☷'; }
    });
}

function prepararNotasRedacao() {
    const opcoes = [0, 40, 80, 120, 160, 200].map(valor => `<option value="${valor}">${valor} pontos</option>`).join('');
    document.querySelectorAll('.red-score-input').forEach(select => {
        if (!select.options.length) select.innerHTML = opcoes;
    });
}

function atualizarTotalRedacao() {
    const total = [...document.querySelectorAll('.red-score-input')].reduce((soma, select) => soma + (Number(select.value) || 0), 0);
    const visor = document.getElementById('redLiveTotal');
    if (visor) visor.textContent = String(total);
}

function atualizarEstadoRedacao() {
    const status = document.querySelector('input[name="redStatus"]:checked')?.value || 'awaiting';
    document.getElementById('redScoresSection').hidden = status !== 'corrected';
    document.getElementById('redReflectionStep').textContent = status === 'corrected' ? '03' : '02';
    atualizarTotalRedacao();
}

function abrirModalRedacao() {
    document.getElementById('formAddRedacao').reset();
    prepararNotasRedacao();
    document.getElementById('redEditId').value = '';
    document.querySelector('input[name="redStatus"][value="awaiting"]').checked = true;
    document.getElementById('redFileName').textContent = 'Anexar redação ou folha de correção';
    document.getElementById('redAttachmentData').value = '';
    document.getElementById('redacaoModalTitle').textContent = 'Registrar redação';
    document.getElementById('redDate').value = dataLocalISO(new Date());
    atualizarEstadoRedacao();
    document.getElementById('redacaoModal').classList.add('active');
}

function editarRedacao(id) {
    const item = appData.redacaoItems.find(i => i.id === id);
    if (!item) return;
    document.getElementById('formAddRedacao').reset();
    prepararNotasRedacao();
    const status = item.status || (item.aguardandoCorrecao ? 'awaiting' : 'corrected');
    document.getElementById('redEditId').value = item.id;
    document.getElementById('redTheme').value = item.theme || '';
    document.getElementById('redDate').value = item.date || dataLocalISO(new Date());
    document.getElementById('redTempo').value = item.tempoMin || '';
    document.querySelector(`input[name="redStatus"][value="${status}"]`).checked = true;
    ['c1', 'c2', 'c3', 'c4', 'c5'].forEach(chave => document.getElementById(`red${chave.toUpperCase()}`).value = String(Number(item[chave]) || 0));
    document.getElementById('redEvaluator').value = item.evaluator || '';
    document.getElementById('redStrengths').value = item.strengths || '';
    document.getElementById('redNextFocus').value = item.nextFocus || '';
    document.getElementById('redAttachmentData').value = item.attachment || '';
    document.getElementById('redFileName').textContent = item.attachment ? 'Arquivo anexado — clique para trocar' : 'Anexar redação ou folha de correção';
    document.getElementById('redacaoModalTitle').textContent = 'Editar redação';
    atualizarEstadoRedacao();
    document.getElementById('redacaoModal').classList.add('active');
}

function salvarRedacao(e) {
    e.preventDefault();
    const idEdit = document.getElementById('redEditId').value;
    const status = document.querySelector('input[name="redStatus"]:checked')?.value || 'awaiting';
    const notas = status === 'corrected'
        ? ['redC1', 'redC2', 'redC3', 'redC4', 'redC5'].map(id => Math.max(0, Math.min(200, Number(document.getElementById(id).value) || 0)))
        : [0, 0, 0, 0, 0];
    const registro = {
        theme: document.getElementById('redTheme').value.trim(), date: document.getElementById('redDate').value,
        tempoMin: Math.max(0, Number(document.getElementById('redTempo').value) || 0), status,
        c1: notas[0], c2: notas[1], c3: notas[2], c4: notas[3], c5: notas[4],
        evaluator: document.getElementById('redEvaluator').value.trim(), strengths: document.getElementById('redStrengths').value.trim(),
        nextFocus: document.getElementById('redNextFocus').value.trim(), attachment: document.getElementById('redAttachmentData').value,
        aguardandoCorrecao: status !== 'corrected'
    };
    if (idEdit) {
        const index = appData.redacaoItems.findIndex(item => item.id == idEdit);
        if (index > -1) appData.redacaoItems[index] = { ...appData.redacaoItems[index], ...registro };
    } else appData.redacaoItems.push({ id: Date.now(), ...registro });
    saveAppData();
    renderizarRedacoes();
    fecharModal('redacaoModal');
    showToast(status === 'corrected' ? '✍️ Redação e devolutiva salvas.' : '✍️ Redação guardada para continuar depois.');
}

function renderizarRedacoes() {
    const list = document.getElementById('listaRedacoes');
    if (!list) return;

    const itens = [...(Array.isArray(appData.redacaoItems) ? appData.redacaoItems : [])].sort((a, b) => new Date(b.date) - new Date(a.date));
    const competencias = [
        { chave: 'c1', sigla: 'C1', nome: 'Escrita' },
        { chave: 'c2', sigla: 'C2', nome: 'Tema' },
        { chave: 'c3', sigla: 'C3', nome: 'Ideias' },
        { chave: 'c4', sigla: 'C4', nome: 'Coesão' },
        { chave: 'c5', sigla: 'C5', nome: 'Intervenção' }
    ];
    const totalDaRedacao = redacao => competencias.reduce((soma, competencia) => soma + (Number(redacao[competencia.chave]) || 0), 0);
    const statusDaRedacao = item => item.status || (item.aguardandoCorrecao ? 'awaiting' : 'corrected');
    const corrigidas = itens.filter(item => statusDaRedacao(item) === 'corrected');
    const medias = competencias.map(competencia => ({ ...competencia, media: corrigidas.length ? Math.round(corrigidas.reduce((soma, item) => soma + (Number(item[competencia.chave]) || 0), 0) / corrigidas.length) : 0 }));
    const mediaGlobal = corrigidas.length ? Math.round(corrigidas.reduce((soma, item) => soma + totalDaRedacao(item), 0) / corrigidas.length) : 0;
    const ordenadas = [...medias].sort((a, b) => b.media - a.media);
    document.getElementById('red-media').textContent = mediaGlobal;
    document.getElementById('red-forte').textContent = corrigidas.length ? ordenadas[0].sigla : '-';
    document.getElementById('red-gargalo').textContent = corrigidas.length ? ordenadas.at(-1).sigla : '-';
    const resultado = document.getElementById('redacoesResultado');
    if (resultado) resultado.textContent = pluralizar(itens.length, 'redação', 'redações');

    const graficoCompetencias = document.getElementById('redCompetencyChart');
    if (graficoCompetencias) {
        graficoCompetencias.innerHTML = corrigidas.length ? medias.map(competencia => {
            const percentual = Math.round(competencia.media / 200 * 100);
            const cor = percentual >= 75 ? '#34c759' : (percentual >= 55 ? 'var(--accent-color)' : '#ff9500');
            return `<div class="competency-row" title="${competencia.sigla} — ${competencia.nome}: ${competencia.media} de 200"><b>${competencia.sigla}</b><div class="competency-track"><i style="width:${percentual}%;--competency-color:${cor}"></i></div><span>${competencia.media}/200</span></div>`;
        }).join('') : '<div class="workspace-empty"><strong>As competências aparecem aqui</strong><p>Cadastre uma redação corrigida com as notas C1 a C5.</p></div>';
    }

    const recentes = [...corrigidas].reverse().slice(-6);
    const tendencia = document.getElementById('redacoesTrend');
    if (tendencia) {
        tendencia.innerHTML = recentes.length ? recentes.map(redacao => {
            const total = totalDaRedacao(redacao);
            const data = dataISOParaLocal(redacao.date);
            return `<div class="trend-column" title="${escaparRevisaoHtml(redacao.theme || 'Redação')}: ${total} pontos"><strong>${total}</strong><i style="height:${Math.max(4, Math.round(total / 10))}%"></i><small>${data ? data.toLocaleDateString('pt-BR', { day:'2-digit', month:'short' }).replace('.','') : '—'}</small></div>`;
        }).join('') : '<div class="workspace-empty"><strong>O gráfico aparece após a primeira correção</strong><p>Cada nova redação ajuda a revelar sua tendência.</p></div>';
    }
    const legenda = document.getElementById('redTrendCaption');
    if (legenda) {
        if (recentes.length < 2) legenda.textContent = recentes.length ? 'Primeiro texto' : 'Sem dados';
        else {
            const diferenca = totalDaRedacao(recentes.at(-1)) - totalDaRedacao(recentes.at(-2));
            legenda.textContent = diferenca === 0 ? 'Estável' : `${diferenca > 0 ? '+' : ''}${diferenca} pontos`;
        }
    }

    if (!itens.length) {
        list.innerHTML = '<div class="workspace-empty"><b aria-hidden="true">✎</b><strong>Registre sua primeira redação</strong><p>Você pode guardar um rascunho, aguardar a correção ou analisar as cinco competências.</p><button type="button" class="cycle-btn primary" onclick="abrirModalRedacao()">Registrar redação</button></div>';
        return;
    }

    list.innerHTML = itens.map(redacao => {
        const total = totalDaRedacao(redacao);
        const status = statusDaRedacao(redacao);
        const pendente = status !== 'corrected';
        const rotuloStatus = status === 'draft' ? 'Em produção' : 'Aguardando correção';
        const cor = total >= 900 ? '#34c759' : (total >= 700 ? '#ff9500' : '#ff3b30');
        const tema = escaparRevisaoHtml(redacao.theme || 'Redação sem tema');
        const data = dataISOParaLocal(redacao.date);
        const anexo = anexoSeguro(redacao.attachment);
        const contexto = [redacao.tempoMin ? `${redacao.tempoMin} min` : '', redacao.evaluator ? `Correção: ${redacao.evaluator}` : ''].filter(Boolean).join(' • ');
        const devolutiva = [redacao.strengths ? `Manter: ${redacao.strengths}` : '', redacao.nextFocus ? `Próximo foco: ${redacao.nextFocus}` : ''].filter(Boolean);
        return `<article class="agenda-card result-card" style="--urgency-color:${pendente ? 'var(--accent-color)' : cor};"><div class="result-card-header"><div class="result-card-title"><span class="result-format-chip">${status === 'draft' ? 'Rascunho' : status === 'awaiting' ? 'Na fila de correção' : 'Corrigida'}</span><h3>${tema}</h3><p>${data ? data.toLocaleDateString('pt-BR') : 'Sem data'}${contexto ? ` • ${escaparRevisaoHtml(contexto)}` : ''}</p></div><div class="result-score${pendente ? ' pending' : ''}">${pendente ? rotuloStatus : total}</div></div>${pendente ? `<p class="result-pending-note">${status === 'draft' ? 'Continue a produção quando quiser; o registro já está salvo.' : 'Quando receber as notas, edite para preencher C1 a C5 e a devolutiva.'}</p>` : `<div class="result-card-metrics five">${competencias.map(competencia => `<div><small>${competencia.sigla}</small><strong>${Number(redacao[competencia.chave]) || 0}</strong></div>`).join('')}</div>`}${devolutiva.length ? `<div class="result-action-note"><span>✦</span><p>${devolutiva.map(texto => escaparRevisaoHtml(texto)).join(' · ')}</p></div>` : ''}<div class="result-card-actions">${anexo ? `<a class="attachment-link" href="${anexo}" download="${tema}_redacao">↗ Ver arquivo</a>` : '<span></span>'}<div><button type="button" class="workspace-icon-button" onclick="editarRedacao(${redacao.id})" aria-label="Editar ${tema}" title="Editar">✎</button><button type="button" class="workspace-icon-button danger" onclick="abrirModalDeletar('redacao', ${redacao.id}, 'Apagar redação?', 'O registro será eliminado.')" aria-label="Apagar ${tema}" title="Apagar">×</button></div></div></article>`;
    }).join('');
}

// ==========================================
// SISTEMA DE UPLOAD DE ARQUIVOS (BASE64)
// ==========================================
async function tipoRealAnexo(file) {
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const prefixo = String.fromCharCode(...bytes);
    if (prefixo.startsWith('%PDF-')) return 'application/pdf';
    if (bytes[0] === 0x89 && prefixo.slice(1, 4) === 'PNG' && bytes[4] === 13 && bytes[5] === 10) return 'image/png';
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (prefixo.startsWith('RIFF') && prefixo.slice(8, 12) === 'WEBP') return 'image/webp';
    return '';
}

async function handleFileSelect(e, labelId, hiddenDataId) {
    const file = e.target.files[0];
    if(!file) return;
    const label = document.getElementById(labelId);
    const hidden = document.getElementById(hiddenDataId);
    if (!label || !hidden) return;
    hidden.value = '';
    if(file.size > 2 * 1024 * 1024 || file.size === 0) {
        showToast('O anexo precisa ter entre 1 byte e 2 MB.', true);
        e.target.value = '';
        return;
    }
    const tipos = { 'application/pdf': /\.pdf$/i, 'image/png': /\.png$/i, 'image/jpeg': /\.(jpg|jpeg)$/i, 'image/webp': /\.webp$/i };
    let tipoReal = '';
    try { tipoReal = await tipoRealAnexo(file); }
    catch { showToast('Não foi possível verificar o anexo.', true); }
    if (!tipoReal || file.type !== tipoReal || !tipos[tipoReal].test(file.name)) {
        showToast('Use um PDF, PNG, JPG ou WebP válido. O formato do arquivo não corresponde ao nome ou conteúdo.', true);
        e.target.value = '';
        return;
    }
    label.textContent = 'Lendo anexo…';
    const reader = new FileReader();
    reader.onload = function(event) {
        if (!e.target.files?.[0] || e.target.files[0] !== file) return;
        const data = String(event.target?.result || '');
        if (!data.startsWith(`data:${tipoReal};base64,`)) {
            label.textContent = 'Anexar arquivo';
            showToast('Não foi possível preparar o anexo.', true);
            return;
        }
        hidden.value = data;
        label.textContent = file.name.slice(0, 100);
    };
    reader.onerror = () => { label.textContent = 'Anexar arquivo'; e.target.value = ''; showToast('Não foi possível ler o anexo.', true); };
    reader.readAsDataURL(file);
}

document.querySelectorAll('.modal-overlay').forEach(overlay => overlay.addEventListener('mousedown', event => {
    if (event.target === overlay && overlay.dataset.keepOpen !== 'true') {
        overlay.classList.remove('active');
    }
}));

// INICIALIZAÇÃO DO APP
fecharModalDeletar(); 
syncSettingsUI();
registrarBonusLoginDiario();
updateDashboardStats(); 
renderizarCiclo();
restoreTimerSession();
(window.requestIdleCallback || (fn => setTimeout(fn, 200)))(() => {
    renderizarAgendamento();
    renderizarRevisoes();
    renderizarCadernoErros();
    renderizarSimulados();
    renderizarRedacoes();
}, { timeout: 1500 });
atualizarIndicadoresNavegacao();
const secaoInicial = sessionStorage.getItem('kingMasterActiveSection');
showSection(document.getElementById(secaoInicial)?.classList.contains('content-section') ? secaoInicial : 'dashboard');
