import {
  isJoinLocked,
  joinAuctionErrorMessage,
  JoinForm,
  JoinSectionLayer,
  JoinSectionLogic,
  JoinSectionMessage,
} from '@sellmylot/client-runtime/modules/Auction/JoinSectionLogic';
import * as stylex from '@stylexjs/stylex';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Button, Field, fieldValidationProps, Form, Input } from 'effect/ui/kit';

import { button, field } from '#theme/controls.ts';
import { surface } from '#theme/surfaces.ts';
import { space } from '#theme/tokens.stylex.ts';

export const JoinSection = Html.component(JoinSectionLogic)
  .make({
    view: (h, model) => {
      const joining = isJoinLocked(model.joining);
      const name = JoinForm.validate(model.form).fields.name;
      return h.section.attrs(stylex.attrs(surface.card)).children(
        h.div
          .attrs(stylex.attrs(styles.intro))
          .children(
            h.h2.attrs(stylex.attrs(surface.cardTitle)).children('Join to bid'),
            h.p
              .attrs(stylex.attrs(surface.muted))
              .children('Pick the name other bidders will see. You can watch without joining.'),
          ),
        Form(h, {
          onEmit: () => JoinSectionMessage.RequestedJoin(),
          view: (form) =>
            form
              .root(h.form)
              .attrs(stylex.attrs(styles.join))
              .children(
                Field(h, {
                  props: fieldValidationProps(name),
                  view: (control) =>
                    control
                      .root(h.div)
                      .attrs(stylex.attrs(field.root))
                      .children(
                        control
                          .label(h.label)
                          .attrs(stylex.attrs(field.label))
                          .children('Your name'),
                        Input(h, {
                          element: control
                            .control(h.input)
                            .attr('autocomplete', 'off')
                            .attr('placeholder', 'How other bidders see you')
                            .attr('readonly', joining ? '' : undefined)
                            .attrs(
                              stylex.attrs(field.control, name._tag === 'Invalid' && field.invalid),
                            ),
                          props: { value: name.value },
                          onUpdate: ({ value }) => JoinSectionMessage.UpdatedName({ value }),
                        }),
                        name._tag === 'Invalid' &&
                          control
                            .error(h.p)
                            ?.attrs(stylex.attrs(field.error))
                            .children(name.errors[0]),
                      ),
                }),
                Button(h, {
                  props: { type: 'submit', disabled: joining, focusableWhenDisabled: true },
                })
                  .attrs(stylex.attrs(button.base, button.primary, joining && button.disabled))
                  .children(joining ? 'Joining…' : 'Join auction'),
              ),
        }),
        model.joining._tag === 'Failed' &&
          h.p
            .attr('role', 'alert')
            .attrs(stylex.attrs(field.error))
            .children(joinAuctionErrorMessage(model.joining.error)),
      );
    },
  })
  .pipe(Component.provide(JoinSectionLayer));

const styles = stylex.create({
  intro: { display: 'grid', gap: space.xxs },
  join: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'end',
    gap: space.sm,
  },
});
