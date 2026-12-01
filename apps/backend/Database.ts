import * as Cloudflare from '@alchemy.run/cloudflare';

export const Database = Cloudflare.D1.Database('BidroomDb', {
  migrations: `${import.meta.dirname}/migrations`,
});
