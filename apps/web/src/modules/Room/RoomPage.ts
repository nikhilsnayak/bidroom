import { requestErrorMessage } from '@bidroom/client-runtime/AppRpcClient';
import {
  isJoining,
  JoinForm,
  joinRoomErrorMessage,
  RoomPageLogic,
  RoomPageMessage,
} from '@bidroom/client-runtime/modules/Room';
import { BidderId, RoomView } from '@bidroom/contracts/modules/Room';
import { Button, Form } from '@effect/ui-kit';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';
import { Duration } from 'effect';
import { AsyncResult } from 'effect/reactivity';

import { TextField } from '#internal/forms/TextField.ts';
import { button, field } from '#internal/theme/controls.ts';
import { colors, space, text } from '#internal/theme/tokens.stylex.ts';

const isMe = (view: RoomView, bidderId: BidderId) =>
  view.role._tag === 'Bidder' && view.role.bidderId === bidderId;

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

export const RoomPage = Html.component(RoomPageLogic).make({
  view: (h, model) => {
    const joinSection = () => {
      const joining = isJoining(model.joining);
      return h.div.attrs(stylex.attrs(styles.section)).children(
        Form(h, {
          onEmit: () => RoomPageMessage.SubmittedJoin(),
          view: (form) =>
            form
              .root(h.form)
              .attrs(stylex.attrs(styles.join))
              .children(
                TextField(h, {
                  key: 'name',
                  label: 'Your name',
                  state: JoinForm.validate(model.form).fields.name,
                  readonly: joining,
                  placeholder: 'How other bidders will see you',
                  onUpdate: (value) => RoomPageMessage.UpdatedName({ value }),
                }),
                Button(h, {
                  props: { type: 'submit', disabled: joining, focusableWhenDisabled: true },
                })
                  .attrs(
                    stylex.attrs(
                      button.base,
                      button.primary,
                      styles.submit,
                      joining && button.disabled,
                    ),
                  )
                  .children(joining ? 'Joining…' : 'Join room'),
              ),
        }),
        model.joining._tag === 'Failed' &&
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(field.error))
            .children(joinRoomErrorMessage(model.joining.error)),
      );
    };

    const roleSection = (view: RoomView) => {
      switch (view.role._tag) {
        case 'Host':
          return h.p
            .attrs(stylex.attrs(styles.note))
            .children('You are hosting. Share this page’s link with bidders.');
        case 'Guest':
          return joinSection();
        case 'Bidder':
          return h.p
            .attrs(stylex.attrs(styles.note))
            .children('You have joined. Bidding opens when the host starts the auction.');
      }
    };

    const roomView = (view: RoomView) =>
      h.div
        .attrs(stylex.attrs(styles.page))
        .children(
          h.p.attrs(stylex.attrs(styles.note)).children('Waiting room'),
          h.h1.attrs(stylex.attrs(styles.heading)).children(view.title),
          h.dl
            .attrs(stylex.attrs(styles.terms))
            .children(
              h.dt.children('Starting price'),
              h.dd.children(rupees(view.terms.startingPrice)),
              h.dt.children('Minimum raise'),
              h.dd.children(rupees(view.terms.minimumRaise)),
              h.dt.children('Bidding time'),
              h.dd.children(`${Duration.toMinutes(view.terms.duration)} min`),
            ),
          roleSection(view),
          h.h2.attrs(stylex.attrs(styles.subheading)).children(`Bidders (${view.bidders.length})`),
          view.bidders.length === 0
            ? h.p.attrs(stylex.attrs(styles.note)).children('No one has joined yet.')
            : h.ul.children(
                ...view.bidders.map((bidder) =>
                  h.li
                    .key(String(bidder.id))
                    .children(isMe(view, bidder.id) ? `${bidder.name} (you)` : bidder.name),
                ),
              ),
        );

    return h.section.attrs(stylex.attrs(styles.page)).children(
      AsyncResult.matchWithError(h.queries.room, {
        onInitial: () =>
          h.p.attr('role', 'status').attrs(stylex.attrs(styles.note)).children('Loading room…'),
        onError: (error) =>
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(styles.failure))
            .children(
              error._tag === 'RoomNotFound'
                ? 'This room does not exist.'
                : requestErrorMessage(error),
            ),
        onDefect: () =>
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(styles.failure))
            .children("This room couldn't be loaded."),
        onSuccess: ({ value }) => roomView(value),
      }),
    );
  },
});

const styles = stylex.create({
  page: { display: 'grid', gap: space.md },
  section: { display: 'grid', gap: space.xs },
  heading: { fontSize: text.display, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em' },
  subheading: { fontSize: text.lead, fontWeight: 800 },
  terms: {
    display: 'grid',
    gridTemplateColumns: 'auto 1fr',
    columnGap: space.md,
    rowGap: space.xxs,
  },
  join: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'start',
    columnGap: space.sm,
  },
  submit: { marginTop: '1.4rem' },
  note: { fontSize: text.small, color: colors.muted },
  failure: { color: colors.danger },
});
