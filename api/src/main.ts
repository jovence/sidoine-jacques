import { Logger } from '@nestjs/common';
import { createApp } from './app.js';
import { readConfig } from './config.js';

try {
  const config = readConfig();
  const app = await createApp(config);
  await app.listen(config.port, '0.0.0.0');
  new Logger('Api').log(`listening on ${config.port} for ${config.publicOrigin}`);
} catch (e) {
  console.error(`the API did not start: ${(e as Error).message}`);
  process.exit(1);
}
