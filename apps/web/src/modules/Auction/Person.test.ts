import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Person } from './Person.ts';

describe('Person', () => {
  it.effect('marks you', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Person, { name: 'Asha', me: true });
      s.expect(Locator.text('Asha')).toExist().expect(Locator.text('You')).toExist();
    }),
  );

  it.effect('names everyone else', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Person, { name: 'Ravi', me: false });
      s.expect(Locator.text('Ravi')).toExist().expect(Locator.text('You')).toBeAbsent();
    }),
  );
});
