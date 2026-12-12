import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const ler = nome => fs.readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8');
const html = ler('index.html'), sync = ler('cloud-sync.js'), estado = ler('cloud-state.js'), abertura = ler('abertura.js'), sw = ler('sw.js');
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));
const UID = 'aluno';

/* Um aparelho de mentira: dados locais, nuvem e respostas do Firebase controladas pelo teste. */
async function aparelho({ local, nuvem, identidade = { uid: UID, cloudRevision: 1, lastLocalRevision: 100 }, base, contaSalva = false, semSdk = false, cronometro = false }) {
    const r = { eventos: [], importados: [], envios: [], salvos: 0, local: structuredClone(local), nuvem };
    const auth = { currentUser: null }, valores = new Map([['kingMasterCloudIdentityV2', JSON.stringify(identidade)]]);
    let soltarLeitura; const leitura = new Promise(resolve => { soltarLeitura = resolve; });
    const foto = () => ({ exists: () => Boolean(r.nuvem), data: () => structuredClone(r.nuvem) });
    const sdk = {
        'firebase-app': { initializeApp: () => ({}) },
        'firebase-auth': { getAuth: () => auth, GoogleAuthProvider: class { setCustomParameters() {} }, getRedirectResult: async () => {}, onAuthStateChanged: (_a, ouvir) => { r.ouvir = ouvir; } },
        'firebase-firestore': {
            getFirestore: () => ({}), setLogLevel() {}, doc: (_db, ...partes) => partes.join('/'),
            getDoc: async () => { await leitura; if (r.semNuvem) throw new Error('offline'); return foto(); },
            runTransaction: async (_db, acao) => acao({ get: async () => foto(), set: (_ref, doc) => { r.envios.push(structuredClone(doc)); r.nuvem = structuredClone(doc); } }),
            onSnapshot: () => () => {}, serverTimestamp: () => 0
        },
        'firebase-app-check': { initializeAppCheck: () => ({}), ReCaptchaEnterpriseProvider: class {}, getToken: async () => ({ token: 'ok' }) }
    };
    const storage = { getItem: k => valores.get(k) ?? null, setItem: (k, v) => valores.set(k, v), removeItem: k => valores.delete(k) };
    // Banco "king-master-sync" mínimo, com um gancho para simular edição durante a gravação.
    const bancoBase = new Map(base ? [[UID, { revision: 1, data: base }]] : []);
    const pedido = valor => { const p = { result: valor }; return p; };
    const indexedDB = { open: () => { const p = {}; setTimeout(() => { p.result = { createObjectStore() {}, transaction: () => {
        const t = { objectStore: () => ({ get: k => pedido(structuredClone(bancoBase.get(k))), put: (v, k) => { r.aoGravarBase?.(); bancoBase.set(k, structuredClone(v)); return pedido(); } }) };
        setTimeout(() => t.oncomplete?.(), 0); return t; } }; p.onsuccess?.(); }, 0); return p; } };
    const window = {
        KING_MASTER_FIREBASE_CONFIG: { apiKey: 'x', authDomain: 'x', projectId: 'x', appId: 'x' }, location: { hostname: 'example.com', search: '', reload() {} },
        KingAbertura: contaSalva ? { uid: UID, base: null, contaSalva: Promise.resolve(true), aguardandoNuvem: false } : undefined,
        saveAppData: () => { r.salvos++; r.local.lastModifiedAt = 900; },
        kingMasterCloudBridge: { exportData: () => structuredClone(r.local), timerRunning: () => cronometro, importData: dados => { r.importados.push(structuredClone(dados)); }, resetForAccount: () => r.eventos.push('reset') },
        addEventListener() {}, dispatchEvent: e => r.eventos.push(e.type), showToast() {}
    };
    r.window = window; r.aberto = false;
    const classes = { add() { r.aberto = false; }, remove() { r.aberto = true; }, contains: () => !r.aberto };
    const tela = { dataset: {}, setAttribute() {}, addEventListener() {} };
    r.tela = tela;
    const document = { getElementById: id => id === 'authGate' ? tela : null, querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: classes } };
    const context = vm.createContext({ window, self: window, document, localStorage: storage, sessionStorage: storage, indexedDB, console: { warn() {}, error() {}, log() {} }, crypto: { randomUUID: () => 'c' },
        URLSearchParams, CustomEvent: class { constructor(type) { this.type = type; } }, setTimeout, clearTimeout, Date, Promise, AbortController, structuredClone, __sdk: sdk, nunca: new Promise(() => {}) });
    vm.runInContext(estado, context);
    const codigo = sync.replace(/import\('https:[^']+firebase-ai\.js'\)/g, 'nunca').replace(/import\('https:[^']+\/(firebase-[\w-]+)\.js'\)/g, semSdk ? 'Promise.reject(new Error("sem internet"))' : 'Promise.resolve(__sdk["$1"])');
    const pronto = vm.runInContext(`(async () => { ${codigo}\n})()`, context);
    await Promise.race([pronto, esperar(50)]);
    r.identidade = () => JSON.parse(valores.get('kingMasterCloudIdentityV2'));
    r.responder = () => { soltarLeitura(); return esperar(400); };
    r.entrar = async (uid = UID) => { auth.currentUser = uid ? { uid, email: 'a@example.com', displayName: 'A' } : null; void r.ouvir(auth.currentUser); await esperar(5); };
    return r;
}
const dados = (ids, lastModifiedAt, extra = {}) => ({ accountUid: UID, lastModifiedAt, historyItems: ids.map(id => ({ id })), ...extra });
const remoto = (data, cloudRevision) => ({ ownerUid: UID, cloudRevision, sourceClientId: 'outro', data });
const ids = d => Array.from(d.historyItems, item => item.id).sort();

