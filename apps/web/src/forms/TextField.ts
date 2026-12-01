import { Validation } from '@effect/ui';
import { Field, fieldValidationProps, Input } from '@effect/ui-kit';
import { Html } from '@effect/ui/html';
import * as stylex from '@stylexjs/stylex';

import { field } from '#internal/theme/controls.ts';
import { space } from '#internal/theme/tokens.stylex.ts';

export const TextField = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string;
    readonly label: string;
    readonly state: Validation.Field<string>;
    readonly readonly: boolean;
    readonly placeholder?: string;
    readonly inputMode?: 'numeric';
    readonly onUpdate: (value: string) => M;
  },
) => {
  const { state } = options;
  return Field(h, {
    key: options.key,
    props: fieldValidationProps(state),
    view: (control) =>
      control
        .root(h.div)
        .attrs(stylex.attrs(styles.field))
        .children(
          control.label(h.label).attrs(stylex.attrs(field.label)).children(options.label),
          Input(h, {
            element: control
              .control(h.input)
              .attr('autocomplete', 'off')
              .attr('inputmode', options.inputMode)
              .attr('placeholder', options.placeholder)
              .attr('readonly', options.readonly ? '' : undefined)
              .attrs(stylex.attrs(field.control, state._tag === 'Invalid' && field.invalid)),
            props: { value: state.value },
            onUpdate: ({ value }) => options.onUpdate(value),
          }),
          state._tag === 'Invalid' &&
            control.error(h.p)?.attrs(stylex.attrs(field.error)).children(state.errors[0]),
        ),
  });
};

const styles = stylex.create({
  field: { display: 'grid', gap: space.xxs, alignContent: 'start' },
});
