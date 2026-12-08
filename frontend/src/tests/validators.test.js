import { describe, expect, it } from 'vitest';
import { isValidCNPJ, isValidCPF, isValidDocumento, isValidEmail, validatePessoa } from '../utils/validators.js';

describe('CPF', () => {
  it('aceita CPF válido (com ou sem máscara)', () => {
    expect(isValidCPF('52998224725')).toBe(true);
    expect(isValidCPF('529.982.247-25')).toBe(true);
  });
  it('rejeita dígito verificador errado', () => {
    expect(isValidCPF('52998224724')).toBe(false);
  });
  it('rejeita sequência repetida e tamanho errado', () => {
    expect(isValidCPF('11111111111')).toBe(false);
    expect(isValidCPF('123')).toBe(false);
  });
});

describe('CNPJ', () => {
  it('aceita CNPJ válido', () => {
    expect(isValidCNPJ('11222333000181')).toBe(true);
    expect(isValidCNPJ('11.222.333/0001-81')).toBe(true);
  });
  it('rejeita CNPJ inválido', () => {
    expect(isValidCNPJ('11222333000182')).toBe(false);
    expect(isValidCNPJ('00000000000000')).toBe(false);
  });
});

describe('documento por tipo de pessoa', () => {
  it('FISICA exige CPF e JURIDICA exige CNPJ', () => {
    expect(isValidDocumento('52998224725', 'FISICA')).toBe(true);
    expect(isValidDocumento('52998224725', 'JURIDICA')).toBe(false);
    expect(isValidDocumento('11222333000181', 'JURIDICA')).toBe(true);
  });
});

describe('e-mail e formulário de pessoa', () => {
  it('valida e-mail', () => {
    expect(isValidEmail('a@b.com')).toBe(true);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });
  it('validatePessoa aponta nome e documento inválidos', () => {
    const erros = validatePessoa({ nome: '', documento: '123', tipoPessoa: 'FISICA', email: 'x' });
    expect(erros.nome).toBeTruthy();
    expect(erros.documento).toBeTruthy();
    expect(erros.email).toBeTruthy();
  });
  it('validatePessoa aceita formulário válido', () => {
    const erros = validatePessoa({ nome: 'Maria Silva', documento: '52998224725', tipoPessoa: 'FISICA', email: 'maria@exemplo.com' });
    expect(erros).toEqual({});
  });
});
