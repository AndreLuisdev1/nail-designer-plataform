<script setup lang="ts">
import {marca} from '@/data/marca';
import type {Secao} from '@/components/TextoLegal.vue';

useSeoMeta({title: 'Termos de uso'});

const secoes: Secao[] = [
  {
    titulo: 'O serviço',
    paragrafos: [
      `Este site permite agendar atendimentos com a ${marca.profissional}. Valores e durações são os da página de serviços no momento do agendamento.`,
    ],
  },
  {
    titulo: 'Sua conta',
    paragrafos: [
      'Para agendar, você cria uma conta com nome, e-mail, celular e senha. Informe dados verdadeiros e guarde a sua senha: quem a tiver entra na sua conta.',
      'O e-mail não é verificado e o site não envia e-mails. Por isso, a Rachel fala com você pelos dados que você informou: mantenha o celular e o e-mail corretos. Você pode corrigi-los ou excluir a conta em "Meus agendamentos".',
    ],
  },
  {
    titulo: 'Cancelamento e reagendamento',
    paragrafos: [
      `Você pode pedir cancelamento ou reagendamento pelo site até ${marca.prazoCancelamentoHoras} horas antes do horário. O pedido fica aguardando a aprovação da Rachel. Depois desse prazo, fale direto com ela.`,
    ],
  },
  {
    titulo: 'Atrasos e faltas',
    paragrafos: ['Regras para atrasos e faltas ainda serão definidas pela Rachel e publicadas aqui.'],
  },
];
</script>

<template>
  <TextoLegal titulo="Termos de uso" atualizado="01/12/2026" :secoes="secoes" />
</template>
