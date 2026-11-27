import { Bot } from '../src/bot';
import { ChatClient, StorageLike } from '../src/client/chat_client';
import type { ChatResponse, UserFormat } from '../src/types';

// Tests used to drive the bot over HTTP; responses keep the old `{ body }` shape
export interface ChatResult {
  body: ChatResponse;
}

export type HandshakeFn = () => Promise<void>;
export type SendFn = (message: string, format?: UserFormat) => Promise<ChatResult>;
export type CheckFn = (resps: ChatResult[]) => void;

// In-memory stand-in for window.localStorage
export class MemoryStorage implements StorageLike {
  private items = new Map<string, string>();
  public getItem(key: string) {
    return this.items.has(key) ? this.items.get(key) : null;
  }
  public setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  public removeItem(key: string) {
    this.items.delete(key);
  }
}

class Util {
  public constructor(private readonly client: ChatClient) {
    this.handshake = this.handshake.bind(this);
    this.send = this.send.bind(this);
  }

  public async handshake() {
    const { body } = await this.send('HELO', 'syn');
    expect(body.format).toEqual('plain');
    expect(body.name).toEqual('Beep Beep Beep');

    if (body.message === 'Hello! What is your name?') {
      const { body: ret } = await this.send('Tim');
      expect(ret.message).toEqual('Hello, Tim! Nice to meet you.');
      return;
    }

    expect(body.message).toEqual('Hello again, Tim!');
  }

  public async send(message: string, format: UserFormat = 'user'): Promise<ChatResult> {
    return { body: await this.client.send(message, format) };
  }

  public checkResponses(resps: ChatResult[]) {
    resps.forEach(({ body }) => expect(body.message).toMatchSnapshot());
  }
}

export const utilFactory = async (bot: Bot, storage: StorageLike | null = null) => {
  const client = new ChatClient({ bot, storage });
  return new Util(client);
};
