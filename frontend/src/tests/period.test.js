import { describe, expect, it } from 'vitest';
import { formatVariacao, previousRange, rangeForDays, sumField, variacaoPercentual } from '../utils/period.js';

describe('period', () => {
  const hoje = new Date(2026, 11, 8); // 08/12/2026

  it('rangeForDays monta o intervalo inclusivo', () => {
    expect(rangeForDays(7, hoje)).toEqual({ de: '2026-12-02', ate: '2026-12-08' });
    expect(rangeForDays(30, hoje)).toEqual({ de: '2026-11-09', ate: '2026-12-08' });
    expect(rangeForDays(1, hoje)).toEqual({ de: '2026-12-08', ate: '2026-12-08' });
  });

  it('previousRange devolve o intervalo anterior de mesma duração', () => {
    expect(previousRange({ de: '2026-12-02', ate: '2026-12-08' })).toEqual({ de: '2026-11-25', ate: '2026-12-01' });
  });

  it('variacaoPercentual calcula alta, queda e casos inválidos', () => {
    expect(variacaoPercentual(150, 100)).toBe(50);
    expect(variacaoPercentual(80, 100)).toBe(-20);
    expect(variacaoPercentual(100, 0)).toBeNull();
    expect(variacaoPercentual('x', 100)).toBeNull();
  });

  it('formatVariacao formata com sinal e vírgula', () => {
    expect(formatVariacao(12.5)).toBe('+12,5%');
    expect(formatVariacao(-3)).toBe('-3,0%');
    expect(formatVariacao(0)).toBe('0,0%');
    expect(formatVariacao(null)).toBe('—');
  });

  it('sumField soma ignorando valores inválidos', () => {
    expect(sumField([{ v: 10 }, { v: '5' }, { v: null }, {}], 'v')).toBe(15);
    expect(sumField(null, 'v')).toBe(0);
  });
});
