import { JoinAuctionError } from '@bidroom/contracts/modules/Auction/Errors';
import { AuctionId, AuctionView, BidderName } from '@bidroom/contracts/modules/Auction/Schemas';
import { Effect, Layer, Option, Schema } from 'effect';
import { Command, Component, Head, UiSchema, Validation } from 'effect/ui';

import {
  AppRpcClient,
  RequestError,
  requestErrorMessage,
  withRequestPolicy,
} from '../../AppRpcClient.ts';
import { GetAuction } from './Queries.ts';

const NameInput = Schema.Trim.pipe(Schema.decodeTo(BidderName));

export const JoinForm = Validation.make({
  name: {
    required: 'Enter your name',
    isEmpty: (value) => value.trim() === '',
    rules: [Validation.Rule.fromSchema(NameInput, 'Use at most 40 characters')],
  },
});

const decodeName = Schema.decodeOption(NameInput);

export const JoinAuctionFailure = Schema.Union([JoinAuctionError, RequestError]);
export type JoinAuctionFailure = typeof JoinAuctionFailure.Type;

export const joinAuctionErrorMessage = (error: JoinAuctionFailure) => {
  switch (error._tag) {
    case 'AuctionNotFound':
      return 'This auction no longer exists.';
    case 'HostCannotJoin':
      return 'You are hosting this auction, so you cannot bid in it.';
    case 'BidderNameTaken':
      return 'Someone in this auction already has that name.';
    default:
      return requestErrorMessage(error);
  }
};

export class JoinAuction extends Command.Service<JoinAuction>()('Auction/JoinAuction', {
  args: { auctionId: AuctionId, name: BidderName },
  success: AuctionView,
  error: JoinAuctionFailure,
  writes: (view, { auctionId }) => [GetAuction.set({ auctionId }, view)],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const client = yield* AppRpcClient;
      return ({ auctionId, name }) =>
        client['Auction.Join']({ auctionId, name }).pipe(withRequestPolicy);
    }),
  );
}

export const AuctionPageLayer = Layer.mergeAll(GetAuction.layer, JoinAuction.layer);

export const AuctionPageMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  SubmittedJoin: {},
  SucceededJoin: {},
  FailedJoin: { error: JoinAuctionFailure },
});

const Joining = UiSchema.TaggedEnum({
  Idle: {},
  Saving: {},
  Failed: { error: JoinAuctionFailure },
});
type Joining = typeof Joining.Type;

export const isJoining = (joining: Joining) => joining._tag === 'Saving';

const AuctionPageModel = Schema.Struct({ form: JoinForm.State, joining: Joining });

const joinAuction = (auctionId: AuctionId, name: string) =>
  JoinAuction.make({ auctionId, name }).pipe(
    Command.match({
      onSuccess: () => AuctionPageMessage.SucceededJoin(),
      onFailure: (error) => AuctionPageMessage.FailedJoin({ error }),
    }),
  );

export const AuctionPageLogic = Component.define({
  name: 'AuctionPage',
  props: Schema.Struct({ auctionId: AuctionId }),
  model: AuctionPageModel,
  message: AuctionPageMessage,
  queries: {
    auction: { query: GetAuction, args: ({ props }) => ({ auctionId: props.auctionId }) },
  },
  restore: (model) => (isJoining(model.joining) ? { ...model, joining: Joining.Idle() } : model),
}).logic({
  init: () => ({ form: JoinForm.init({ name: '' }), joining: Joining.Idle() }),
  update: {
    UpdatedName: ($, { value }) =>
      isJoining($.model.joining)
        ? $.model
        : $.evolve({
            form: (form) => JoinForm.change(form, 'name', value),
            joining: () => Joining.Idle(),
          }),
    SubmittedJoin: ($) => {
      if (isJoining($.model.joining)) {
        return $.model;
      }
      const form = JoinForm.submit($.model.form);
      return Option.match(
        JoinForm.validate(form).value.pipe(Option.flatMap(({ name }) => decodeName(name))),
        {
          onNone: () => $.evolve({ form: () => form }),
          onSome: (name) =>
            $.evolve({ form: () => form, joining: () => Joining.Saving() }).run(
              joinAuction($.props.auctionId, name),
            ),
        },
      );
    },
    SucceededJoin: ($) => $.evolve({ joining: () => Joining.Idle() }),
    FailedJoin: ($, { error }) => {
      if (!isJoining($.model.joining)) {
        return $.model;
      }
      return error._tag === 'BidderNameTaken'
        ? $.evolve({
            form: (form) =>
              JoinForm.reject(form, { name: ['Someone in this auction already has that name'] }),
            joining: () => Joining.Idle(),
          })
        : $.evolve({ joining: () => Joining.Failed({ error }) });
    },
  },
  head: () => [Head.title('Auction')],
});
