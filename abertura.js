/* Abertura rápida: descobre, antes de qualquer pedido à internet, se este aparelho já tem uma conta salva.
   Só libera a abertura imediata quando três coisas combinam: a identidade da última sincronização,
   o dono dos dados guardados aqui e a conta que o Firebase mantém salva. Na dúvida, espera a verificação. */
(() => {
    const A = window.KingAbertura = {
        uid: '', base: null, contaSalva: Promise.resolve(false),
        aguardandoNuvem: false, pronta: false,
        // Executa quando a conta entrou e a nuvem já foi conferida (na hora, se isso já aconteceu).
        aoEntrar(acao) { if (A.pronta) acao(); else window.addEventListener('king-master-auth-ready', acao, { once: true }); }
    };
    // A fonte do texto vem de outro site: entra quando chegar, sem segurar a tela.
    for (const fonte of document.querySelectorAll?.('link[data-fonte]') || []) {
        if (fonte.sheet) fonte.media = 'all'; else fonte.addEventListener('load', () => { fonte.media = 'all'; }, { once: true });
    }
    window.addEventListener('king-master-auth-ready', () => { A.pronta = true; A.aguardandoNuvem = false; });
    if (window.KING_TESTE) return;

    const ler = chave => { try { return JSON.parse(localStorage.getItem(chave)); } catch { return null; } };
    // Lê a conta guardada pelo Firebase sem criar nem alterar o banco dele.
    const contaDoFirebase = chave => new Promise(resolve => {
        const local = ler(chave);
        if (local?.uid) return resolve(local.uid);
        setTimeout(() => resolve(''), 1500);
        try {
            const pedido = indexedDB.open('firebaseLocalStorageDb');
            pedido.onupgradeneeded = () => pedido.transaction.abort(); // ainda não existe: não cria
            pedido.onerror = event => { event.preventDefault?.(); resolve(''); };
            pedido.onsuccess = () => {
                const banco = pedido.result;
                try {
                    const busca = banco.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage').get(chave);
                    busca.onsuccess = () => { resolve(String(busca.result?.value?.uid || '')); banco.close(); };
                    busca.onerror = () => { resolve(''); banco.close(); };
                } catch { resolve(''); banco.close(); }
            };
        } catch { resolve(''); }
    });

    const identidade = ler('kingMasterCloudIdentityV2'), config = window.KING_MASTER_FIREBASE_CONFIG;
    if (identidade?.uid && config?.apiKey) {
        const dados = ler('qg_pedro_data');
        if (dados?.accountUid === identidade.uid) {
            A.uid = String(identidade.uid);
            // Nada mudou aqui desde a última sincronização: esta cópia é o ponto em comum com a nuvem.
            if (Number(dados.lastModifiedAt || 0) <= Number(identidade.lastLocalRevision || 0)) A.base = { data: dados, revision: Number(identidade.cloudRevision || 0) };
            A.contaSalva = contaDoFirebase(`firebase:authUser:${config.apiKey}:[DEFAULT]`).then(uid => uid === A.uid);
        }
    }

    // Internet muito lenta: explica a espera em vez de mostrar o login.
    setTimeout(() => {
        const tela = document.getElementById('authGate'), aviso = document.getElementById('authLoadingHint');
        if (aviso && document.documentElement.classList.contains('auth-pending') && tela?.dataset.estado !== 'login') aviso.hidden = false;
    }, 12000);
    document.addEventListener('click', event => { if (event.target.closest?.('#authLoadingRetry')) location.reload(); });
})();
