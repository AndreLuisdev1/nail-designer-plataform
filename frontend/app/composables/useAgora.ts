import {agoraEmSaoPaulo, type Agora} from '@/features/agendamento/lib/agenda';

// shortcut: a hora é lida uma vez por carregamento de página; se a aba ficar aberta por horas, recarregar atualiza.
let cache: Agora | null = null;

/** Data e hora de São Paulo no navegador; `null` no HTML gerado (o relógio é o de quem visita). */
export function useAgora() {
  const agora = shallowRef<Agora | null>(null);
  onMounted(() => (agora.value = cache ??= agoraEmSaoPaulo()));
  return agora;
}
