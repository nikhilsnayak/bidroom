import { RoomId } from '@bidroom/contracts/modules/Room';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Command, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlHead } from 'effect/ui/html';

import { CreateRoomPage } from '#modules/Room/CreateRoomPage.ts';
import { RoomPage } from '#modules/Room/RoomPage.ts';

import { AppRoute } from './Routes.ts';
import { colors, fonts, layout, radii, space, text } from './theme/tokens.stylex.ts';

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  CreatedRoom: { roomId: RoomId },
});

const AppNavigation = Router.navigable(AppRoute);

export const App = Html.component({
  name: 'App',
  props: Schema.Struct({ route: AppRoute }),
  model: AppRoute,
  message: AppMessage,
}).make({
  init: ({ props }) => props.route,
  update: {
    ChangedRoute: (_, { route }) => route,
    CreatedRoom: ($, { roomId }) =>
      $.run(AppNavigation.Room.push({ params: { roomId } }).pipe(Command.asNoop)),
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model, (route) => AppMessage.ChangedRoute({ route })),
  ],
  head: () => [Head.titleTemplate((title) => `${title} · Bidroom`), HtmlHead.lang('en')],
  view: (h, route) =>
    h.div.attrs(stylex.attrs(styles.shell)).children(
      h.header.attrs(stylex.attrs(styles.header)).children(
        h.a
          .attr('href', AppRoute.Home.href())
          .attrs(stylex.attrs(styles.brand))
          .children(
            h.img.attr('src', '/favicon.png').attr('alt', '').attrs(stylex.attrs(styles.mark)),
            h.span.attrs(stylex.attrs(styles.wordmark)).children('Bidroom'),
          ),
      ),
      h.main.attrs(stylex.attrs(styles.main)).children(
        AppRoute.match(route, {
          Home: () =>
            CreateRoomPage(h, {
              onEmit: { CreatedRoom: ({ roomId }) => AppMessage.CreatedRoom({ roomId }) },
            }),
          Room: ({ params }) =>
            RoomPage(h, { key: params.roomId, props: { roomId: params.roomId } }),
          NotFound: () =>
            h.section
              .attrs(stylex.attrs(styles.page))
              .children(
                h.h1.attrs(stylex.attrs(styles.heading)).children('Page not found'),
                h.a.attr('href', AppRoute.Home.href()).children('Back to Bidroom'),
              ),
        }),
      ),
    ),
});

const styles = stylex.create({
  shell: {
    minHeight: '100vh',
    color: colors.ink,
    backgroundColor: colors.page,
    fontFamily: fonts.sans,
    lineHeight: 1.5,
  },
  header: {
    maxWidth: layout.column,
    marginInline: 'auto',
    paddingInline: space.md,
    paddingTop: space.lg,
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: space.xxs,
    color: colors.ink,
    textDecorationLine: 'none',
  },
  mark: {
    width: '1.5rem',
    height: '1.5rem',
    alignSelf: 'center',
    marginInlineEnd: space.xxs,
    borderRadius: radii.control,
  },
  wordmark: {
    fontSize: text.lead,
    fontWeight: 800,
    letterSpacing: '-0.02em',
  },
  main: {
    maxWidth: layout.column,
    marginInline: 'auto',
    paddingInline: space.md,
    paddingTop: space.xl,
    paddingBottom: space.xxl,
  },
  page: {
    display: 'grid',
    justifyItems: 'start',
    gap: space.sm,
  },
  heading: {
    fontSize: text.display,
    fontWeight: 800,
    lineHeight: 1,
    letterSpacing: '-0.04em',
  },
});
