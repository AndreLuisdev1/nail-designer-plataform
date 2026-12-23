const REDE = 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
const LIMITE = 'Muitas tentativas. Espere um pouco e tente de novo.';
const CODIGO = 'Código inválido ou vencido. Tente de novo.';
const FAIXA_PASSADA = 'Só dá para mexer em faixas de hoje em diante.';

const MENSAGENS: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  user_already_exists: 'Este e-mail já tem conta. Entre na aba “Já tenho conta”.',
  weak_password: 'A senha precisa ter de 8 a 72 caracteres.',
  same_password: 'Escolha uma senha diferente da atual.',
  over_request_rate_limit: LIMITE,
  captcha_failed: 'Não conseguimos confirmar que você não é um robô. Tente de novo.',
  mfa_verification_failed: CODIGO,
  mfa_verification_rejected: CODIGO,
  mfa_challenge_expired: CODIGO,
  mfa_factor_not_found: CODIGO,
  CADASTRO_INDISPONIVEL: 'Cadastro indisponível no momento.',
  CADASTRO_SEM_DADOS:
    'Sua conta foi criada, mas não salvamos seu nome e celular. Entre na aba “Já tenho conta” e complete em “Meus dados”.',
  NAO_AUTENTICADA: 'Sua sessão expirou. Entre de novo.',
  DADOS_INCOMPLETOS: 'Faltam seu nome ou celular. Complete em “Meus dados”.',
  ACEITE_PENDENTE: 'Aceite os termos de uso e a política de privacidade para continuar.',
  SERVICO_INDISPONIVEL: 'Esse serviço não está disponível. Escolha outro.',
  LIMITE_AGENDAMENTOS: 'Você já tem o máximo de horários futuros. Fale com a Rachel para marcar mais.',
  PRECO_ALTERADO: 'O preço deste serviço mudou. Confira o novo valor e confirme de novo.',
  HORARIO_INDISPONIVEL: 'Esse horário acabou de ser ocupado. Escolha outro.',
  NOME_INVALIDO: 'Digite seu nome, com pelo menos 2 letras.',
  CELULAR_INVALIDO: 'Digite o celular com DDD, por exemplo 11 91234-5678.',
  TRANSICAO_INVALIDA: 'Esse status não pode ser escolhido agora. Atualize a agenda e confira a situação da reserva.',
  ACESSO_NEGADO: 'Sem permissão para esta ação.',
  AGENDAMENTO_NAO_ENCONTRADO: 'Não encontramos essa reserva. Atualize a agenda.',
  CLIENTE_AMBIGUO: 'Escolha a cliente cadastrada ou preencha os dados de uma nova, não os dois.',
  CLIENTE_NAO_ENCONTRADO: 'Não encontramos essa cliente. Busque de novo.',
  FICHA_COM_CONTA: 'Esta cliente tem conta: só ela altera ou apaga os próprios dados.',
  PRECO_INVALIDO: 'Informe um valor entre R$ 0 e R$ 100.000.',
  FAIXA_PASSADA,
  FEEDBACK_NAO_PERMITIDO: 'Só dá para avaliar um atendimento seu que já foi concluído.',
  FEEDBACK_JA_ENVIADO: 'Você já avaliou este atendimento.',
  NOTA_INVALIDA: 'Escolha uma nota de 1 a 5.',
  COMENTARIO_LONGO: 'O comentário pode ter até 500 caracteres.',
  FEEDBACK_NAO_ENCONTRADO: 'Não encontramos esse feedback. Atualize a lista.',
  SEM_AUTORIZACAO: 'A cliente não autorizou a publicação, então não dá para aprovar.',
  EXCLUSAO_FALHOU: 'Não foi possível excluir sua conta agora. Tente de novo em instantes.',
};

