import {describe, expect, it} from 'vitest';
import {traduzirErro} from './erros';

const banco = (message: string, details = '') => ({code: 'P0001', message, details});

describe('traduzirErro', () => {
  it.each([
    [
      {code: 'invalid_credentials', status: 400, message: 'x'},
      'invalid_credentials',
      'E-mail ou senha incorretos.',
    ],
    [
      {code: 'user_already_exists', status: 422, message: 'x'},
      'user_already_exists',
      'Este e-mail já tem conta. Entre na aba “Já tenho conta”.',
    ],
    [
      {code: 'weak_password', status: 422, message: 'x'},
      'weak_password',
      'A senha precisa ter de 8 a 72 caracteres.',
    ],
    [
      {code: 'over_request_rate_limit', status: 429, message: 'x'},
      'over_request_rate_limit',
      'Muitas tentativas. Espere um pouco e tente de novo.',
    ],
    [
      {status: 429, message: 'x'},
      'over_request_rate_limit',
      'Muitas tentativas. Espere um pouco e tente de novo.',
    ],
    [
      {code: 'same_password', status: 422, message: 'x'},
      'same_password',
      'Escolha uma senha diferente da atual.',
    ],
    [
      {code: 'session_not_found', status: 403, message: 'x'},
      'NAO_AUTENTICADA',
      'Sua sessão expirou. Entre de novo.',
    ],
    [{code: 'bad_jwt', status: 401, message: 'x'}, 'NAO_AUTENTICADA', 'Sua sessão expirou. Entre de novo.'],
    [{message: 'Auth session missing!'}, 'NAO_AUTENTICADA', 'Sua sessão expirou. Entre de novo.'],
    [banco('NAO_AUTENTICADA'), 'NAO_AUTENTICADA', 'Sua sessão expirou. Entre de novo.'],
    // PostgREST: JWT vencido (301) ou fora do padrão (303) na leitura de views e tabelas
    [{code: 'PGRST301', message: 'JWT expired'}, 'NAO_AUTENTICADA', 'Sua sessão expirou. Entre de novo.'],
    [{code: 'PGRST303', message: 'JWT expired'}, 'NAO_AUTENTICADA', 'Sua sessão expirou. Entre de novo.'],
    [
      banco('DADOS_INCOMPLETOS'),
      'DADOS_INCOMPLETOS',
      'Faltam seu nome ou celular. Complete em “Meus dados”.',
    ],
    [
      banco('ACEITE_PENDENTE'),
      'ACEITE_PENDENTE',
      'Aceite os termos de uso e a política de privacidade para continuar.',
    ],
    [
      banco('PRECO_ALTERADO'),
      'PRECO_ALTERADO',
      'O preço deste serviço mudou. Confira o novo valor e confirme de novo.',
    ],
    [
      banco('SERVICO_INDISPONIVEL'),
      'SERVICO_INDISPONIVEL',
      'Esse serviço não está disponível. Escolha outro.',
    ],
    [
      banco('LIMITE_AGENDAMENTOS'),
      'LIMITE_AGENDAMENTOS',
      'Você já tem o máximo de horários futuros. Fale com a Rachel para marcar mais.',
    ],
    [
      banco('HORARIO_INDISPONIVEL'),
      'HORARIO_INDISPONIVEL',
      'Esse horário acabou de ser ocupado. Escolha outro.',
    ],
    [banco('NOME_INVALIDO'), 'NOME_INVALIDO', 'Digite seu nome, com pelo menos 2 letras.'],
    [banco('CELULAR_INVALIDO'), 'CELULAR_INVALIDO', 'Digite o celular com DDD, por exemplo 11 91234-5678.'],
    [
      Object.assign(new Error('EXCLUSAO_FALHOU'), {code: 'EXCLUSAO_FALHOU'}),
      'EXCLUSAO_FALHOU',
      'Não foi possível excluir sua conta agora. Tente de novo em instantes.',
    ],
    [
      new TypeError('Failed to fetch'),
      'REDE',
      'Sem conexão com o servidor. Verifique a internet e tente de novo.',
    ],
    [
      {message: 'TypeError: Failed to fetch', code: '', details: ''},
      'REDE',
      'Sem conexão com o servidor. Verifique a internet e tente de novo.',
    ],
  ])('traduz %j', (erro, codigo, mensagem) => {
    expect(traduzirErro(erro)).toEqual({codigo, mensagem});
  });

  it.each([
    [{code: '23505', message: 'duplicate key value violates unique constraint "servicos_slug_key"', details: 'Key (slug)=(x) already exists.'}, '23505', 'Já existe um serviço com esse endereço curto.'],
    [{code: '23514', message: 'new row violates check constraint "servicos_preco_centavos_check"', details: 'Failing row'}, '23514', 'Confira os campos do serviço.'],
  ])('traduz violação de serviço %j', (erro, codigo, mensagem) => {
    expect(traduzirErro(erro)).toEqual({codigo, mensagem});
  });

  // Site novo com banco sem a migração: a Rachel não pode ficar só com "Algo deu errado" e nada para fazer.
  it.each([
    [{code: '42703', message: 'column portfolio_itens.trabalho does not exist', details: null}, '42703'],
    [{code: 'PGRST204', message: "Could not find the 'trabalho' column of 'portfolio_itens' in the schema cache"}, 'PGRST204'],
    [{code: 'PGRST202', message: 'Could not find the function public.criar_agendamento in the schema cache'}, 'PGRST202'],
  ])('coluna ou função que falta no banco vira aviso de migração %j', (erro, codigo) => {
    expect(traduzirErro(erro)).toEqual({codigo, mensagem: expect.stringContaining('falta aplicar uma migração')});
  });

  it('traduz a recusa do captcha (Auth ou Captcha.vue)', () => {
    expect(traduzirErro({code: 'captcha_failed', status: 400}).mensagem).toMatch(/robô/);
  });

  it('traduz o erro de cadastro sem sessão lançado por useSessao', () => {
    const e = Object.assign(new Error('Cadastro indisponível no momento.'), {code: 'CADASTRO_INDISPONIVEL'});
    expect(traduzirErro(e)).toEqual({
      codigo: 'CADASTRO_INDISPONIVEL',
      mensagem: 'Cadastro indisponível no momento.',
    });
  });

  // objetos como o postgrest-js e o auth-js os entregam de verdade (a pilha vai em `details`)
  it.each([
    {
      message: 'TypeError: Load failed',
      details: 'TypeError: Load failed\n    at https://site/_nuxt/a.js:1:1',
      hint: '',
      code: '',
    },
    {message: 'TypeError: NetworkError when attempting to fetch resource.', details: 'a@b', code: ''},
    {message: 'AbortError: signal is aborted without reason', details: 'x', code: ''},
    {message: 'TimeoutError: signal timed out', details: 'x', code: ''},
    {name: 'AuthRetryableFetchError', status: 0, message: 'Load failed'},
    {name: 'AuthRetryableFetchError', status: 503, message: '{}'},
    new TypeError('Load failed'),
    new TypeError('NetworkError when attempting to fetch resource.'),
    new DOMException('signal timed out', 'TimeoutError'),
    new DOMException('The operation was aborted.', 'AbortError'),
    {status: 0, message: ''},
    {message: 'Network request failed'},
  ])('falha de rede de qualquer navegador: %o', (erro) => {
    expect(traduzirErro(erro)).toEqual({
      codigo: 'REDE',
      mensagem: 'Sem conexão com o servidor. Verifique a internet e tente de novo.',
    });
  });

  it.each([
    {
      code: 'PGRST001',
      message: 'Database client error. Retrying the connection.',
      details:
        'connection to server at "db.exemplo.co" (10.0.0.1), port 5432 failed: postgres://user:senha@db',
      hint: null,
    },
    {code: '42501', message: 'permission denied for table clientes', details: 'Pilha interna'},
    {code: '', message: 'qualquer', details: 'Error: qualquer\n    at x.js:1'},
  ])('fora do P0001 nunca mostra details: %o', (erro) => {
    expect(traduzirErro(erro).mensagem).toBe('Algo deu errado. Tente de novo.');
  });

  it('traduz a falha ao gravar a ficha depois de criar a conta', () => {
    expect(traduzirErro({code: 'CADASTRO_SEM_DADOS'}).mensagem).toBe(
      'Sua conta foi criada, mas não salvamos seu nome e celular. Entre na aba “Já tenho conta” e complete em “Meus dados”.',
    );
  });

  it('desconhecido usa details do banco quando há', () => {
    expect(traduzirErro(banco('OUTRA', 'Detalhe do banco.'))).toEqual({
      codigo: 'OUTRA',
      mensagem: 'Detalhe do banco.',
    });
  });

  it('desconhecido sem details usa a mensagem genérica', () => {
    const generico = 'Algo deu errado. Tente de novo.';
    expect(traduzirErro(banco('OUTRA')).mensagem).toBe(generico);
    expect(traduzirErro(new Error('boom')).mensagem).toBe(generico);
    expect(traduzirErro(undefined).mensagem).toBe(generico);
    expect(traduzirErro(null).mensagem).toBe(generico);
  });
});

