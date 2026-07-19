import { formatCents } from '../format';

describe('formatCents', () => {
  it('formats small positive amount', () => {
    expect(formatCents(10)).toBe('$0.10');
  });

  it('formats larger positive amount', () => {
    expect(formatCents(250)).toBe('$2.50');
  });

  it('formats zero', () => {
    expect(formatCents(0)).toBe('$0.00');
  });

  it('formats negative amount', () => {
    expect(formatCents(-250)).toBe('-$2.50');
  });

  it('formats large negative amount', () => {
    expect(formatCents(-5000)).toBe('-$50.00');
  });

  it('formats one cent', () => {
    expect(formatCents(1)).toBe('$0.01');
  });

  it('formats negative one cent', () => {
    expect(formatCents(-1)).toBe('-$0.01');
  });
});
