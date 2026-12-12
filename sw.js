const APP_URL = new URL('./', self.location).href;
const CACHE_VERSION = 'king-master-20261212-v59';
// A mesma versão do ?v= do index.html. Cada versão tem o próprio cache, então arquivo antigo nunca se mistura com novo.
const VERSAO = CACHE_VERSION.replace('king-master-', '');
const APP_SHELL = [
    './',
    './index.html',
    './privacidade.html',
    './manifest.webmanifest',
    './base.css',
    './cronograma.css',
    './materias.css',
    './revisoes.css',
    './cadernos.css',
    './flashcards.css',
    './questoes.css',
    './notas.css',
    './hoje.css',
    './desempenho.css',
    './perfil.css',
    './ia.css',
    './entrada.css',
    './modo-teste.js',
    './king-theme.js',
    './firebase-config.js',
    './abertura.js',
    './auth-warmup.js',
    './timer-recovery.js',
    './cronograma-core.js',
    './cronograma-flex-core.js',
    './cronograma-ia.js',
    './flashcards-core.js',
    './mock-exam-core.js',
    './practice-core.js',
    './subject-picker.js',
    './topic-core.js',
    './review-trail-core.js',
    './revisoes-core.js',
    './cadernos-core.js',
    './erros-core.js',
    './checklist-core.js',
    './materias-core.js',
    './checklist-data.js',
    './memoria-core.js',
    './trainer-core.js',
    './hoje-core.js',
    './progress-core.js',
    './study-totals-core.js',
    './study-evolution-core.js',
    './enem-areas.js',
    './subject-icons.js',
    './king-base.js',
    './king-dica.js',
    './king-ui.js',
    './king-abas.js',
    './account-reset.js',
    './script.js',
    './materias.js',
    './estudo.js',
    './timer-olho.js',
    './enem-tools.js',
    './temas-redacao.js',
    './auto-backup.js',
    './study-evolution.js',
    './agenda-workspace.js',
    './cronograma.js',
    './subject-lab.js',
    './syllabus-pdf.js',
    './academic-context.js',
    './limpeza-conteudos-core.js',
    './limpeza-conteudos.js',
    './ai-assistant.js',
    './flashcards.js',
    './mock-exams.js',
    './practice.js',
    './questoes-assuntos.js',
    './questoes-banco.js',
    './questoes-core.js',
    './erros.js',
    './questoes.js',
    './revisoes.js',
    './cadernos.js',
    './desempenho-core.js',
    './desempenho.js',
    './hoje.js',
    './exam-import.js',
    './perfil.js',
    './king-settings.js',
    './king-nav.js',
    './ia.js',
    './productivity.js',
    './accessibility-v2.js',
    './data-portability.js',
    './modal-accessibility.js',
    './cloud-state.js',
    './cloud-sync.js',
    './public-ranking.js',
    './master-access.js',
    './assets/app-icon-192.png',
    './assets/app-icon-512.png',
    './assets/favicon.svg',
    './assets/logo.svg'
];

const paginaAtual = texto => texto.includes(`?v=${VERSAO}"`);
const comVersao = caminho => /\.(js|css)$/.test(caminho) ? `${caminho}?v=${VERSAO}` : caminho;

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_VERSION);
        const pagina = await fetch('./index.html', { cache: 'no-store' });
        // A página precisa ser desta mesma versão; senão a publicação ainda está no meio e tenta de novo depois.
        if (!pagina.ok || !paginaAtual(await pagina.clone().text())) throw new Error('Publicação incompleta');
        await cache.put('./index.html', pagina);
        await Promise.all(APP_SHELL.filter(caminho => !['./', './index.html'].includes(caminho)).map(async caminho => {
            try {
                const endereco = comVersao(caminho), resposta = await fetch(endereco);
                if (resposta.ok) await cache.put(endereco, resposta);
            } catch { /* o que faltar vem da rede quando for usado */ }
        }));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil(Promise.all([
        caches.keys().then(keys => Promise.all(keys
            .filter(key => key.startsWith('king-master-') && key !== CACHE_VERSION)
            .map(key => caches.delete(key)))),
        self.clients.claim()
    ]));
});

// Abre na hora com a página guardada e confere a publicada por trás. Se houver versão nova, o navegador
// instala o service worker dela, que traz todos os arquivos juntos.
async function abrirSite(event, request) {
    const cache = await caches.open(CACHE_VERSION), guardada = await cache.match('./index.html');
    const rede = fetch(request, { cache: 'no-cache' }).then(async resposta => {
        if (!resposta.ok) return resposta;
        if (paginaAtual(await resposta.clone().text())) await cache.put('./index.html', resposta.clone());
        else self.registration.update().catch(() => {});
        return resposta;
    });
    if (!guardada) return rede;
    event.waitUntil(rede.catch(() => undefined));
    return guardada;
}

