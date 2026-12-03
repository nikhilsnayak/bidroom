import { Context } from 'effect';

export class WebOrigin extends Context.Service<WebOrigin, string>()(
  '@sellmylot/backend/WebOrigin',
) {}
