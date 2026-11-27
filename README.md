# Beep Beep Beep

A query-and-response chat bot with keyword commands (`help`, `joke`, `roll`, `say`, ...) and text adventure games (`play adventure`, `play batman`, `play escape_jail`, ...).

It runs entirely in the browser: there is no server, so any static host works.

## Develop

Requires Node 24 (see `.nvmrc`) and yarn 1.

```sh
yarn install
yarn dev        # local dev server with hot reload
yarn test       # lint + jest
```

## Build and host

```sh
yarn build      # type-checks, then writes the static site to dist/
yarn preview    # optional: serve dist/ locally to check it
```

Upload the contents of `dist/` to any static host, such as GitHub Pages, Netlify, Cloudflare Pages or an S3 bucket. Asset paths are relative, so it works from a subfolder (e.g. `https://example.com/chatbot/`) as well as a site root.

## How it works

- `src/client/chat_client.ts` runs the bot in the page. Each visitor's name, scores and message history are saved in `localStorage` (key `chatbot_session`) for 24 hours after the last message. A game in progress restarts if the page is reloaded.
- `src/client/main.ts` is the entry point for the page (`index.html`), and `src/client/chat_view.ts` is the chat UI.
- The bot itself (`src/bot`, `src/games`, `src/keywords`) has no browser- or server-specific code, and the tests in `test/` drive it through `ChatClient`.
