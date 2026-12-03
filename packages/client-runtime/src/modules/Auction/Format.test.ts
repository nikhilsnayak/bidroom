import { assert, describe, it } from '@effect/vitest';
import { Duration } from 'effect';

import { formatClock, formatRupees } from './Format.ts';

describe('formatRupees', () => {
  it('groups rupees in lakhs', () => {
    assert.strictEqual(formatRupees(150000), '₹1,50,000');
  });
});

describe('formatClock', () => {
  it('rounds up to whole seconds as minutes and seconds', () => {
    assert.strictEqual(formatClock(Duration.seconds(65)), '1:05');
    assert.strictEqual(formatClock(Duration.millis(9100)), '0:10');
    assert.strictEqual(formatClock(Duration.zero), '0:00');
  });
});
