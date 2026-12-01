<script setup lang="ts">
import {marca} from '@/data/marca';
import type {Secao} from '@/components/TextoLegal.vue';
// Rascunho com os elementos do art. 9º da LGPD (Lei 13.709/2018). Revisar antes de coletar dados reais.
useSeoMeta({title: 'Política de privacidade'});

const secoes: Secao[] = [
  {
    titulo: 'Quem cuida dos seus dados',
    paragrafos: [
      `A controladora dos dados é ${marca.nomeCompleto}, nail designer. Para qualquer pedido sobre seus dados, chame no WhatsApp ${marca.telefone.exibicao} ou escreva para ${marca.email.endereco} (e-mail de exemplo, a definir).`,
    ],
  },
  {
    titulo: 'Quais dados coletamos',
    paragrafos: [
      'Para criar sua conta, pedimos nome, e-mail, celular e senha. A senha é guardada só como hash, um código que não dá para desfazer: nem a Rachel consegue ver a sua.',
      'Depois, guardamos os seus agendamentos. Também registramos o seu aceite dos termos de uso e desta política e, se você marcar, o consentimento para receber promoções por e-mail, cada um com data, hora e a versão do texto aceito.',
      'Não pedimos CPF, endereço nem dados de saúde.',
    ],
  },
  {
    titulo: 'Para que usamos',
    paragrafos: [
      'Para confirmar e gerenciar seus agendamentos e para falar com você sobre eles. A base legal é a execução do serviço que você contratou (LGPD, art. 7º, V).',
      'Promoções por e-mail só com o seu consentimento, pedido à parte e desmarcado por padrão (art. 7º, I). Você pode retirar esse consentimento quando quiser, sem custo, em "Meus agendamentos" ou falando com a Rachel.',
      'O e-mail que você informa não é verificado, e o site não envia e-mails, nem de confirmação. Confira se digitou certo.',
    ],
  },
  {
    titulo: 'Com quem compartilhamos',
    paragrafos: [
      'Não vendemos nem cedemos seus dados. Quem opera o banco de dados do site é o Supabase, e ele fica na região de São Paulo.',
      'Seu celular só pode ser visto por você e pela Rachel. Nunca aparece em páginas públicas.',
    ],
  },
  {
    titulo: 'Por quanto tempo guardamos',
    paragrafos: [
      'Enquanto você continuar agendando. Se passar 24 meses sem nenhum agendamento, seus dados pessoais são anonimizados: nome, e-mail e celular deixam de existir e o histórico fica sem identificação.',
      'Cópias de segurança do banco são apagadas em até 30 dias. Por isso, o que você excluir ou o que for anonimizado pode continuar nelas por esse tempo.',
    ],
  },
  {
    titulo: 'Seus direitos',
    paragrafos: [
      'Você pode acessar e baixar seus dados, corrigi-los, excluir a conta e retirar o consentimento de promoções (LGPD, art. 18). Tudo isso fica em "Meus agendamentos", depois de entrar com e-mail e senha.',
      `Se preferir, peça direto à ${marca.profissional}, pelos contatos acima. Também é possível reclamar à Autoridade Nacional de Proteção de Dados (ANPD).`,
    ],
  },
  {
    titulo: 'Segurança e navegador',
    paragrafos: [
      'O site usa conexão segura (HTTPS), não carrega scripts de terceiros e não usa cookies de publicidade ou de análise.',
      'Nada sobre você fica guardado no navegador além da sessão, que vive só na memória da página: ao recarregar, você entra de novo.',
    ],
  },
  {
    titulo: 'Menores de idade',
    paragrafos: ['Agendamentos para menores de 18 anos devem ser feitos por um responsável.'],
  },
];
</script>

<template>
  <TextoLegal titulo="Política de privacidade" atualizado="01/12/2026" :secoes="secoes" />
</template>
