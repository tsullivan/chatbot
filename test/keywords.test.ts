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

  test('should name', async () => {
    await handshake();

    // each step depends on the previous one, so await them in order
    for (const message of ['name', 'Mit', 'name', 'Tim' /* reset */]) {
      const { body } = await send(message);
      expect(body.message).toMatchSnapshot();
    }
  });
});
