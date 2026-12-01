import { requestErrorMessage } from '@bidroom/client-runtime/AppRpcClient';
import { CreateRoomLogic, CreateRoomMessage } from '@bidroom/client-runtime/modules/Room';
import { Button, Field, Form, Input } from '@effect/ui-kit';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';

import { button, field } from '#internal/theme/controls.ts';
import { space, text } from '#internal/theme/tokens.stylex.ts';

export const CreateRoomPage = Html.component(CreateRoomLogic).make({
  view: (h, model) => {
    const saving = model.submission._tag === 'Saving';
    return h.section.attrs(stylex.attrs(styles.page)).children(
      h.h1.attrs(stylex.attrs(styles.heading)).children('New room'),
      Form(h, {
        onEmit: () => CreateRoomMessage.SubmittedForm(),
        view: (form) =>
          form
            .root(h.form)
            .attrs(stylex.attrs(styles.form))
            .children(
              Field(h, {
                view: (titleField) =>
                  titleField
                    .root(h.div)
                    .attrs(stylex.attrs(styles.field))
                    .children(
                      titleField.label(h.label).attrs(stylex.attrs(field.label)).children('Item'),
                      Input(h, {
                        element: titleField
                          .control(h.input)
                          .attr('autocomplete', 'off')
                          .attr('placeholder', 'What are you auctioning?')
                          .attr('readonly', saving ? '' : undefined)
                          .attrs(stylex.attrs(field.control)),
                        props: { value: model.title },
                        onUpdate: ({ value }) => CreateRoomMessage.UpdatedTitle({ value }),
                      }),
                    ),
              }),
              Button(h, {
                props: { type: 'submit', disabled: saving, focusableWhenDisabled: true },
              })
                .attrs(
                  stylex.attrs(
                    button.base,
                    button.primary,
                    styles.submit,
                    saving && button.disabled,
                  ),
                )
                .children(saving ? 'Creating…' : 'Create room'),
            ),
      }),
      model.submission._tag === 'Failed' &&
        h.p
          .attr('role', 'alert')
          .attrs(stylex.attrs(field.error))
          .children(requestErrorMessage(model.submission.error)),
    );
  },
});

const styles = stylex.create({
  page: { display: 'grid', gap: space.lg },
  heading: { fontSize: text.display, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em' },
  form: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'start',
    columnGap: space.sm,
  },
  field: { display: 'grid', gap: space.xxs },
  submit: { marginTop: '1.4rem' },
});