test('abre antes da nuvem, mas as rotinas automáticas esperam a conferência', async () => {
    const r = await aparelho({ local: dados([1], 100), nuvem: remoto(dados([1], 100), 1) });
    await r.entrar();
    assert.equal(r.aberto, true);
    assert.ok(r.eventos.includes('king-master-aberto'));
    assert.ok(!r.eventos.includes('king-master-auth-ready'));
    await r.responder();
    assert.equal(r.eventos.filter(e => e === 'king-master-auth-ready').length, 1);
    assert.equal(r.importados.length + r.envios.length, 0);
});
test('um reset feito em outro aparelho chega aqui e recarrega a tela', async () => {
    const r = await aparelho({ local: dados([1, 2], 100), base: dados([1, 2], 100), nuvem: remoto(dados([], 200), 2) });
    await r.entrar(); await r.responder();
    assert.equal(r.importados.length, 1);
    assert.deepEqual(ids(r.importados[0]), []);
    assert.equal(r.envios.length, 0);
    assert.equal(r.aberto, false, 'trava até recarregar');
    assert.equal(r.tela.dataset.estado, 'espera');
});
test('o que foi registrado enquanto a nuvem respondia não se perde', async () => {
    const r = await aparelho({ local: dados([1], 100), base: dados([1], 100), nuvem: remoto(dados([1, 3], 200), 2) });
    await r.entrar();
    r.local = dados([1, 2], 300);
    await r.responder();
    assert.deepEqual(ids(r.nuvem.data), [1, 2, 3]);
    assert.deepEqual(ids(r.importados.at(-1)), [1, 2, 3]);
});
test('uma edição no instante do download também entra na junção', async () => {
    const r = await aparelho({ local: dados([1], 100), base: dados([1], 100), nuvem: remoto(dados([1, 3], 200), 2) });
    await r.entrar();
    r.aoGravarBase = () => { r.aoGravarBase = null; r.local = dados([1, 2], 300); };
    await r.responder();
    assert.deepEqual(ids(r.nuvem.data), [1, 2, 3]);
    assert.equal(r.importados.length, 1);
    assert.deepEqual(ids(r.importados[0]), [1, 2, 3]);
});
test('com o cronômetro rodando, o tempo atual é salvo antes de juntar', async () => {
    const r = await aparelho({ local: dados([1], 100), base: dados([1], 100), nuvem: remoto(dados([1, 3], 200), 2), cronometro: true });
    await r.entrar(); await r.responder();
    assert.equal(r.salvos, 1);
    assert.deepEqual(ids(r.importados[0]), [1, 3]);
});
test('sem internet, a conta salva continua aberta e sem tela de login', async () => {
    const r = await aparelho({ local: dados([1], 100), nuvem: null, contaSalva: true, semSdk: true });
    await esperar(30);
    assert.equal(r.aberto, true);
    assert.notEqual(r.tela.dataset.estado, 'login');
});
test('sem conta salva e sem internet, aparece a tela de entrada', async () => {
    const r = await aparelho({ local: dados([], 0), nuvem: null, semSdk: true });
    assert.equal(r.aberto, false);
    assert.equal(r.tela.dataset.estado, 'login');
});
test('se o Firebase disser que não há conta, o login volta mesmo depois da abertura rápida', async () => {
    const r = await aparelho({ local: dados([1], 100), nuvem: null, contaSalva: true });
    await esperar(5);
    assert.equal(r.aberto, true);
    await r.entrar(null);
    assert.equal(r.aberto, false);
    assert.equal(r.tela.dataset.estado, 'login');
});
test('outra conta nunca vê os dados deste aparelho', async () => {
    const r = await aparelho({ local: dados([1], 100), nuvem: null, contaSalva: true });
    await esperar(5);
    await r.entrar('outra-pessoa');
    assert.equal(r.aberto, false);
    assert.equal(r.tela.dataset.estado, 'espera');
});

