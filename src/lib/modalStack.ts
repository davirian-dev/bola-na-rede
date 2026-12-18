// ==============================================================================
// BOLA NA REDE: FILA/PILHA DE MODAIS (Escape + voltar do Android)
// Um único lugar decide quem fecha: sempre o modal do topo (último aberto).
// Escape e o botão voltar fecham só o topo; o próximo da fila continua aberto.
// O voltar é interceptado com uma entrada-guarda no histórico: abrir o
// primeiro modal empurra a guarda, voltar consome a guarda e fecha o topo,
// fechar pela tela remove a guarda sem sair da página.
// ==============================================================================

export interface ModalStackEntry {
  id: number;
  close: () => void;
}

export interface ModalStack {
  register: (close: () => void) => () => void;
  closeTop: () => boolean;
  size: () => number;
}

/** Pilha pura (testável sem DOM): registra, desregistra e fecha o topo. */
export function createModalStack(onChange?: (size: number) => void): ModalStack {
  const entries: ModalStackEntry[] = [];
  let nextId = 1;

  return {
    register(close) {
      const entry: ModalStackEntry = { id: nextId++, close };
      entries.push(entry);
      onChange?.(entries.length);
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        const idx = entries.findIndex((e) => e.id === entry.id);
        if (idx >= 0) entries.splice(idx, 1);
        onChange?.(entries.length);
      };
    },
    closeTop() {
      const top = entries[entries.length - 1];
      if (!top) return false;
      top.close();
      return true;
    },
    size() {
      return entries.length;
    },
  };
}

// ------------------------------------------------------------------------------
// Singleton do app + integração com teclado/histórico (só no navegador).
// ------------------------------------------------------------------------------

let guardActive = false;
let guardPath = '';
let suppressNextPop = false;
let pendingBackTimer: ReturnType<typeof setTimeout> | null = null;
let listenersInstalled = false;

function pushGuard() {
  if (typeof window === 'undefined' || guardActive) return;
  guardActive = true;
  guardPath = window.location.pathname;
  window.history.pushState({ bnrModalGuard: true }, '', window.location.href);
}

function releaseGuard() {
  // Fechou pela tela: remove a entrada-guarda sem navegar de verdade.
  // Adia um tick pra cancelar se outro modal abrir no mesmo instante
  // (ex.: fechar resultado e abrir a coletiva em seguida).
  if (typeof window === 'undefined' || !guardActive) return;
  if (window.location.pathname !== guardPath) {
    // Já navegou pra outra página: a guarda ficou pra trás, não volta.
    guardActive = false;
    return;
  }
  if (pendingBackTimer) clearTimeout(pendingBackTimer);
  pendingBackTimer = setTimeout(() => {
    pendingBackTimer = null;
    if (!guardActive || stack.size() > 0) return;
    guardActive = false;
    suppressNextPop = true;
    window.history.back();
  }, 0);
}

const stack = createModalStack((size) => {
  if (typeof window === 'undefined') return;
  if (size > 0) {
    if (pendingBackTimer) {
      clearTimeout(pendingBackTimer);
      pendingBackTimer = null;
    }
    pushGuard();
  } else {
    releaseGuard();
  }
});

function ensureListeners() {
  if (listenersInstalled || typeof window === 'undefined') return;
  listenersInstalled = true;

  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (stack.closeTop()) event.preventDefault();
  });

  window.addEventListener('popstate', () => {
    if (suppressNextPop) {
      suppressNextPop = false;
      return;
    }
    if (stack.size() === 0) return;
    // O voltar consumiu a entrada-guarda: fecha só o topo da fila.
    // Se sobrar modal aberto, o desregistro empurra uma guarda nova.
    guardActive = false;
    stack.closeTop();
  });
}

/**
 * Registra um modal aberto na fila global. Retorna a função de desregistro.
 * Escape/voltar fecham apenas o modal do topo.
 */
export function registerModal(close: () => void): () => void {
  ensureListeners();
  return stack.register(close);
}

export function modalStackSize(): number {
  return stack.size();
}