self.addEventListener('fetch', event => {
    const request = event.request;
    // Menu Compartilhar do tablet: guarda a imagem e abre o registro rápido do erro.
    if (request.method === 'POST' && new URL(request.url).searchParams.has('compartilhar-erro')) {
        event.respondWith((async () => {
            try {
                const file = (await request.formData()).get('imagem');
                if (file?.type?.startsWith('image/')) await (await caches.open('king-erros-imagens')).put('./__erro-compartilhado', new Response(file, { headers: { 'Content-Type': file.type } }));
            } catch { /* o app abre e oferece o envio manual */ }
            return Response.redirect(new URL('./?erro-compartilhado=1', APP_URL).href, 303);
        })());
        return;
    }
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate') {
        const inicio = new URL(APP_URL).pathname;
        if (url.pathname === inicio || url.pathname === `${inicio}index.html`) event.respondWith(abrirSite(event, request));
        // Outras páginas (privacidade, recuperar senha): sempre da rede, com a cópia guardada para quando faltar internet.
        else event.respondWith(fetch(request, { cache: 'no-cache' }).catch(async () => (await caches.match(request, { ignoreSearch: true })) || Response.error()));
        return;
    }

    const cacheKey = new Request(`${url.origin}${url.pathname}`);
    // Cadernos de revisão (cadernos/*.md e indice.json): sempre o arquivo novo da rede;
    // a cópia guardada só aparece quando não há internet.
    if (url.pathname.includes('/cadernos/')) {
        event.respondWith(fetch(request, { cache: 'no-store' }).then(response => {
            if (response.ok) { const copy = response.clone(); caches.open('king-cadernos').then(cache => cache.put(cacheKey, copy)); }
            return response;
        }).catch(async () => (await (await caches.open('king-cadernos')).match(cacheKey)) || Response.error()));
        return;
    }
    // Índice do banco de questões: rede primeiro, cópia guardada quando faltar internet.
    if (url.pathname.includes('/dados/')) {
        event.respondWith(fetch(request).then(response => {
            if (response.ok) { const copy = response.clone(); caches.open('king-dados').then(cache => cache.put(cacheKey, copy)); }
            return response;
        }).catch(async () => (await (await caches.open('king-dados')).match(cacheKey)) || Response.error()));
        return;
    }
    if (!['script', 'style', 'image', 'font', 'manifest'].includes(request.destination)) return;

    const guardar = (chave, resposta) => {
        if (!resposta.ok) return;
        const copia = resposta.clone();
        event.waitUntil(caches.open(CACHE_VERSION).then(cache => cache.put(chave, copia)).catch(() => undefined));
    };
    if (request.destination === 'script' || request.destination === 'style') {
        // Arquivo desta versão: o conteúdo nunca muda, então sai direto do aparelho.
        if (url.searchParams.get('v') === VERSAO) {
            event.respondWith(caches.open(CACHE_VERSION).then(cache => cache.match(request.url)).then(guardado => guardado
                || fetch(request).then(resposta => { guardar(request.url, resposta); return resposta; })));
            return;
        }
        // De outra versão (ou sem versão): rede primeiro, sem guardar com o nome errado.
        event.respondWith(fetch(request).then(resposta => { if (!url.searchParams.has('v')) guardar(cacheKey, resposta); return resposta; })
            .catch(async () => (await caches.match(cacheKey)) || Response.error()));
        return;
    }

    event.respondWith(caches.match(cacheKey).then(cached => {
        const refreshed = fetch(request).then(response => { guardar(cacheKey, response); return response; });
        if (!cached) return refreshed;
        event.waitUntil(refreshed.catch(() => undefined));
        return cached;
    }));
});
self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
        const existing = clients.find(client => client.url.startsWith(APP_URL));
        return existing ? existing.focus() : self.clients.openWindow(APP_URL);
    }));
});
self.addEventListener('periodicsync', event => {
    if (event.tag === 'king-master-daily-reminder') event.waitUntil(self.registration.showNotification('King Master', {
        body: 'Hora de avançar mais uma missão de estudos.', icon: './assets/app-icon-192.png', badge: './assets/app-icon-192.png', tag: 'king-master-daily'
    }));
});
