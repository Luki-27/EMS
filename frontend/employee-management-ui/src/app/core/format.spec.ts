import { BusinessTimePipe, DurationPipe, InitialsPipe, toIsoDate } from './format';

describe('DurationPipe', () => {
  const pipe = new DurationPipe();
  it('formats minutes as hours and minutes', () => expect(pipe.transform(510)).toBe('8h 30m'));
  it('pads minutes', () => expect(pipe.transform(125)).toBe('2h 05m'));
  it('shows a dash when there is no value', () => expect(pipe.transform(null)).toBe('—'));
});

describe('BusinessTimePipe', () => {
  it('renders in the business time zone, not the browser zone', () => {
    // 06:00 UTC is 08:00 in Cairo (UTC+2 in winter)
    expect(new BusinessTimePipe().transform('2026-01-15T06:00:00Z', 'Africa/Cairo')).toBe('08:00');
  });
});

describe('toIsoDate', () => {
  it('uses local calendar fields with zero padding', () => expect(toIsoDate(new Date(2026, 2, 5))).toBe('2026-03-05'));
});

describe('InitialsPipe', () => {
  const pipe = new InitialsPipe();
  it('takes the first letter of the first and last words', () => expect(pipe.transform('sara bint hassan')).toBe('SH'));
  it('handles a single name', () => expect(pipe.transform('Cher')).toBe('C'));
  it('falls back for an empty value', () => expect(pipe.transform('  ')).toBe('?'));
});
