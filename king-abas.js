/* Carrega as outras abas depois que a tela inicial apareceu, ou na hora em que uma delas é aberta.
   A lista fica no index.html: <script type="king-depois"> e <link media="print" data-depois>. */
(() => {
    let andamento = null, terminar;
    const K = window.KingAbas = { prontas: false, carregadas: new Promise(resolve => { terminar = resolve; }), carregar, abrir };

    const estilo = link => new Promise(resolve => {
        const usar = () => { link.media = 'all'; resolve(); };
        if (link.sheet) return usar();
        link.addEventListener('load', usar, { once: true });
        link.addEventListener('error', usar, { once: true });
    });
    const script = origem => new Promise((resolve, reject) => {
        const novo = document.createElement('script');
        novo.src = origem.getAttribute('src');
        if (origem.hasAttribute('data-modulo')) novo.type = 'module';
        novo.async = false; // baixam juntos, mas rodam na ordem da lista
        novo.onload = () => { origem.remove(); resolve(); };
        // Os módulos (ranking, leitor de edital, acesso do dono) dependem da internet e são opcionais.
        novo.onerror = () => { novo.remove(); if (novo.type === 'module') return resolve(); reject(new Error(`Não carregou: ${novo.src}`)); };
        document.body.append(novo);
    });
    function carregar() {
        if (K.prontas) return Promise.resolve(true);
        return andamento ||= Promise.allSettled([
            ...[...document.querySelectorAll('link[data-depois]')].map(estilo),
            ...[...document.querySelectorAll('script[type="king-depois"]')].map(script)
        ]).then(partes => {
            andamento = null;
            const falhas = partes.filter(parte => parte.status === 'rejected');
            if (falhas.length) { console.warn('Parte das abas não carregou.', falhas[0].reason?.message); return false; }
            K.prontas = true;
            document.documentElement.classList.remove('aba-carregando');
            window.atualizarIndicadoresNavegacao?.();
            window.KingHoje?.render?.();
            terminar(true);
            return true;
        });
    }

    // Aba aberta antes da hora: mostra "Carregando…" e desenha assim que os arquivos chegam.
    function abrir(id) {
        document.documentElement.classList.add('aba-carregando');
        carregar().then(ok => {
            document.documentElement.classList.remove('aba-carregando');
            if (!ok) return window.showToast?.('Esta aba não carregou. Confira a internet e recarregue a página.', true);
            if (document.getElementById(id)?.classList.contains('active')) window.showSection(id);
        });
    }

    // Atalhos que existem só nas abas: até elas chegarem, o toque espera em vez de se perder.
    window.toggleIaQg = (...valores) => carregar().then(ok => { if (ok) window.toggleIaQg(...valores); });
    const imediatos = '.auth-gate, nav, .hj-timer, .qg-timer, .skip-link, [data-hj="start"], [onclick*="showSection"], [onclick*="toggleIaQg"], [onclick*="toggleSettings"]';
    document.addEventListener('click', event => {
        if (K.prontas || !event.isTrusted) return;
        const botao = event.target.closest?.('button, a[href^="#"], [role="button"], [data-hj]');
        if (!botao || botao.closest(imediatos)) return;
        event.preventDefault(); event.stopImmediatePropagation();
        carregar().then(() => { if (botao.isConnected) botao.click(); });
    }, true);

    const depois = () => requestAnimationFrame(() => requestAnimationFrame(() => (window.requestIdleCallback || (acao => setTimeout(acao, 200)))(() => carregar(), { timeout: 1200 })));
    window.addEventListener('king-master-aberto', depois, { once: true });
})();
