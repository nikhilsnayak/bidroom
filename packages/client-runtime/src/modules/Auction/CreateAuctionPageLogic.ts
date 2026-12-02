import { AuctionIdTaken } from '@bidroom/contracts/modules/Auction/Errors';
import {
  AuctionId,
  AuctionTerms,
  AuctionTitle,
  AuctionView,
  Rupees,
} from '@bidroom/contracts/modules/Auction/Schemas';
import { Duration, Effect, Option, Schema } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { Command, Component, Head, UiSchema, Validation } from 'effect/ui';

import { encodeBase64Url } from '#lib/Base64Url.ts';

import {
  AppRpcClient,
  RequestError,
  requestErrorMessage,
  withRequestPolicy,
} from '../../AppRpcClient.ts';
import { GetAuction } from './Queries.ts';

const TitleInput = Schema.Trim.pipe(Schema.decodeTo(AuctionTitle));
const RupeesInput = Schema.FiniteFromString.pipe(Schema.decodeTo(Rupees));
const MinutesInput = Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThan(0));

const TermsInput = Schema.Struct({
  title: TitleInput,
  startingPrice: RupeesInput,
  minimumRaise: RupeesInput,
  minutes: MinutesInput,
});

export const AuctionForm = Validation.make({
  title: {
    required: 'Name the item',
    isEmpty: (value) => value.trim() === '',
    rules: [Validation.Rule.fromSchema(TitleInput, 'Use at most 80 characters')],
  },
  startingPrice: {
    required: 'Enter a starting price',
    rules: [Validation.Rule.fromSchema(RupeesInput, 'Enter whole rupees above zero')],
  },
  minimumRaise: {
    required: 'Enter a minimum raise',
    rules: [Validation.Rule.fromSchema(RupeesInput, 'Enter whole rupees above zero')],
  },
  minutes: {
    required: 'Enter how long bidding stays open',
    rules: [Validation.Rule.fromSchema(MinutesInput, 'Enter whole minutes above zero')],
  },
});

const decodeTerms = Schema.decodeOption(TermsInput);

const newAuctionFrom = (form: typeof AuctionForm.State.Type) =>
  AuctionForm.validate(form).value.pipe(
    Option.flatMap(decodeTerms),
    Option.map(({ title, startingPrice, minimumRaise, minutes }) => ({
      title,
      terms: { startingPrice, minimumRaise, duration: Duration.minutes(minutes) },
    })),
  );

export const CreateAuctionFailure = Schema.Union([AuctionIdTaken, RequestError]);
export type CreateAuctionFailure = typeof CreateAuctionFailure.Type;

export const createAuctionErrorMessage = (error: CreateAuctionFailure) =>
  error._tag === 'AuctionIdTaken'
    ? "Couldn't create the auction. Try again."
    : requestErrorMessage(error);

export class CreateAuction extends Command.Service<CreateAuction>()('Auction/CreateAuction', {
  args: { title: AuctionTitle, terms: AuctionTerms },
  success: AuctionView,
  error: CreateAuctionFailure,
  writes: (view) => [GetAuction.set({ auctionId: view.auctionId }, view)],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      const random = yield* SecureRandom.SecureRandom;
      return Effect.fnUntraced(function* ({ title, terms }) {
        const bytes = yield* random.randomBytes(16);
        const auctionId = AuctionId.make(encodeBase64Url(bytes));
        return yield* client['Auction.Create']({ auctionId, title, terms }).pipe(withRequestPolicy);
      });
    }),
  );
}

export const CreateAuctionPageLayer = CreateAuction.layer;

export const CreateAuctionPageMessage = UiSchema.TaggedEnum({
  UpdatedField: {
    field: Schema.Literals(['title', 'startingPrice', 'minimumRaise', 'minutes']),
    value: Schema.String,
  },
  SubmittedForm: {},
  SucceededCreateAuction: { auctionId: AuctionId },
  FailedCreateAuction: { error: CreateAuctionFailure },
});

export const CreateAuctionPageEvents = UiSchema.TaggedEnum({
  CreatedAuction: { auctionId: AuctionId },
});

const Submission = UiSchema.TaggedEnum({
  Idle: {},
  Saving: {},
  Failed: { error: CreateAuctionFailure },
});
type Submission = typeof Submission.Type;

export const isSubmitting = (submission: Submission) => submission._tag === 'Saving';

const CreateAuctionPageModel = Schema.Struct({ form: AuctionForm.State, submission: Submission });

const createAuction = (auction: { readonly title: string; readonly terms: AuctionTerms }) =>
  CreateAuction.make(auction).pipe(
    Command.match({
      onSuccess: ({ auctionId }) => CreateAuctionPageMessage.SucceededCreateAuction({ auctionId }),
      onFailure: (error) => CreateAuctionPageMessage.FailedCreateAuction({ error }),
    }),
  );

export const CreateAuctionPageLogic = Component.define({
  name: 'CreateAuctionPage',
  model: CreateAuctionPageModel,
  message: CreateAuctionPageMessage,
  events: CreateAuctionPageEvents,
  restore: (model) =>
    isSubmitting(model.submission) ? { ...model, submission: Submission.Idle() } : model,
}).logic({
  init: () => ({
    form: AuctionForm.init({ title: '', startingPrice: '', minimumRaise: '10', minutes: '5' }),
    submission: Submission.Idle(),
  }),
  update: {
    UpdatedField: ($, { field, value }) =>
      isSubmitting($.model.submission)
        ? $.model
        : $.evolve({
            form: (form) => AuctionForm.change(form, field, value),
            submission: () => Submission.Idle(),
          }),
    SubmittedForm: ($) => {
      if (isSubmitting($.model.submission)) {
        return $.model;
      }
      const form = AuctionForm.submit($.model.form);
      return Option.match(newAuctionFrom(form), {
        onNone: () => $.evolve({ form: () => form }),
        onSome: (auction) =>
          $.evolve({ form: () => form, submission: () => Submission.Saving() }).run(
            createAuction(auction),
          ),
      });
    },
    SucceededCreateAuction: ($, { auctionId }) =>
      $.emit(CreateAuctionPageEvents.CreatedAuction({ auctionId })),
    FailedCreateAuction: ($, { error }) =>
      isSubmitting($.model.submission)
        ? $.evolve({ submission: () => Submission.Failed({ error }) })
        : $.model,
  },
  head: () => [Head.title('New auction')],
});
