import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Canvas } from 'effect/ui/html';
import { HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { Confetti, confettiAt } from './Confetti.ts';

describe('Confetti', () => {
  it('throws every piece and fades them all out by the end', () => {
    assert.lengthOf(confettiAt(40, 0), 40);
    assert.isTrue(
      confettiAt(40, 3200).every((piece) => piece._tag === 'Group' && piece.opacity === 0),
    );
  });

  it.effect('clears the canvas once the pieces have fallen', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Confetti, { pieces: 40 });
      s.mediaQuery('(prefers-reduced-motion: reduce)', false)
        .expectMount(
          Canvas.Paint({
            width: 1000,
            height: 1000,
            pixelRatio: 'auto',
            listen: [],
            shapes: confettiAt(40, 0),
          }),
        )
        .frame(4000)
        .expect(Locator.tag('canvas'))
        .toBeAbsent();
      assert.lengthOf(s.subscriptions, 1);
    }),
  );

  it.effect('throws nothing for someone who prefers reduced motion', () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(Confetti, { pieces: 40 });
      s.mediaQuery('(prefers-reduced-motion: reduce)', true)
        .expect(Locator.tag('canvas'))
        .toBeAbsent();
      assert.lengthOf(s.subscriptions, 1);
    }),
  );
});
