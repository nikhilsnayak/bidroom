import { Router } from '@effect/ui';
import { DevTools } from '@effect/ui-devtools';
import { BrowserHost, BrowserRouter } from '@effect/ui/html';
import { Effect, Layer } from 'effect';

import { App } from './App.ts';
import { AppRoute } from './Routes.ts';

import './Global.css';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Missing app element');
}
const Main = BrowserHost.mount(App, Router.props(AppRoute), root).pipe(
  Layer.provide(BrowserRouter.layer({ routes: AppRoute })),
  Layer.provide(import.meta.env.DEV ? DevTools.layer({ position: 'BottomRight' }) : Layer.empty),
);

Layer.launch(Main).pipe(Effect.runFork);
