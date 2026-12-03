import { AuctionId } from '@bidroom/contracts/modules/Auction/Schemas';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Command, Component, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlHead } from 'effect/ui/html';
import { ToastProvider, Toaster, ToasterRelay } from 'effect/ui/kit';

import { AuctionPage } from '#modules/Auction/AuctionPage.ts';
import { CreateAuctionPage } from '#modules/Auction/CreateAuctionPage.ts';
import { animations } from '#theme/motion.ts';
import { colors, fonts, layout, radii, shadows, space, text } from '#theme/tokens.stylex.ts';

import { AppRoute } from './Routes.ts';

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  CreatedAuction: { auctionId: AuctionId },
});

const AppNavigation = Router.navigable(AppRoute);

export const App = Html.component({
  name: 'App',
  props: Schema.Struct({ route: AppRoute }),
  model: AppRoute,
  message: AppMessage,
})
  .make({
    init: ({ props }) => props.route,
    update: {
      ChangedRoute: (_, { route }) => route,
      CreatedAuction: ($, { auctionId }) =>
        $.run(AppNavigation.Auction.push({ params: { auctionId } }).pipe(Command.asNoop)),
    },
    subscriptions: ({ model }) => [
      Router.subscription(AppRoute, model, (route) => AppMessage.ChangedRoute({ route })),
    ],
    head: () => [Head.titleTemplate((title) => `${title} · Bidroom`), HtmlHead.lang('en')],
    view: (h, route) =>
      ToastProvider(h, {
        view: (toasts) =>
          h.div.attrs(stylex.attrs(styles.shell)).children(
            ToasterRelay(h, {}),
            h.header.attrs(stylex.attrs(styles.header)).children(
              h.a
                .attr('href', AppRoute.Home.href())
                .attrs(stylex.attrs(styles.brand))
                .children(
                  h.img
                    .attr('src', '/favicon.png')
                    .attr('alt', '')
                    .attrs(stylex.attrs(styles.mark)),
                  h.span.attrs(stylex.attrs(styles.wordmark)).children('Bidroom'),
                ),
            ),
            h.main.attrs(stylex.attrs(styles.main)).children(
              AppRoute.match(route, {
                Home: () =>
                  CreateAuctionPage(h, {
                    onEmit: {
                      CreatedAuction: ({ auctionId }) => AppMessage.CreatedAuction({ auctionId }),
                    },
                  }),
                Auction: ({ params }) =>
                  AuctionPage(h, { key: params.auctionId, props: { auctionId: params.auctionId } }),
                NotFound: () =>
                  h.section
                    .attrs(stylex.attrs(styles.page))
                    .children(
                      h.h1.attrs(stylex.attrs(styles.heading)).children('Page not found'),
                      h.a.attr('href', AppRoute.Home.href()).children('Back to Bidroom'),
                    ),
              }),
            ),
            toasts
              .viewport(h.div)
              .attrs(stylex.attrs(styles.toasts))
              .children(
                toasts.toasts.map((toast) =>
                  toasts
                    .root({ element: h.div, toast })
                    .attrs(
                      stylex.attrs(
                        styles.toast,
                        animations.enter,
                        toast.type === 'error' && styles.toastError,
                      ),
                    )
                    .children(
                      toasts.title({ element: h.span, toast }).children(toast.title),
                      toasts
                        .close({ element: h.button, toast })
                        .attr('aria-label', 'Dismiss')
                        .attrs(stylex.attrs(styles.toastClose))
                        .children('×'),
                    ),
                ),
              ),
          ),
      }),
  })
  .pipe(Component.provide(Toaster.layer));

const styles = stylex.create({
  shell: {
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    overflowY: 'auto',
    scrollbarGutter: 'stable',
    color: colors.ink,
    backgroundColor: colors.page,
    fontFamily: fonts.sans,
    fontSize: text.body,
    lineHeight: 1.5,
    WebkitFontSmoothing: 'antialiased',
  },
  header: {
    flexShrink: 0,
    width: '100%',
    maxWidth: layout.wide,
    marginInline: 'auto',
    paddingInline: space.md,
    paddingTop: space.lg,
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: space.xs,
    color: colors.ink,
    textDecorationLine: 'none',
    borderRadius: radii.control,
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
    fontWeight: 700,
    lineHeight: 1,
    letterSpacing: '-0.02em',
  },
  main: {
    display: 'flex',
    flexDirection: 'column',
    flex: '1 1 0',
    minHeight: 0,
    width: '100%',
    maxWidth: layout.wide,
    marginInline: 'auto',
    paddingInline: space.md,
    paddingTop: space.lg,
    paddingBottom: space.lg,
  },
  page: {
    display: 'grid',
    justifyItems: 'start',
    gap: space.sm,
  },
  heading: {
    fontSize: text.display,
    fontWeight: 650,
    letterSpacing: '-0.025em',
  },
  toasts: {
    position: 'fixed',
    inset: 'auto 0 0',
    width: 'auto',
    height: 'auto',
    margin: 0,
    paddingBlock: space.lg,
    overflow: 'visible',
    color: 'inherit',
    backgroundColor: 'transparent',
    borderWidth: 0,
    display: 'grid',
    justifyItems: 'center',
    gap: space.xs,
    paddingInline: space.md,
    pointerEvents: 'none',
    zIndex: 10,
  },
  toast: {
    display: 'flex',
    alignItems: 'center',
    gap: space.sm,
    paddingBlock: space.xs,
    paddingInlineStart: space.md,
    paddingInlineEnd: space.xxs,
    color: colors.page,
    backgroundColor: colors.ink,
    borderRadius: radii.control,
    boxShadow: shadows.float,
    fontSize: text.small,
    fontWeight: 500,
    pointerEvents: 'auto',
  },
  toastError: {
    backgroundColor: colors.danger,
  },
  toastClose: {
    display: 'grid',
    placeItems: 'center',
    width: '1.75rem',
    height: '1.75rem',
    color: 'inherit',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'color-mix(in srgb, currentColor 14%, transparent)',
    },
    borderWidth: 0,
    borderRadius: radii.pill,
    fontSize: text.lead,
    cursor: 'pointer',
  },
});
