/*
 * Timers (from bookshelf-adventures): `timer 10s brush your teeth` makes the
 * bot say "brush your teeth" 10 seconds later. The bot only answers messages,
 * so this lives in the page, like the speech commands, and never reaches the
 * bot. Timers aren't saved: reloading the page drops them.
 */

export interface TimerReply {
  message: string;
  spoken?: string;
}

export interface TimersOptions {
  onFire: (text: string) => void;
}

interface PendingTimer {
  handle: ReturnType<typeof setTimeout>;
  text: string;
  dueAt: number;
}

export const TIMER_COMMANDS = ['timer', 'timers'];

export const MAX_TIMERS = 5;
const MAX_SECONDS = 60 * 60;
const DEFAULT_TEXT = 'Time\'s up!';

const USAGE =
  'Type `timer 10s brush your teeth` and I\'ll say "brush your teeth" in 10 seconds. ' +
  'Use `s` for seconds or `m` for minutes, up to 60 minutes. ' +
  'Type `timers` to see your timers, or `timer cancel` to stop them. Timers stop if you reload the page.';
const HELP: Record<string, string> = {
  timer: '`timer`: Set a timer, like `timer 10s brush your teeth`. Type `timer cancel` to stop them all.',
  timers: '`timers`: See the timers you have set.',
};

// "timer 10s hi", "timer 2 minutes", "timer 30 brush your teeth" (a bare number is seconds)
const SET_TIMER = /^(\d+)\s*(s|secs?|seconds?|m|mins?|minutes?)?(?:\s+(.*))?$/i;

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (minutes > 0) {
    parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  }
  if (seconds > 0 || minutes === 0) {
    parts.push(`${seconds} ${seconds === 1 ? 'second' : 'seconds'}`);
  }
  return parts.join(' ');
}

export class Timers {
  private readonly onFire: (text: string) => void;
  private pending: PendingTimer[] = [];

  public constructor({ onFire }: TimersOptions) {
    this.onFire = onFire;
  }

  public get count() {
    return this.pending.length;
  }

  public helpLines(): string[] {
    return TIMER_COMMANDS.map((command) => HELP[command]);
  }

  /*
   * Returns the reply if the input is a timer command, or null if the message
   * should go to the bot.
   */
  public handleCommand(rawInput: string): TimerReply | null {
    const input = rawInput.trim().replace(/\s+/g, ' ');

    const help = input.match(/^help (timers?)$/i);
    if (help) {
      return { message: HELP[help[1].toLowerCase()] };
    }

    if (/^timers$/i.test(input)) {
      return this.list();
    }

    const command = input.match(/^timer\b(.*)$/i);
    if (!command || (command[1] !== '' && !command[1].startsWith(' '))) {
      return null; // e.g. "timers please" or "timer-ish": not a command
    }

    const args = command[1].trim();
    if (args === '') {
      return { message: USAGE };
    }
    if (/^(cancel|stop)$/i.test(args)) {
      return this.cancelAll();
    }

    const matches = args.match(SET_TIMER);
    if (!matches) {
      return { message: USAGE };
    }
    const amount = parseInt(matches[1], 10);
    const seconds = /^m/i.test(matches[2] ?? '') ? amount * 60 : amount;
    const text = matches[3]?.trim() || DEFAULT_TEXT;

    if (seconds < 1) {
      return { message: 'A timer needs at least 1 second.' };
    }
    if (seconds > MAX_SECONDS) {
      return { message: 'That\'s too long! Timers can be up to 60 minutes.' };
    }
    if (this.pending.length >= MAX_TIMERS) {
      return { message: `You already have ${MAX_TIMERS} timers. Type \`timer cancel\` to stop them.` };
    }

    this.start(seconds, text);
    return { message: `OK! In ${formatDuration(seconds)} I'll say: ${text}` };
  }

  public cancelAll() {
    const stopped = this.pending.length;
    for (const timer of this.pending) {
      clearTimeout(timer.handle);
    }
    this.pending = [];
    if (stopped === 0) {
      return { message: 'You don\'t have any timers to stop.' };
    }
    return { message: `Stopped ${stopped} ${stopped === 1 ? 'timer' : 'timers'}.` };
  }

  private start(seconds: number, text: string) {
    const timer: PendingTimer = {
      text,
      dueAt: Date.now() + seconds * 1000,
      handle: setTimeout(() => {
        this.pending = this.pending.filter((t) => t !== timer);
        this.onFire(text);
      }, seconds * 1000),
    };
    this.pending.push(timer);
  }

  private list(): TimerReply {
    if (this.pending.length === 0) {
      return { message: 'You don\'t have any timers. Type `timer 10s hello` to set one.' };
    }
    const now = Date.now();
    const lines = [...this.pending]
      .sort((a, b) => a.dueAt - b.dueAt)
      .map(({ text, dueAt }) => {
        const left = Math.max(1, Math.ceil((dueAt - now) / 1000));
        return `- in ${formatDuration(left)}: ${text}`;
      });
    return { message: `Here are your timers:\n\n${lines.join('\n')}` };
  }
}
