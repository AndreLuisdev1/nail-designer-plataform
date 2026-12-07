<script setup lang="ts">
import {marca} from '@/data/marca';
import type {Secao} from '@/components/TextoLegal.vue';

useSeoMeta({title: 'Termos de uso'});

const {contato} = useContato();
const secoes = computed<Secao[]>(() => [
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
      'O e-mail não é verificado e o site não envia e-mails. Por isso, a Rachel fala com você pelos dados que você informou: mantenha o celular e o e-mail corretos. Em "Meus agendamentos" você corrige o nome e o celular ou exclui a conta. Para corrigir o e-mail, fale com a Rachel.',
      'Se esquecer a senha, peça à Rachel. Ela gera uma senha provisória, manda pelo WhatsApp e a conhece até você trocá-la. Troque em "Meus agendamentos", em "Meus dados". As sessões antigas são encerradas, mas um acesso já aberto pode valer por até 1 hora.',
      'A Rachel usa um painel com acesso aos dados das clientes (nome, e-mail, celular e agendamentos). A sessão dela fica lembrada no aparelho por até 7 dias.',
    ],
  },
  {
    titulo: 'Cancelamento e reagendamento',
    paragrafos: [
      `Para cancelar ou reagendar, fale direto com a ${marca.profissional} pelo WhatsApp ${contato.value.telefone}, o quanto antes, para o horário poder ser oferecido a outra pessoa.`,
    ],
  },
  {
    titulo: 'Atrasos e faltas',
    paragrafos: ['Regras para atrasos e faltas ainda serão definidas pela Rachel e publicadas aqui.'],
  },
]);
</script>

<template>
  <TextoLegal titulo="Termos de uso" atualizado="05/12/2026" :secoes="secoes" />
</template>
