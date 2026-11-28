import { MAX_TIMERS, Timers, formatDuration } from '../src/client/timers';

const setup = () => {
  const fired: string[] = [];
  const timers = new Timers({ onFire: (text) => fired.push(text) });
  const message = (input: string) => timers.handleCommand(input)?.message;
  return { fired, timers, message };
};

describe('Timers', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('says the message once, when the time is up', () => {
    const { fired, timers, message } = setup();
    expect(message('timer 10s brush your teeth')).toEqual('OK! In 10 seconds I\'ll say: brush your teeth');
    expect(timers.count).toBe(1);

    jest.advanceTimersByTime(9_999);
    expect(fired).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(fired).toEqual(['brush your teeth']);
    expect(timers.count).toBe(0);

    jest.advanceTimersByTime(60_000);
    expect(fired).toEqual(['brush your teeth']);
  });

  it('fires several timers in order', () => {
    const { fired, message } = setup();
    message('timer 3s third');
    message('timer 1s first');
    message('timer 2s second');
    jest.advanceTimersByTime(3_000);
    expect(fired).toEqual(['first', 'second', 'third']);
  });

  it('understands seconds and minutes', () => {
    const { message } = setup();
    const cases: [string, string][] = [
      ['timer 5 hi', '5 seconds'],
      ['timer 1s hi', '1 second'],
      ['timer 7 sec hi', '7 seconds'],
      ['timer 8secs hi', '8 seconds'],
      ['timer 9 seconds hi', '9 seconds'],
      ['timer 1m hi', '1 minute'],
      ['TIMER 2 Min hi', '2 minutes'],
      ['timer 3mins hi', '3 minutes'],
      ['timer 4 minutes hi', '4 minutes'],
    ];
    for (const [input, duration] of cases) {
      // a fresh Timers each time, so the 5-timer limit doesn't get in the way
      expect(setup().message(input)).toEqual(`OK! In ${duration} I'll say: hi`);
    }
    // a word that only starts like a unit is part of the message
    expect(message('timer 10 sloths are cool')).toEqual('OK! In 10 seconds I\'ll say: sloths are cool');
    expect(message('timer 10 m&ms')).toEqual('OK! In 10 seconds I\'ll say: m&ms');
  });

  it('says "Time\'s up!" when there is no message', () => {
    const { fired, message } = setup();
    expect(message('timer 2m')).toEqual('OK! In 2 minutes I\'ll say: Time\'s up!');
    jest.advanceTimersByTime(120_000);
    expect(fired).toEqual(['Time\'s up!']);
  });

  it('keeps timers between 1 second and 60 minutes', () => {
    const { timers, message } = setup();
    expect(message('timer 0s hi')).toEqual('A timer needs at least 1 second.');
    expect(message('timer 61m hi')).toEqual('That\'s too long! Timers can be up to 60 minutes.');
    expect(message('timer 3601 hi')).toEqual('That\'s too long! Timers can be up to 60 minutes.');
    expect(message('timer 60m hi')).toMatch(/^OK! In 60 minutes/);
    expect(timers.count).toBe(1);
  });

  it(`allows at most ${MAX_TIMERS} timers at once`, () => {
    const { fired, timers, message } = setup();
    for (let i = 1; i <= MAX_TIMERS; i++) {
      expect(message(`timer ${i}s number ${i}`)).toMatch(/^OK!/);
    }
    expect(message('timer 1s one too many')).toEqual(
      `You already have ${MAX_TIMERS} timers. Type \`timer cancel\` to stop them.`
    );
    jest.advanceTimersByTime(1_000);
    expect(fired).toEqual(['number 1']);
    expect(message('timer 1s room again')).toMatch(/^OK!/);
    expect(timers.count).toBe(MAX_TIMERS);
  });

  it('lists the timers with the time left', () => {
    const { message } = setup();
    expect(message('timers')).toEqual('You don\'t have any timers. Type `timer 10s hello` to set one.');

    message('timer 2m feed the cat');
    message('timer 45s stretch');
    jest.advanceTimersByTime(3_000);
    expect(message('TIMERS')).toEqual(
      ['Here are your timers:', '', '- in 42 seconds: stretch', '- in 1 minute 57 seconds: feed the cat'].join('\n')
    );
  });

  it('stops all the timers', () => {
    const { fired, timers, message } = setup();
    message('timer 1s a');
    message('timer 2s b');
    expect(message('timer cancel')).toEqual('Stopped 2 timers.');
    expect(timers.count).toBe(0);
    jest.advanceTimersByTime(5_000);
    expect(fired).toEqual([]);

    message('timer 1s c');
    expect(message('timer STOP')).toEqual('Stopped 1 timer.');
    expect(message('timer stop')).toEqual('You don\'t have any timers to stop.');
  });

  it('explains how to use it', () => {
    const { timers, message } = setup();
    for (const input of ['timer', 'timer soon', 'timer 10x hi', 'timer -5s hi']) {
      expect(message(input)).toMatch(/^Type `timer 10s brush your teeth`/);
    }
    expect(message('timer')).toContain('Timers stop if you reload the page.');
    expect(message('help timer')).toMatch(/^`timer`: Set a timer/);
    expect(message('help timers')).toMatch(/^`timers`: See the timers/);
    expect(timers.helpLines()).toEqual([message('help timer'), message('help timers')]);
  });

  it('leaves everything else to the bot', () => {
    const { timers } = setup();
    for (const input of ['say timer 5s hi', 'timers please', 'timer-ish', 'timekeeper', 'help', 'help roll', '']) {
      expect(timers.handleCommand(input)).toBeNull();
    }
    expect(timers.count).toBe(0);
  });
});

describe('formatDuration', () => {
  it('reads naturally', () => {
    expect(formatDuration(0)).toEqual('0 seconds');
    expect(formatDuration(1)).toEqual('1 second');
    expect(formatDuration(59)).toEqual('59 seconds');
    expect(formatDuration(60)).toEqual('1 minute');
    expect(formatDuration(61)).toEqual('1 minute 1 second');
    expect(formatDuration(150)).toEqual('2 minutes 30 seconds');
    expect(formatDuration(3600)).toEqual('60 minutes');
  });
});
