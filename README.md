# Beep Beep Beep

A query-and-response chat bot with keyword commands (`help`, `joke`, `mariofact`, `pokemonfact`, `roll`, `say`, ...) and text adventure games (`play adventure`, `play batman`, `play escape_jail`, ...).

It runs entirely in the browser: there is no server, so any static host works.

## Using the bot

Type `help` to see every keyword the bot understands, with a short description of each, or `help <keyword>` (for example, `help roll`) for details on one of them. To start a game, type `play` followed by the game's name, such as `play hiking`. Inside a game, type `HELP` at any time to see what you can do where you are and which commands work anywhere in the game, such as `ITEMS` and `QUIT`. Typing something a game doesn't recognize costs 2 points and shows the same help.

The chat is read out loud using the browser's English speech-synthesis voices: the bot's replies in one voice and your messages in another. Type `mute` or `unmute` to turn it off or on, and `voice` to see which voices read your messages and the bot's replies. Type `voices` (or `voices en-GB` for one region) to list them, then click a command in the list to pick one and hear a sample. You can also type `set_voice bot <number or name>` for the bot's replies, or `set_voice me <number or name>` for your own messages. `reset_voices` goes back to the defaults. These settings are remembered in your browser. Browsers don't allow speech until you've interacted with the page, so the first greeting is usually silent.

Type `timer 10s brush your teeth` and the bot says "brush your teeth" 10 seconds later, on screen and out loud. Use `s` for seconds or `m` for minutes, up to 60 minutes and 5 timers at once. `timers` lists them and `timer cancel` stops them. Timers don't survive a page reload.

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
- `src/client/speech.ts` reads the chat aloud and handles the speech commands in the page, so they never reach the bot. Its settings are saved in `localStorage` under `chatbot_speech`.
- `src/client/timers.ts` handles the timer commands in the page, since the bot itself only ever answers a message.
- `src/client/main.ts` is the entry point for the page (`index.html`), and `src/client/chat_view.ts` is the chat UI.
- The bot itself (`src/bot`, `src/games`, `src/keywords`) has no browser- or server-specific code, and the tests in `test/` drive it through `ChatClient`.
