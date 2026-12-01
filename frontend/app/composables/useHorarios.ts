import type {Horario} from '@/features/agendamento/lib/horarios';

/** Horários livres do serviço (uuid), lidos no navegador. `horarios` fica `null` enquanto carrega; `[]` = nenhum livre. */
export function useHorarios(servicoId: Ref<string | null>) {
  const horarios = ref<Horario[] | null>(null);
  const erro = ref(false);
  let ultima = 0;

  async function recarregar() {
    const chamada = ++ultima; // resposta de chamada antiga (serviço trocado, "tentar de novo") não vale
    erro.value = false;
    horarios.value = null;
    if (!servicoId.value) return;
    try {
      const {data, error} = await useSupabase().rpc('horarios_disponiveis', {p_servico_id: servicoId.value});
      if (error) throw error;
      if (chamada === ultima) horarios.value = (data ?? []) as Horario[]; // rpc sem tipos gerados: o formato é o da função do banco
    } catch {
      if (chamada === ultima) erro.value = true;
    }
  }

  watch(servicoId, recarregar);
  onMounted(recarregar);

  return {horarios, erro, recarregar};
}
