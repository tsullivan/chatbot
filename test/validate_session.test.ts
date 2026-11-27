import { Bot } from '../src/bot';
import { ChatClient } from '../src/client/chat_client';
import type { UserFormat } from '../src/types';

const bot = new Bot();

describe('detect invalid session', () => {
  it('double syn', async () => {
    const client = new ChatClient({ bot });

    const syn1 = await client.send('HELO', 'syn');
    expect(syn1.message).toEqual('Hello! What is your name?');

    const syn2 = await client.send('HELO', 'syn');
    expect(syn2.message).toEqual('Hello! What is your name?');

    const plain1 = await client.send('Tim', 'user');
    expect(plain1.message).toEqual('Hello, Tim! Nice to meet you.');
  });

  it('recover invalid session', async () => {
    const client = new ChatClient({ bot });
    // not a real UserFormat: simulates a client that skipped the handshake
    const plain = 'plain' as UserFormat;

    const plain1 = await client.send('Glad to hear it.', plain);
    expect(plain1.message).toEqual(
      'My brain hurts!!! I think I just lost all of my memory!!!\n What is your name?'
    );
    const plain2 = await client.send('Pruneface', plain);
    expect(plain2.message).toEqual('Hello, Pruneface! Nice to meet you.');
  });
});
