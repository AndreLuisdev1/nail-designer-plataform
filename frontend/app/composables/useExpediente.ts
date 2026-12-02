import type {LinhaExpediente} from '@/features/agendamento/lib/expediente';

/** Expediente semanal lido do banco no navegador. `expediente` fica `null` enquanto carrega. */
export function useExpediente() {
  const expediente = ref<LinhaExpediente[] | null>(null);
  const erro = ref(false);

  async function carregar() {
    erro.value = false;
    try {
      const {data, error} = await useSupabase()
        .from('expediente')
        .select('dia_semana,hora_inicio,hora_fim')
        .overrideTypes<LinhaExpediente[], {merge: false}>();
      if (error) throw error;
      expediente.value = data;
    } catch {
      erro.value = true;
    }
  }

  onMounted(carregar);

  return {expediente, erro, carregar};
}
