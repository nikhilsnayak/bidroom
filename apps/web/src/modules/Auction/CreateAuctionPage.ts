import {
  AuctionForm,
  createAuctionErrorMessage,
  CreateAuctionPageLayer,
  CreateAuctionPageLogic,
  CreateAuctionPageMessage,
  isCreating,
} from '@sellmylot/client-runtime/modules/Auction/CreateAuctionPageLogic';
import * as stylex from '@stylexjs/stylex';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Button, Field, fieldValidationProps, Form, Input } from 'effect/ui/kit';

import { button, field } from '#theme/controls.ts';
import { surface } from '#theme/surfaces.ts';
import { layout, space } from '#theme/tokens.stylex.ts';

export const CreateAuctionPage = Html.component(CreateAuctionPageLogic)
  .make({
    view: (h, model) => {
      const creating = isCreating(model.submission);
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
          onEmit: () => CreateAuctionPageMessage.RequestedCreate(),
          view: (form) =>
            form
              .root(h.form)
              .attrs(stylex.attrs(surface.card, styles.form))
              .children(
                ...(
                  [
                    {
                      name: 'title',
                      label: 'Item',
                      placeholder: 'What are you auctioning?',
                      inputMode: undefined,
                      wide: true,
                    },
                    {
                      name: 'startingPrice',
                      label: 'Starting price (₹)',
                      placeholder: undefined,
                      inputMode: 'numeric',
                      wide: false,
                    },
                    {
                      name: 'minimumRaise',
                      label: 'Minimum raise (₹)',
                      placeholder: undefined,
                      inputMode: 'numeric',
                      wide: false,
                    },
                    {
                      name: 'minutes',
                      label: 'Bidding time (minutes)',
                      placeholder: undefined,
                      inputMode: 'numeric',
                      wide: false,
                    },
                  ] as const
                ).map(({ name, label, placeholder, inputMode, wide }) => {
                  const state = fields[name];
                  return Field(h, {
                    key: name,
                    props: fieldValidationProps(state),
                    view: (control) =>
                      control
                        .root(h.div)
                        .attrs(stylex.attrs(field.root, wide && styles.wide))
                        .children(
                          control.label(h.label).attrs(stylex.attrs(field.label)).children(label),
                          Input(h, {
                            element: control
                              .control(h.input)
                              .attr('autocomplete', 'off')
                              .attr('inputmode', inputMode)
                              .attr('placeholder', placeholder)
                              .attr('readonly', creating ? '' : undefined)
                              .attrs(
                                stylex.attrs(
                                  field.control,
                                  state._tag === 'Invalid' && field.invalid,
                                ),
                              ),
                            props: { value: state.value },
                            onUpdate: ({ value }) =>
                              CreateAuctionPageMessage.UpdatedField({ field: name, value }),
                          }),
                          state._tag === 'Invalid' &&
                            control
                              .error(h.p)
                              ?.attrs(stylex.attrs(field.error))
                              .children(state.errors[0]),
                        ),
                  });
                }),
                h.div.attrs(stylex.attrs(styles.wide)).children(
                  Button(h, {
                    props: { type: 'submit', disabled: creating, focusableWhenDisabled: true },
                  })
                    .attrs(
                      stylex.attrs(
                        button.base,
                        button.primary,
                        button.large,
                        creating && button.disabled,
                      ),
                    )
                    .children(creating ? 'Creating…' : 'Create auction'),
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