// PostgREST recusa o token vencido (301) ou fora do padrão (303) antes de chegar às funções do banco; o Auth fala
// em sessão perdida (`session_not_found`, `bad_jwt` ou a mensagem do cliente quando já não há sessão local).
const PGRST_SESSAO: Record<string, string> = {
  PGRST301: 'NAO_AUTENTICADA',
  PGRST303: 'NAO_AUTENTICADA',
  session_not_found: 'NAO_AUTENTICADA',
  bad_jwt: 'NAO_AUTENTICADA',
  'Auth session missing!': 'NAO_AUTENTICADA',
};

// O fetch falha com um texto diferente em cada navegador; o postgrest-js o repassa como "TypeError: ..." em `message`.
const TIPO_DE_REDE = /^(TypeError|FetchError|AbortError|TimeoutError)\b/;
const TEXTO_DE_REDE = /failed to fetch|load failed|networkerror|network request failed/i;

const BANCO_DESATUALIZADO =
  'O banco de dados está sem a atualização mais recente do site (falta aplicar uma migração). Avise quem cuida do sistema.';

type Bruto = {code?: unknown; name?: unknown; message?: unknown; details?: unknown; status?: unknown};

/** Erro do Auth (`code`), de função do banco (`message` = código P0001) ou de rede, em mensagem para a cliente. */
export function traduzirErro(e: unknown): {codigo: string; mensagem: string} {
  const b: Bruto = typeof e === 'object' && e !== null ? e : {};
  const msg = typeof b.message === 'string' ? b.message : '';
  const nome = typeof b.name === 'string' ? b.name : '';
  const semRede =
    b.status === 0 ||
    nome === 'AuthRetryableFetchError' ||
    [nome, msg].some((t) => TIPO_DE_REDE.test(t) || TEXTO_DE_REDE.test(t));
  if (semRede) return {codigo: 'REDE', mensagem: REDE};
  // Auth manda o código em `code`; as funções do banco mandam em `message` (`code` ali é só P0001)
  const codigo = [b.code, msg].find(
    (c): c is string => typeof c === 'string' && (c in MENSAGENS || c in PGRST_SESSAO),
  );
  if (codigo) {
    const canonico = PGRST_SESSAO[codigo] ?? codigo;
    return {codigo: canonico, mensagem: MENSAGENS[canonico]!};
  }
  if (b.status === 429) return {codigo: 'over_request_rate_limit', mensagem: LIMITE};
  // Coluna (42703 na leitura, PGRST204 na escrita) ou função (PGRST202) que o site usa e o banco não tem: migração por aplicar.
  if (b.code === '42703' || b.code === 'PGRST204' || b.code === 'PGRST202') return {codigo: String(b.code), mensagem: BANCO_DESATUALIZADO};
  // Escrita direta em faixas_atendimento: o banco só manda o nome da constraint ou da tabela.
  if (b.code === '23P01' && /faixas_/.test(msg)) return {codigo: '23P01', mensagem: 'Essa faixa se sobrepõe a outra do mesmo dia.'};
  if (b.code === '42501' && /faixas_atendimento/.test(msg)) return {codigo: '42501', mensagem: FAIXA_PASSADA};
  if (b.code === '23514' && /faixas_atendimento/.test(msg))
    return {codigo: '23514', mensagem: 'Confira a hora de início e de fim da faixa.'};
  // Só o P0001 (regra do banco) traz texto feito para a cliente; nos outros, `details` é texto interno.
  // Violação de unicidade do slug (23505) ou de check de campo (23514): o banco não manda texto próprio.
  if (b.code === '23505' && /slug/.test(`${msg} ${b.details}`))
    return {codigo: '23505', mensagem: 'Já existe um serviço com esse endereço curto.'};
  if (b.code === '23514') return {codigo: '23514', mensagem: 'Confira os campos do serviço.'};
  const detalhe =
    b.code === 'P0001' && typeof b.details === 'string' && b.details
      ? b.details
      : 'Algo deu errado. Tente de novo.';
  return {codigo: msg || 'DESCONHECIDO', mensagem: detalhe};
}
