import { Effect, Predicate } from 'effect';
import { type ClusterError } from 'effect/cluster';

type DeliveryFailure =
  | ClusterError.MailboxFull
  | ClusterError.AlreadyProcessingMessage
  | ClusterError.PersistenceError
  | ClusterError.EntityNotAssignedToRunner;

const deliveryFailureTags = [
  'MailboxFull',
  'AlreadyProcessingMessage',
  'PersistenceError',
  'EntityNotAssignedToRunner',
] as const;

const isDeliveryFailure = <E>(error: E): error is Extract<E, DeliveryFailure> =>
  deliveryFailureTags.some((tag) => Predicate.isTagged(error, tag));

export const dieOnDeliveryFailure = (operation: string) =>
  function dieOnFailure<A, E, R>(
    effect: Effect.Effect<A, E, R>,
  ): Effect.Effect<A, Exclude<E, Extract<E, DeliveryFailure>>, R> {
    return effect.pipe(
      Effect.catchIf(
        isDeliveryFailure,
        (error) => Effect.die(new Error(`Delivery failure in ${operation}: ${error._tag}.`)),
        Effect.fail,
      ),
    );
  };
