import { Bot } from '../src/bot';
import { ChatClient } from '../src/client/chat_client';

const bot = new Bot();

describe('Chatbot', () => {
  test('should respond with the bot name', async () => {
    const client = new ChatClient({ bot });
    const res = await client.send('integration test', 'user');
    expect(res.name).toEqual('Beep Beep Beep');
  });
});