describe('traduzirErro: código do segundo fator', () => {
  it.each(['mfa_verification_failed', 'mfa_verification_rejected', 'mfa_challenge_expired', 'mfa_factor_not_found'])(
    '%s vira a mensagem do código',
    (code) => {
      expect(traduzirErro({code, status: 422, message: 'x'})).toEqual({
        codigo: code,
        mensagem: 'Código inválido ou vencido. Tente de novo.',
      });
    },
  );
});

describe('traduzirErro: ações da administradora', () => {
  it.each(['TRANSICAO_INVALIDA', 'ACESSO_NEGADO', 'AGENDAMENTO_NAO_ENCONTRADO', 'CLIENTE_AMBIGUO', 'CLIENTE_NAO_ENCONTRADO', 'PRECO_INVALIDO', 'FICHA_COM_CONTA'])('%s tem mensagem própria', (codigo) => {
    const r = traduzirErro(banco(codigo, 'texto interno'));
    expect(r.codigo).toBe(codigo);
    expect(r.mensagem).not.toBe('texto interno');
    expect(r.mensagem).not.toBe('Algo deu errado. Tente de novo.');
  });
});

describe('traduzirErro: faixas de atendimento', () => {
  it.each([
    [
      {code: '23P01', message: 'conflicting key value violates exclusion constraint "faixas_sem_sobreposicao"', details: 'Key (data)=(x)'},
      '23P01',
      'Essa faixa se sobrepõe a outra do mesmo dia.',
    ],
    [
      {code: '42501', message: 'new row violates row-level security policy for table "faixas_atendimento"'},
      '42501',
      'Só dá para mexer em faixas de hoje em diante.',
    ],
    [banco('FAIXA_PASSADA', 'texto interno'), 'FAIXA_PASSADA', 'Só dá para mexer em faixas de hoje em diante.'],
    [
      {code: '23514', message: 'new row for relation "faixas_atendimento" violates check constraint "faixas_atendimento_check"'},
      '23514',
      'Confira a hora de início e de fim da faixa.',
    ],
  ])('traduz %j', (erro, codigo, mensagem) => {
    expect(traduzirErro(erro)).toEqual({codigo, mensagem});
  });

  it('23P01 de outra tabela continua genérico', () => {
    expect(traduzirErro({code: '23P01', message: 'conflicting key value violates exclusion constraint "outra"'}).mensagem).toBe(
      'Algo deu errado. Tente de novo.',
    );
  });
});
