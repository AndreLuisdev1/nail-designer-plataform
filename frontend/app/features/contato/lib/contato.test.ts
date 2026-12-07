import {describe, expect, it} from 'vitest';
import {CONTATO_PADRAO, formatarWhatsApp, paraCampos, paraExibicao, paraLinha, validarContato} from './contato';

describe('formatarWhatsApp', () => {
  it.each([
    ['12996579458', '(12) 99657-9458'],
    ['1233456789', '(12) 3345-6789'],
    ['123', '123'],
  ])('%s -> %s', (entrada, saida) => expect(formatarWhatsApp(entrada)).toBe(saida));
});

describe('paraExibicao', () => {
  it('monta os links do WhatsApp (com 55) e do Instagram', () => {
    expect(paraExibicao(CONTATO_PADRAO)).toMatchObject({
      telefone: '(12) 99657-9458',
      linkWhatsApp: 'https://wa.me/5512996579458',
      instagramUsuario: '@rachelferreira.nails',
      instagramUrl: 'https://instagram.com/rachelferreira.nails',
    });
  });
});

describe('validarContato', () => {
  const ok = paraCampos(CONTATO_PADRAO);
  it('os valores publicados passam', () => expect(validarContato(ok)).toEqual({}));
  it.each([
    ['whatsapp', '12345'],
    ['instagram', 'com espaço'],
    ['instagram', ''],
    ['email', 'sem-arroba'],
    ['endereco_linha1', '  '],
    ['endereco_linha2', 'x'.repeat(121)],
    ['observacao', 'x'.repeat(161)],
  ] as const)('recusa %s = %j', (campo, valor) => {
    expect(validarContato({...ok, [campo]: valor})).toHaveProperty(campo);
  });
  it('aceita @ no Instagram, +55 no WhatsApp e e-mail vazio', () => {
    expect(validarContato({...ok, instagram: '@rachel.nails', whatsapp: '+55 (12) 99657-9458', email: ''})).toEqual({});
  });
});

describe('paraLinha', () => {
  it('normaliza: só dígitos sem 55, Instagram sem @, vazios viram null', () => {
    expect(
      paraLinha({whatsapp: '+55 (12) 99657-9458', instagram: ' @rachel ', email: ' ', endereco_linha1: ' Rua A ', endereco_linha2: 'B', observacao: ''}),
    ).toEqual({whatsapp: '12996579458', instagram: 'rachel', email: null, endereco_linha1: 'Rua A', endereco_linha2: 'B', observacao: null});
  });
  it('ida e volta com paraCampos', () => expect(paraLinha(paraCampos(CONTATO_PADRAO))).toEqual(CONTATO_PADRAO));
});
