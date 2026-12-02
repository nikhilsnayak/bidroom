import {
  AuctionForm,
  createAuctionErrorMessage,
  CreateAuctionPageLayer,
  CreateAuctionPageLogic,
  CreateAuctionPageMessage,
  isSubmitting,
} from '@bidroom/client-runtime/modules/Auction/CreateAuctionPageLogic';
import * as stylex from '@stylexjs/stylex';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Button, Form } from 'effect/ui/kit';

import { TextField } from '#components/TextField.ts';
import { button, field } from '#theme/controls.ts';
import { surface } from '#theme/surfaces.ts';
import { layout, space } from '#theme/tokens.stylex.ts';

export const CreateAuctionPage = Html.component(CreateAuctionPageLogic)
  .make({
    view: (h, model) => {
      const saving = isSubmitting(model.submission);
      const { fields } = AuctionForm.validate(model.form);
      return h.section.attrs(stylex.attrs(styles.page)).children(
        h.header
          .attrs(stylex.attrs(styles.intro))
          .children(
            h.h1.attrs(stylex.attrs(surface.title)).children('New auction'),
            h.p
              .attrs(stylex.attrs(surface.muted))
              .children("Set the terms, share the link, and start when everyone's in."),
          ),
        Form(h, {
          onEmit: () => CreateAuctionPageMessage.SubmittedForm(),
          view: (form) =>
            form
              .root(h.form)
              .attrs(stylex.attrs(surface.card, styles.form))
              .children(
                h.div.attrs(stylex.attrs(styles.wide)).children(
                  TextField(h, {
                    key: 'title',
                    label: 'Item',
                    state: fields.title,
                    readonly: saving,
                    placeholder: 'What are you auctioning?',
                    onUpdate: (value) =>
                      CreateAuctionPageMessage.UpdatedField({ field: 'title', value }),
                  }),
                ),
                TextField(h, {
                  key: 'startingPrice',
                  label: 'Starting price (₹)',
                  state: fields.startingPrice,
                  readonly: saving,
                  inputMode: 'numeric',
                  onUpdate: (value) =>
                    CreateAuctionPageMessage.UpdatedField({ field: 'startingPrice', value }),
                }),
                TextField(h, {
                  key: 'minimumRaise',
                  label: 'Minimum raise (₹)',
                  state: fields.minimumRaise,
                  readonly: saving,
                  inputMode: 'numeric',
                  onUpdate: (value) =>
                    CreateAuctionPageMessage.UpdatedField({ field: 'minimumRaise', value }),
                }),
                TextField(h, {
                  key: 'minutes',
                  label: 'Bidding time (minutes)',
                  state: fields.minutes,
                  readonly: saving,
                  inputMode: 'numeric',
                  onUpdate: (value) =>
                    CreateAuctionPageMessage.UpdatedField({ field: 'minutes', value }),
                }),
                h.div.attrs(stylex.attrs(styles.wide)).children(
                  Button(h, {
                    props: { type: 'submit', disabled: saving, focusableWhenDisabled: true },
                  })
                    .attrs(
                      stylex.attrs(
                        button.base,
                        button.primary,
                        button.large,
                        saving && button.disabled,
                      ),
                    )
                    .children(saving ? 'Creating…' : 'Create auction'),
                ),
              ),
        }),
        model.submission._tag === 'Failed' &&
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(field.error))
            .children(createAuctionErrorMessage(model.submission.error)),
      );
    },
  })
  .pipe(Component.provide(CreateAuctionPageLayer));

const styles = stylex.create({
  page: { display: 'grid', gap: space.lg, width: '100%', maxWidth: layout.column },
  intro: { display: 'grid', gap: space.xxs },
  form: {
    gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))',
    gap: space.md,
  },
  wide: { gridColumn: '1 / -1' },
});
