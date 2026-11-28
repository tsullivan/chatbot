import { HandshakeFn, SendFn, utilFactory } from './utils';
import { Bot } from '../src/bot';

const bot = new Bot();
let handshake: HandshakeFn;
let send: SendFn;

describe('Keywords', () => {
  beforeAll(async () => {
    ({ handshake, send } = await utilFactory(bot));
  });

  test('should repeat', async () => {
    await handshake();
    const { body } = await send('repeat 450 💀');
    expect(body.message).toMatchSnapshot();
  });

  test('should help', async () => {
    await handshake();
    const { body } = await send('help');
    expect(body.message).toMatchSnapshot();
  });

  test('should say', async () => {
    await handshake();
    const { body } = await send('say mama say mama saw');
    expect(body.message).toMatchSnapshot();
  });

  test('should what', async () => {
    await handshake();
    const { body: body1 } = await send('say 🍍');
    expect(body1.message).toMatchSnapshot();

    const { body: body2 } = await send('what');
    expect(body2.message).toMatchSnapshot();
  });

  test('should tell Mario and Pokémon facts', async () => {
    await handshake();
    // the facts are mad-libbed at random, so check the prefix and that a fact follows
    for (const [message, prefix] of [
      ['mariofact 2', 'Here is Mario fact number 2:\n'],
      ['mariofact 11', 'Here is Mario fact number 11:\n'],
      ['pokemonfact 3', 'Here is Pokémon fact number 3:\n'],
    ]) {
      const { body } = await send(message);
      expect(body.message.startsWith(prefix)).toBe(true);
      expect(body.message.length).toBeGreaterThan(prefix.length + 20);
      expect(body.message).not.toContain('undefined');
    }

    for (const message of ['mariofact', 'pokemonfact']) {
      const { body } = await send(message);
      expect(body.message).toMatch(/^Here is (Mario|Pokémon) fact number \d+:\n\S/);
    }
  });

  test('should explain a keyword', async () => {
    await handshake();
    const { body } = await send('help mariofact');
    expect(body.message).toEqual('Type `mariofact`, or `mariofact <some number>`, and see what happens...');
  });

  test('should name', async () => {
    await handshake();

    // each step depends on the previous one, so await them in order
    for (const message of ['name', 'Mit', 'name', 'Tim' /* reset */]) {
      const { body } = await send(message);
      expect(body.message).toMatchSnapshot();
    }
  });
});
