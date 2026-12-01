import { RoomId } from '@bidroom/contracts/modules/Room';
import { Route } from '@effect/ui';

export const AppRoute = Route.union({
  Home: Route.make('/'),
  Room: Route.make('/rooms/:roomId', { params: { roomId: RoomId } }),
  NotFound: Route.make('/*'),
});

export const homeUrl = AppRoute.print(AppRoute.Home());
