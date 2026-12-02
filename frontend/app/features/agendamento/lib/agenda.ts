// Formatação de preço, duração e data. Datas em 'AAAA-MM-DD', sempre no fuso de São Paulo.

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const diaDaSemana = (data: string) => new Date(`${data}T12:00:00Z`).getUTCDay();

export function formatarPreco(centavos: number) {
  const reais = Math.floor(centavos / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const cent = centavos % 100;
  return cent ? `R$ ${reais},${String(cent).padStart(2, '0')}` : `R$ ${reais}`;
}

export function formatarDuracao(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

export function formatarData(data: string) {
  const [, mes, dia] = data.split('-');
  return `${DIAS[diaDaSemana(data)]}, ${dia}/${mes}`;
}

export function formatarDataLonga(data: string) {
  const nomes = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const [, mes, dia] = data.split('-');
  return `${nomes[diaDaSemana(data)]}, ${dia}/${mes}`;
}