function preparar({ identidade, guardado, firebase }) {
    const valores = { kingMasterCloudIdentityV2: identidade && JSON.stringify(identidade), qg_pedro_data: guardado && JSON.stringify(guardado), 'firebase:authUser:chave:[DEFAULT]': firebase && JSON.stringify(firebase) };
    const window = { KING_MASTER_FIREBASE_CONFIG: { apiKey: 'chave' }, addEventListener() {} };
    vm.runInNewContext(abertura, { window, localStorage: { getItem: k => valores[k] ?? null }, document: { addEventListener() {} }, setTimeout: () => 0, indexedDB: { open: () => { throw new Error('sem banco'); } }, Promise });
    return window.KingAbertura;
}
test('a abertura rápida exige identidade, dados e conta do mesmo dono', async () => {
    const identidade = { uid: UID, cloudRevision: 4, lastLocalRevision: 100 }, guardado = dados([1], 100);
    const certo = preparar({ identidade, guardado, firebase: { uid: UID } });
    assert.equal(await certo.contaSalva, true);
    assert.equal(certo.base.revision, 4);
    assert.equal(await preparar({ identidade, guardado, firebase: { uid: 'outra' } }).contaSalva, false);
    assert.equal(await preparar({ identidade, guardado }).contaSalva, false);
    assert.equal(await preparar({ identidade, guardado: dados([1], 100, { accountUid: 'outra' }), firebase: { uid: UID } }).contaSalva, false);
    assert.equal(preparar({ identidade, guardado: dados([1], 101), firebase: { uid: UID } }).base, null, 'mudança não enviada não serve de ponto em comum');
});
test('a tela de espera vem antes do login e nada encurta a sessão salva', () => {
    assert.match(html, /id="authLoading"[\s\S]{0,300}Carregando…/);
    assert.match(ler('entrada.css'), /\.auth-gate:not\(\[data-estado="login"\]\) \.auth-shell \{ display: none; \}/);
    for (const arquivo of ['cloud-sync.js', 'auth-warmup.js', 'abertura.js', 'public-ranking.js', 'master-access.js']) assert.doesNotMatch(ler(arquivo), /browserSessionPersistence|inMemoryPersistence/);
});
test('a tela inicial carrega só o necessário; o resto vem depois, na ordem certa', () => {
    const logo = [...html.matchAll(/<script(?: type="module")? src="([\w-]+)\.js/g)].map(m => m[1]), depois = [...html.matchAll(/<script type="king-depois"(?: data-modulo)? src="([\w-]+)\.js/g)].map(m => m[1]);
    for (const nome of ['script', 'hoje', 'estudo', 'cronograma', 'revisoes', 'king-abas', 'cloud-sync', 'auto-backup']) assert.ok(logo.includes(nome), nome);
    for (const nome of ['cadernos', 'flashcards', 'mock-exams', 'questoes', 'desempenho', 'ai-assistant']) assert.ok(depois.includes(nome) && !logo.includes(nome), nome);
    for (const [antes, dep] of [['cadernos-core', 'cadernos'], ['questoes-core', 'questoes'], ['erros', 'questoes'], ['ai-assistant', 'ia'], ['desempenho-core', 'desempenho']]) assert.ok(depois.indexOf(antes) < depois.indexOf(dep), dep);
});
test('a versão do cache é a mesma de todos os arquivos da página', () => {
    const versao = sw.match(/CACHE_VERSION = 'king-master-([^']+)'/)[1];
    for (const [, arquivo, v] of html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))\?v=([^"]+)"/g)) assert.equal(v, versao, arquivo);
});
