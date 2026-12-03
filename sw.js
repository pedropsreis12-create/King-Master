const APP_URL = new URL('./', self.location).href;
const CACHE_VERSION = 'king-master-20261203-v2';
const APP_SHELL = [
    './',
    './index.html',
    './privacidade.html',
    './manifest.webmanifest',
    './style.css',
    './study-insights.css',
    './usability.css',
    './subject-lab.css',
    './schedule.css',
    './schedule-planner.css',
    './quick-improvements.css',
    './notes-workspace.css',
    './flashcards.css',
    './subject-picker.css',
    './mock-exams.css',
    './adaptive-design.css',
    './profile-overhaul.css',
    './agenda-workspace.css',
    './practice.css',
    './question-pace.css',
    './questoes-banco.css',
    './error-ai.css',
    './auth-refresh.css',
    './effects-performance.css',
    './enem-theme.css',
    './review-queue.css',
    './king-plan.css',
    './materias.css',
    './estudo.css',
    './king-base.css',
    './king-theme.js',
    './auth-warmup.js',
    './timer-recovery.js',
    './schedule-core.js',
    './schedule-planner.js',
    './flashcards-core.js',
    './mock-exam-core.js',
    './practice-core.js',
    './question-pace-core.js',
    './subject-picker.js',
    './habit-core.js',
    './rank-system-v2.js',
    './topic-core.js',
    './review-trail-core.js',
    './review-queue-core.js',
    './checklist-core.js',
    './checklist-data.js',
    './memoria-core.js',
    './trainer-core.js',
    './today-core.js',
    './progress-core.js',
    './error-quick-core.js',
    './study-totals-core.js',
    './study-evolution-core.js',
    './enem-areas.js',
    './subject-icons.js',
    './king-base.js',
    './king-ui.js',
    './account-reset.js',
    './script.js',
    './materias.js',
    './estudo.js',
    './timer-olho.js',
    './enem-tools.js',
    './metas.js',
    './profile-enem.js',
    './temas-redacao.js',
    './auto-backup.js',
    './study-evolution.js',
    './agenda-workspace.js',
    './schedule.js',
    './subject-lab.js',
    './syllabus-pdf.js',
    './study-insights.js',
    './academic-context.js',
    './ai-assistant.js',
    './flashcards.js',
    './mock-exams.js',
    './practice.js',
    './review-queue.js',
    './error-quick.js',
    './question-pace.js',
    './questoes-assuntos.js',
    './questoes-banco.js',
    './trainer.js',
    './exam-import.js',
    './today.js',
    './progress.js',
    './king-settings.js',
    './king-nav.js',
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

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_VERSION)
        .then(cache => cache.addAll(APP_SHELL))
        .catch(() => undefined)
        .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(Promise.all([
        caches.keys().then(keys => Promise.all(keys
            .filter(key => key.startsWith('king-master-') && key !== CACHE_VERSION)
            .map(key => caches.delete(key)))),
        self.clients.claim()
    ]));
});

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
        event.respondWith(fetch(request)
            .then(response => {
                if (response.ok) caches.open(CACHE_VERSION).then(cache => cache.put('./index.html', response.clone()));
                return response;
            })
            .catch(async () => (await caches.match(request)) || (await caches.match('./index.html'))));
        return;
    }

    if (!['script', 'style', 'image', 'font', 'manifest'].includes(request.destination)) return;
    const cacheKey = new Request(`${url.origin}${url.pathname}`);

    // Código e estilos precisam priorizar a versão publicada; o cache é apenas
    // uma saída offline. Isso evita que um arquivo antigo sobreviva a um deploy.
    if (request.destination === 'script' || request.destination === 'style') {
        event.respondWith(fetch(request).then(response => {
            if (response.ok) caches.open(CACHE_VERSION).then(cache => cache.put(cacheKey, response.clone()));
            return response;
        }).catch(() => caches.match(cacheKey)));
        return;
    }

    event.respondWith(caches.match(cacheKey).then(cached => {
        const refreshed = fetch(request).then(response => {
            if (response.ok) caches.open(CACHE_VERSION).then(cache => cache.put(cacheKey, response.clone()));
            return response;
        }).catch(() => cached);
        return cached || refreshed;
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
