import { describe, expect, it } from 'vitest';
import { formatData, formatDataHora, formatDocumento, formatMoeda, maskDocumento, statusLabel } from '../utils/format.js';

describe('formatMoeda', () => {
  it('formata em BRL com separadores pt-BR', () => {
    expect(formatMoeda(1234.5)).toContain('1.234,50');
    expect(formatMoeda(0)).toContain('0,00');
  });
  it('retorna travessão para valores ausentes', () => {
    expect(formatMoeda(null)).toBe('—');
    expect(formatMoeda(undefined)).toBe('—');
    expect(formatMoeda('abc')).toBe('—');
  });
});

describe('formatData', () => {
  it('converte ISO para dd/MM/yyyy', () => {
    expect(formatData('2026-12-08')).toBe('08/12/2026');
    expect(formatData('2026-01-31T10:00:00')).toBe('31/01/2026');
  });
  it('retorna travessão para vazio/inválido', () => {
    expect(formatData(null)).toBe('—');
    expect(formatData('')).toBe('—');
  });
  it('formatDataHora inclui hora e minuto', () => {
    expect(formatDataHora('2026-12-08T14:05:00')).toMatch(/^08\/12\/2026 14:05$/);
  });
});

describe('documentos', () => {
  it('formata CPF e CNPJ', () => {
    expect(formatDocumento('52998224725')).toBe('529.982.247-25');
    expect(formatDocumento('11222333000181')).toBe('11.222.333/0001-81');
  });
  it('máscara progressiva de CPF', () => {
    expect(maskDocumento('5299')).toBe('529.9');
    expect(maskDocumento('52998224725')).toBe('529.982.247-25');
  });
  it('máscara progressiva de CNPJ', () => {
    expect(maskDocumento('11222333000181')).toBe('11.222.333/0001-81');
  });
});

describe('statusLabel', () => {
  it('traduz status conhecidos e preserva desconhecidos', () => {
    expect(statusLabel('FATURADO')).toBe('Faturado');
    expect(statusLabel('VENCIDA')).toBe('Vencida');
    expect(statusLabel('XPTO')).toBe('XPTO');
  });
});
