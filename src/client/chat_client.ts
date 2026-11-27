import * as Rx from 'rxjs';
import { omit } from 'lodash';
import { Bot, Session } from '../bot';
import type { SessionStore } from '../bot';
import type { ChatResponse, UserFormat } from '../types';

/*
 * Runs the bot in the browser. This replaces what the Express server used to
 * do for each POST /chat: load the visitor's session, resume a Session object
 * from it, run the bot, and save the session again.
 */

export const STORAGE_KEY = 'chatbot_session';
export const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours after the last message

// The subset of window.localStorage the client uses (injectable for tests)
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface SavedSession {
  id: string;
  savedAt: number;
  chat: Record<string, unknown>;
}

interface ClientStore extends SessionStore {
  destroyed: boolean;
}

export interface ChatClientOptions {
  bot?: Bot;
  storage?: StorageLike | null;
  now?: () => number;
}

const newId = () => globalThis.crypto.randomUUID();

export class ChatClient {
  private readonly bot: Bot;
  private readonly storage: StorageLike | null;
  private readonly now: () => number;
  private readonly errors$ = new Rx.Subject<Error>();
  private store: ClientStore;

  public constructor({ bot = new Bot(), storage = null, now = Date.now }: ChatClientOptions = {}) {
    this.bot = bot;
    this.storage = storage;
    this.now = now;

    const log = this.bot.getLogger(['client']);
    this.errors$.subscribe((e) => log.error(['unknown'], e));

    const saved = this.load();
    this.store = this.createStore(saved?.id, saved?.chat);
  }

  public async send(message: string, format: UserFormat): Promise<ChatResponse> {
    const store = this.store;

    // Same as the old per-request session middleware
    const chat = new Session(this.bot, store);
    if (!store.chat) {
      store.chat = chat.save();
    } else {
      store.chat = chat.getResumed(store);
    }

    try {
      return await this.bot.handleChat({ message, format }, store.chat, this.errors$);
    } finally {
      this.persist(store);
    }
  }

  private createStore(id: string = newId(), chat?: Record<string, unknown>): ClientStore {
    const store: ClientStore = {
      id,
      chat: chat as unknown as Session,
      destroyed: false,
      destroy: (callback) => {
        store.destroyed = true;
        callback();
      },
    };
    return store;
  }

  /*
   * Like express-session's MemoryStore, keep the session between messages as
   * plain JSON rather than a live object, so Session's resume logic sees the
   * same shape it always did. The live game stays in the Bot (keyed by id).
   */
  private persist(store: ClientStore) {
    if (store.destroyed) {
      // hangup: the next message starts a brand new session
      this.removeSaved();
      this.store = this.createStore();
      return;
    }

    const chat = JSON.parse(JSON.stringify(omit(store.chat, ['bot', 'game'])));
    store.chat = chat;

    const saved: SavedSession = { id: store.id, savedAt: this.now(), chat };
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // storage full or blocked: the session still works for this page load
    }
  }

  private load(): SavedSession | null {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const saved = JSON.parse(raw) as SavedSession;
      if (!saved?.id || !saved.chat || this.now() - saved.savedAt > SESSION_MAX_AGE_MS) {
        this.removeSaved();
        return null;
      }
      return saved;
    } catch {
      this.removeSaved();
      return null;
    }
  }

  private removeSaved() {
    try {
      this.storage?.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
