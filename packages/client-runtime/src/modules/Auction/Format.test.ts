import { assert, describe, it } from '@effect/vitest';
import { Duration } from 'effect';

import { formatClock, formatDuration, formatRupees } from './Format.ts';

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

describe('formatDuration', () => {
  it('names each whole unit instead of a fraction', () => {
    assert.strictEqual(formatDuration(Duration.minutes(5)), '5 min');
    assert.strictEqual(formatDuration(Duration.seconds(90)), '1 min 30 s');
    assert.strictEqual(formatDuration(Duration.hours(24)), '24 h');
  });
});
