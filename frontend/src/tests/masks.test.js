import { describe, expect, it } from 'vitest';
import { maskCep, maskMoedaInput, maskTelefone, moedaParaInput, parseMoedaInput } from '../utils/masks.js';

describe('maskTelefone', () => {
  it('formata celular com 9 dígitos', () => {
    expect(maskTelefone('11987654321')).toBe('(11) 98765-4321');
  });
  it('formata fixo com 8 dígitos', () => {
    expect(maskTelefone('1133334444')).toBe('(11) 3333-4444');
  });
  it('é progressiva enquanto digita', () => {
    expect(maskTelefone('1')).toBe('(1');
    expect(maskTelefone('119')).toBe('(11) 9');
    expect(maskTelefone('1198765')).toBe('(11) 9876-5');
  });
  it('ignora caracteres não numéricos e limita a 11 dígitos', () => {
    expect(maskTelefone('(11) 98765-4321 ramal 99')).toBe('(11) 98765-4321');
    expect(maskTelefone('')).toBe('');
  });
});

describe('maskCep', () => {
  it('formata CEP completo e parcial', () => {
    expect(maskCep('01310100')).toBe('01310-100');
    expect(maskCep('0131')).toBe('0131');
    expect(maskCep('')).toBe('');
  });
});

describe('moeda', () => {
  it('maskMoedaInput trata dígitos como centavos', () => {
    expect(maskMoedaInput('1')).toBe('0,01');
    expect(maskMoedaInput('123456')).toBe('1.234,56');
    expect(maskMoedaInput('')).toBe('');
    expect(maskMoedaInput('000')).toBe('0,00');
  });
  it('parseMoedaInput converte texto mascarado', () => {
    expect(parseMoedaInput('1.234,56')).toBe(1234.56);
    expect(parseMoedaInput('0,01')).toBe(0.01);
    expect(parseMoedaInput('42,50')).toBe(42.5);
    expect(Number.isNaN(parseMoedaInput(''))).toBe(true);
    expect(parseMoedaInput(7.5)).toBe(7.5);
  });
  it('moedaParaInput formata número para o campo', () => {
    expect(moedaParaInput(1234.5)).toBe('1.234,50');
    expect(moedaParaInput('')).toBe('');
    expect(moedaParaInput(null)).toBe('');
  });
  it('ida e volta: número -> máscara -> número', () => {
    expect(parseMoedaInput(moedaParaInput(9876.54))).toBe(9876.54);
  });
});
