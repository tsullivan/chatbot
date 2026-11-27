import { Bot, SessionProto } from '../src/bot';
import { ChatClient, SESSION_MAX_AGE_MS, STORAGE_KEY } from '../src/client/chat_client';
import { MemoryStorage } from './utils';

const bot = new Bot();

// Simulates page loads sharing one localStorage
const greet = async (storage: MemoryStorage, now: () => number) => {
  const client = new ChatClient({ bot, storage, now });
  return { client, hello: await client.send('HELO', 'syn') };
};

describe('session persistence', () => {
  it('remembers the name and scores across a reload', async () => {
    const storage = new MemoryStorage();
    const now = () => 1_000;

    const first = await greet(storage, now);
    expect(first.hello.message).toEqual('Hello! What is your name?');
    await first.client.send('Tim', 'user');

    const second = await greet(storage, now);
    expect(second.hello.message).toEqual('Hello again, Tim!');

    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    expect(saved.chat.name).toEqual('Tim');
    expect(saved.chat.bot).toBeUndefined();
    expect(saved.chat.game).toBeUndefined();
  });

  it('forgets a session older than the max age', async () => {
    const storage = new MemoryStorage();
    let time = 1_000;
    const now = () => time;

    const first = await greet(storage, now);
    await first.client.send('Tim', 'user');

    time += SESSION_MAX_AGE_MS + 1;
    const second = await greet(storage, now);
    expect(second.hello.message).toEqual('Hello! What is your name?');
  });

  it('starts over after hanging up', async () => {
    const storage = new MemoryStorage();
    const now = () => 1_000;

    const first = await greet(storage, now);
    await first.client.send('Tim', 'user');
    const bye = await first.client.send('BYE', 'hup');
    expect(bye.message).toEqual('Bye!');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    // same page: the next message is a fresh session
    const again = await first.client.send('HELO', 'syn');
    expect(again.message).toEqual('Hello! What is your name?');

    // and hanging up didn't write the old session's messages into the
    // shared defaults that every new session starts from
    expect(SessionProto.messages).toEqual({ next: [], prev: [], user_history: [] });
    expect(SessionProto.scores).toEqual([]);
  });

  it('ignores corrupt saved data', async () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{not json');
    const { hello } = await greet(storage, () => 1_000);
    expect(hello.message).toEqual('Hello! What is your name?');
  });
});
