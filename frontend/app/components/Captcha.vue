<script setup lang="ts">
// Verificação anti-robô do Cloudflare Turnstile no login e no cadastro (o Supabase Auth confere o token no servidor).
// Só carrega com NUXT_PUBLIC_TURNSTILE_SITE_KEY: sem ela (local, testes, previews) não mostra nada e devolve token vazio,
// e o Auth só exige o token quando o captcha está ligado no projeto. O script não pode ser auto-hospedado (Cloudflare).

type Turnstile = {
  render(el: HTMLElement, opcoes: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const ESPERA_MS = 30_000;
let carregando: Promise<Turnstile> | null = null;

function carregar(): Promise<Turnstile> {
  carregando ??= new Promise<Turnstile>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => {
      const t = (window as unknown as {turnstile?: Turnstile}).turnstile;
      if (t) resolve(t);
      else reject(new Error('turnstile ausente'));
    };
    s.onerror = () => reject(new Error('turnstile não carregou'));
    document.head.append(s);
  }).catch((e) => {
    carregando = null; // bloqueador ou rede: a próxima tentativa carrega de novo
    throw e;
  });
  return carregando;
}

const falha = () => Object.assign(new Error('captcha_failed'), {code: 'captcha_failed'});

const chave = useRuntimeConfig().public.turnstileSiteKey;
const caixa = ref<HTMLElement | null>(null);
// Fora da interação a caixa fica vazia; a margem negativa desfaz o gap-5 dos formulários, que sobraria em branco.
const interativo = ref(false);
let api: Turnstile | null = null;
let widget: string | null = null;
let atual: string | null = null;
let esperando: ((t: string | null) => void) | null = null;
let montando: Promise<void> | null = null;

function receber(t: string | null) {
  atual = t;
  if (t !== null && esperando) esperando(t);
}

// Uma montagem por vez: onMounted e token() podem chamar juntos.
function montar(): Promise<void> {
  montando ??= renderizar().finally(() => {
    montando = null;
  });
  return montando;
}

async function renderizar() {
  if (!chave || !caixa.value || widget) return;
  try {
    api = await carregar();
  } catch {
    return; // token() responde captcha_failed
  }
  if (!caixa.value) return; // desmontou enquanto o script vinha
  widget = api.render(caixa.value, {
    sitekey: chave,
    language: 'pt-br',
    theme: 'auto',
    // Só aparece quando o Cloudflare precisa de um clique; compacto cabe na tela de 320 px.
    appearance: 'interaction-only',
    size: 'compact',
    callback: (t: string) => receber(t),
    'before-interactive-callback': () => (interativo.value = true),
    'after-interactive-callback': () => (interativo.value = false),
    'expired-callback': () => receber(null),
    'error-callback': () => {
      receber(null);
      esperando?.(null);
      return true; // erro tratado aqui: sem log do Turnstile no console
    },
  });
}

/** Token para mandar ao Auth; vazio sem chave configurada. Espera a verificação terminar, se ainda não terminou. */
async function token(): Promise<string | undefined> {
  if (!chave) return undefined;
  if (atual) return atual;
  if (!widget) {
    await montar();
    if (!widget) throw falha();
  }
  const t = await new Promise<string | null>((resolve) => {
    const limite = setTimeout(() => resolve(null), ESPERA_MS);
    esperando = (v) => {
      clearTimeout(limite);
      resolve(v);
    };
  });
  esperando = null;
  if (!t) throw falha();
  return t;
}

/** O token vale uma vez só: depois de cada tentativa, pede um novo. */
function reiniciar() {
  atual = null;
  if (api && widget) api.reset(widget);
}

onMounted(montar);
onBeforeUnmount(() => {
  esperando?.(null);
  if (api && widget) api.remove(widget);
});

defineExpose({token, reiniciar});
</script>

<template>
  <div v-if="chave" ref="caixa" :class="interativo ? undefined : '-mt-5'" />
</template>
