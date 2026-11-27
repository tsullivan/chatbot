import * as Rx from 'rxjs';
import * as express from 'express';
import { BOT_NAME, PORT } from '../constants';
import type { Bot, Chat } from '../bot';
import { initRoutes } from './routes';
import { initSession } from './session';
import { join } from 'path';

const VENDOR_FILES: Record<string, string> = {
  'bootstrap.min.css': 'bootstrap/dist/css/bootstrap.min.css',
  'jquery.min.js': 'jquery/dist/jquery.min.js',
  'jsrender.min.js': 'jsrender/jsrender.min.js',
  'markdown-it.min.js': 'markdown-it/dist/markdown-it.min.js',
};

/*
 * Exported for tests
 */
export async function getServer(
  bot: Bot,
  chats$: Rx.Subject<Chat>,
  errors$: Rx.Subject<Error>
): Promise<express.Application> {
  const app = express();

  const pubs = join(__dirname, '..', '..', 'public');
  app.use(express.static(pubs)); // home html page, static js

  // Front-end libraries are npm dependencies (so `yarn audit` covers them),
  // served from node_modules under /vendor
  const nodeModules = join(__dirname, '..', '..', 'node_modules');
  for (const [name, file] of Object.entries(VENDOR_FILES)) {
    const path = join(nodeModules, file);
    app.get(`/vendor/${name}`, (_req, res) => {
      res.sendFile(path);
    });
  }

  app.get('/', (_req, res) => {
    res.sendFile(join(pubs, 'index.html'));
  });

  initSession(bot, app);
  initRoutes(bot, app, chats$, errors$);

  return app;
}

export async function runServer(
  bot: Bot,
  chats$: Rx.Subject<Chat>,
  errors$: Rx.Subject<Error>
): Promise<void> {
  const app = await getServer(bot, chats$, errors$);
  const log = bot.getLogger(['web', 'server']);

  app.listen(PORT, () => {
    log.info(['listen'], `${BOT_NAME} listening on [:${PORT}]`);
  });
}
