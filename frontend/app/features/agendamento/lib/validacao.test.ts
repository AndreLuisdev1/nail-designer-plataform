import {describe, expect, it} from 'vitest';
import {
  normalizarEmail,
  primeiroNome,
  validarDados,
  validarEntrada,
  validarNomeCelular,
  validarSenha,
} from './validacao';

const ok = {nome: 'Ana Souza', email: 'ana@exemplo.com', celular: '(11) 91234-5678', aceite: true};

describe('validarDados', () => {
  it('aceita dados completos', () => {
    expect(validarDados(ok)).toEqual({});
  });
  it('explica como corrigir cada campo', () => {
    const e = validarDados({nome: ' A ', email: 'ana@exemplo', celular: '91234-5678', aceite: false});
    expect(e.nome).toBe('Digite seu nome.');
    expect(e.email).toMatch(/por exemplo ana@exemplo.com/);
    expect(e.celular).toMatch(/com DDD/);
    expect(e.aceite).toMatch(/política de privacidade/);
  });
  it('aceita celular com +55 e fixo com DDD', () => {
    expect(validarDados({...ok, celular: '+55 11 91234-5678'}).celular).toBeUndefined();
    expect(validarDados({...ok, celular: '11 3123-4567'}).celular).toBeUndefined();
  });
});

// mesma regra do banco (atualizar_meus_dados e ao_criar_usuario)
describe('celular igual ao do banco', () => {
  const mensagem = 'Digite o celular com DDD, por exemplo 11 91234-5678.';
  it.each(['(11) 91234-5678', '+55 11 91234-5678', '55 11 3123-4567', '(55) 91234-5678'])(
    'aceita %s',
    (celular) => {
      expect(validarDados({...ok, celular}).celular).toBeUndefined();
      expect(validarNomeCelular({nome: 'Ana', celular}).celular).toBeUndefined();
    },
  );
  it.each(['011 91234-5678', '011 3123-4567', '912345678', '44 11 91234-567', '+55 011 91234-5678'])(
    'recusa %s',
    (celular) => {
      expect(validarDados({...ok, celular}).celular).toBe(mensagem);
      expect(validarNomeCelular({nome: 'Ana', celular}).celular).toBe(mensagem);
    },
  );
  it('conta o nome em letras, como o banco: um emoji só não vale', () => {
    expect(validarNomeCelular({nome: '😀', celular: '11912345678'}).nome).toBe('Digite seu nome.');
  });
});

describe('validarNomeCelular', () => {
  it('aceita nome e celular com DDD', () => {
    expect(validarNomeCelular({nome: 'Ana Souza', celular: '(11) 91234-5678'})).toEqual({});
  });
  it('recusa nome de 1 letra e celular sem DDD', () => {
    const e = validarNomeCelular({nome: ' A ', celular: '91234-5678'});
    expect(e.nome).toBe('Digite seu nome.');
    expect(e.celular).toMatch(/com DDD/);
  });
});

describe('validarSenha', () => {
  it('exige de 8 a 72 caracteres', () => {
    expect(validarSenha('a'.repeat(7))).toBe('A senha precisa ter de 8 a 72 caracteres.');
    expect(validarSenha('a'.repeat(73))).toBe('A senha precisa ter de 8 a 72 caracteres.');
    expect(validarSenha('a'.repeat(8))).toBeUndefined();
    expect(validarSenha('a'.repeat(72))).toBeUndefined();
  });
});

describe('normalizarEmail', () => {
  it('tira espaços e põe em minúsculas', () => {
    expect(normalizarEmail('  Ana@Exemplo.COM ')).toBe('ana@exemplo.com');
  });
});

describe('validarEntrada', () => {
  it('aceita e-mail válido e senha preenchida', () => {
    expect(validarEntrada({email: 'ana@exemplo.com', senha: 'x'})).toEqual({});
  });
  it('recusa e-mail inválido e senha vazia', () => {
    const e = validarEntrada({email: 'ana@exemplo', senha: ''});
    expect(e.email).toMatch(/por exemplo ana@exemplo.com/);
    expect(e.senha).toBe('Digite sua senha.');
  });
});

describe('primeiroNome', () => {
  it('pega a primeira palavra do nome', () => {
    expect(primeiroNome('  Ana Souza ')).toBe('Ana');
    expect(primeiroNome('Aleksandra Wiśniewska-Kowalczyk')).toBe('Aleksandra');
  });

  it('pula emoji e símbolos no começo', () => {
    expect(primeiroNome('😀 Ana Souza')).toBe('Ana');
    expect(primeiroNome('😀Ana')).toBe('Ana');
  });

  it('devolve vazio quando não há letra', () => {
    expect(primeiroNome('😀 🙂')).toBe('');
    expect(primeiroNome('')).toBe('');
  });

  it('limita nomes muito longos a 20 caracteres com reticências', () => {
    const longo = 'Maria-Aparecida-Conceicao-Vasconcelos-Albuquerque';
    expect(primeiroNome(longo)).toBe('Maria-Aparecida-Conc…');
    expect([...primeiroNome(longo)].length).toBe(21);
  });
});
