import {marca} from '@/data/marca';
import type {Secao} from '@/components/TextoLegal.vue';

// Textos legais em rascunho. Moram aqui para a página própria e o dialog do cadastro mostrarem o mesmo texto.
export type TextoLegal = {titulo: string; atualizado: string; secoes: Secao[]};

export function useTextoTermos() {
  const {contato} = useContato();
  return computed<TextoLegal>(() => ({
    titulo: 'Termos de uso',
    atualizado: '05/12/2026',
    secoes: [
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
    ],
  }));
}

// Rascunho com os elementos do art. 9º da LGPD (Lei 13.709/2018). Revisar antes de coletar dados reais.
export function useTextoPrivacidade() {
  const {contato} = useContato();
  return computed<TextoLegal>(() => ({
    titulo: 'Política de privacidade',
    atualizado: '15/12/2026',
    secoes: [
      {
        titulo: 'Quem cuida dos seus dados',
        paragrafos: [
          `A controladora dos dados é ${marca.nomeCompleto}, nail designer. Para qualquer pedido sobre seus dados, chame no WhatsApp ${contato.value.telefone}${contato.value.email ? ` ou escreva para ${contato.value.email}` : ''}.`,
        ],
      },
      {
        titulo: 'Quais dados coletamos',
        paragrafos: [
          'Para criar sua conta, pedimos nome, e-mail, celular e senha. A senha é guardada só como hash, um código que não dá para desfazer: nem a Rachel consegue ver a sua.',
          'Depois, guardamos os seus agendamentos. Também registramos o seu aceite dos termos de uso e desta política e, se você marcar, o consentimento para receber promoções por e-mail, cada um com data, hora e a versão do texto aceito.',
          'Depois de um atendimento concluído, você pode avaliá-lo com uma nota e um comentário, se quiser. A avaliação só vai para o site se você autorizar e a Rachel aprovar, e aparece apenas com o seu primeiro nome. Sem a sua autorização, só a Rachel a vê. Você pode pedir para retirar uma avaliação publicada.',
          'As fotos do portfólio mostram trabalhos da Rachel e só são publicadas com a autorização de quem aparece nelas. Para retirar uma foto sua, chame a Rachel: ela a apaga do site e do armazenamento.',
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
          'Não vendemos seus dados. Três empresas prestam serviço para o site funcionar. O Supabase opera o banco de dados e o login, com o banco na região de São Paulo. O GitHub guarda as cópias de segurança por 30 dias: elas são criptografadas, e a chave que as abre não fica no GitHub. A Cloudflare entrega as páginas do site e registra os acessos, com o endereço de internet (IP) de quem visita. Ela também faz a verificação anti-robô (Turnstile) nas telas de entrar e de criar conta, que analisa o endereço de internet e sinais do navegador, sem cookies de publicidade.',
          'Transferência internacional de dados: em revisão jurídica.',
          'Seu celular é visto por você, pela Rachel e pela pessoa que cuida do sistema, quando precisa para dar suporte, a pedido da Rachel. Nunca aparece em páginas públicas.',
          'Para as cópias de segurança, os registros de acesso e a verificação anti-robô, a base legal é o legítimo interesse em manter o site seguro e recuperar os dados se algo der errado (LGPD, art. 7º, IX), junto com o dever de protegê-los (art. 46).',
        ],
      },
      {
        titulo: 'Por quanto tempo guardamos',
        paragrafos: [
          'Enquanto você continuar agendando. Nossa intenção é anonimizar os dados de quem passar 24 meses sem nenhum agendamento. A rotina para isso ainda está em preparação, então hoje isso não acontece sozinho.',
          `A qualquer momento você pode excluir a conta ou pedir à ${marca.profissional} que anonimize ou apague seus dados.`,
          'Quando a conta é excluída, nome, e-mail e celular são apagados da conta e da ficha, e o histórico de agendamentos fica sem identificação, e as suas avaliações perdem o comentário e o nome e saem do site. Registros técnicos de cadastro e de acesso guardam o e-mail, e podem ter o endereço de internet. Eles não são apagados junto com a conta e podem continuar guardados por um tempo, por segurança. Esse prazo ainda está sendo definido.',
          'Cópias de segurança do banco são apagadas em até 30 dias. Por isso, o que você excluir ou o que for anonimizado pode continuar nelas por esse tempo.',
        ],
      },
      {
        titulo: 'Seus direitos',
        paragrafos: [
          'Você pode acessar seus dados, corrigi-los, excluir a conta e retirar o consentimento de promoções (LGPD, art. 18). Em "Meus agendamentos", depois de entrar com e-mail e senha, você corrige o nome e o celular, exclui a conta e retira o consentimento. Para receber uma cópia dos seus dados, peça à Rachel pelos contatos acima.',
          `O e-mail não pode ser trocado ali. Para corrigi-lo, fale com a ${marca.profissional}.`,
          `Se preferir, peça direto à ${marca.profissional}, pelos contatos acima. Também é possível reclamar à Autoridade Nacional de Proteção de Dados (ANPD).`,
        ],
      },
      {
        titulo: 'Se você esquecer a senha',
        paragrafos: [
          `A ${marca.profissional} pode redefinir a sua senha quando você pedir. O sistema cria uma senha provisória, mostrada a ela uma vez, para ela enviar a você pelo WhatsApp. Ela não vê a senha antiga.`,
          `Até você trocar a senha provisória, a ${marca.profissional} a conhece e quem a tiver entra na sua conta. O site não obriga a troca: faça-a em "Meus agendamentos", depois de entrar, em "Meus dados", no campo "Nova senha".`,
          'A redefinição encerra as sessões antigas da sua conta, mas um acesso que já estava aberto pode continuar valendo por até 1 hora.',
        ],
      },
      {
        titulo: 'Segurança e navegador',
        paragrafos: [
          'O site usa conexão segura (HTTPS) e não usa cookies de publicidade ou de análise. O único script de terceiros é a verificação anti-robô da Cloudflare, carregado só nas telas de entrar e de criar conta, para impedir que robôs testem senhas em massa.',
          'Nada sobre você fica guardado no navegador além da sessão, que vive só na memória da página: ao recarregar, você entra de novo.',
          `A ${marca.profissional} acessa os dados das clientes (nome, e-mail, celular e agendamentos) por um painel, com senha e um código gerado no celular dela. Esse acesso fica lembrado no aparelho dela por até 7 dias, para ela não precisar entrar a cada visita. Nenhum dado das clientes fica guardado no aparelho: o painel busca tudo no banco a cada uso.`,
        ],
      },
      {
        titulo: 'Menores de idade',
        paragrafos: ['Agendamentos para menores de 18 anos devem ser feitos por um responsável.'],
      },
    ],
  }));
}
