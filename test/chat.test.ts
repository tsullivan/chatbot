import * as Rx from 'rxjs';
import * as express from 'express';
import * as request from 'supertest';
import { Bot, Chat } from '../src/bot';
import { getServer } from '../src/web';
import type { Agent } from './utils';

let app: express.Application;
let agent: Agent;

const bot = new Bot();

type ChatbotRes = request.Response;

describe('Chatbot', () => {
  beforeAll(async () => {
    const errors$ = new Rx.Subject<Error>();
    const chats$ = new Rx.Subject<Chat>();
    app = await getServer(bot, chats$, errors$);
    agent = request.agent(app);
  });


  test('should respond with the time and the bot name', async () => {
    const res: ChatbotRes = await agent.post('/chat').send({ name: 'integration test' });
    expect(res.statusCode).toEqual(200);
    expect(res.body.name).toEqual('Beep Beep Beep');
  });
});
