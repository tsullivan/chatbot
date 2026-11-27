import { HandshakeFn, SendFn, utilFactory } from './utils';
import { Bot } from '../src/bot';

let handshake: HandshakeFn;
let send: SendFn;
const bot = new Bot();

describe('adventure', () => {
  beforeAll(async () => {
    ({ handshake, send } = await utilFactory(bot));
  });

  test('start', async () => {
    await handshake();

    const { body } = await send('play adventure');
    expect(body.message).toMatchSnapshot();
  });

  test('exit fail', async () => {
    const { body: exitFail } = await send('exit');
    expect(exitFail.message).toMatchSnapshot();
  });

  test('cave', async () => {
    const { body: caveLocation } = await send('cave');
    expect(caveLocation.message).toMatchSnapshot();
  });

  test('cave look', async () => {
    const { body: caveLook } = await send('look');
    expect(caveLook.message).toMatchSnapshot();
  });

  test('take_handle', async () => {
    const { body: takeHandle } = await send('take_handle');
    expect(takeHandle.message).toMatchSnapshot();
  });

  test('cave exit', async () => {
    const { body: startLocation } = await send('exit');
    expect(startLocation.message).toMatchSnapshot();
  });

  test('castle', async () => {
    const { body: castleLocation } = await send('castle');
    expect(castleLocation.message).toMatchSnapshot();
  });

  test('castle sleep fail', async () => {
    const { body: sleep1 } = await send('sleep');
    expect(sleep1.message).toMatchSnapshot();
  });

  test('use_window_handle', async () => {
    const { body: useHandle1 } = await send('use_window_handle');
    expect(useHandle1.message).toMatchSnapshot();
  });

  test('castle look 1', async () => {
    const { body: lookCastle } = await send('look');
    expect(lookCastle.message).toMatchSnapshot();
  });

  test('use_window_handle', async () => {
    const { body: useHandle2 } = await send('use_window_handle');
    expect(useHandle2.message).toMatchSnapshot();
  });

  test('castle look 2', async () => {
    const { body: lookCastle } = await send('look');
    expect(lookCastle.message).toMatchSnapshot();
  });

  test('castle sleep success', async () => {
    const { body: sleep2 } = await send('sleep');
    expect(sleep2.message).toMatchSnapshot();
  });

  test('score', async () => {
    const { body: score } = await send('score');
    expect(score.message).toMatchSnapshot();
  });
});
