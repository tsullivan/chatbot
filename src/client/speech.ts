import type { StorageLike } from './chat_client';

/*
 * Reads the chat aloud with the browser's SpeechSynthesis API: bot replies in
 * one voice and the user's messages in another (as in bookshelf-adventures).
 * Speech commands (mute, voices, set_voice, ...) are handled here, in the
 * page, and never reach the bot. Only English voices are used, since the bot
 * only writes English.
 *
 * All browser access is injected so this can be tested outside a browser.
 */

export const SPEECH_STORAGE_KEY = 'chatbot_speech';

// The parts of SpeechSynthesisVoice / SpeechSynthesisUtterance / SpeechSynthesis used here
export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  default: boolean;
}

export interface UtteranceLike {
  voice: VoiceLike | null;
  lang: string;
}

export interface SynthLike {
  getVoices(): VoiceLike[];
  speak(utterance: UtteranceLike): void;
  cancel(): void;
  addEventListener?(type: 'voiceschanged', listener: () => void): void;
}

export interface SpeechOptions {
  synth?: SynthLike | null;
  Utterance?: new (text: string) => UtteranceLike;
  storage?: StorageLike | null;
}

export type Speaker = 'bot' | 'user';

// A speech command's reply: `message` is shown (markdown); `spoken`, if set,
// is read out instead of the displayed text, in the `speaker`'s voice.
export interface SpeechReply {
  message: string;
  spoken?: string;
  speaker?: Speaker;
}

interface SpeechSettings {
  muted: boolean;
  botVoiceURI?: string;
  userVoiceURI?: string;
}

interface NumberedVoice {
  voice: VoiceLike;
  number: number;
}

export const SPEECH_COMMANDS = ['mute', 'unmute', 'voice', 'voices', 'set_voice', 'reset_voices'];

const SPEECH_LANG = 'en-US';
const isEnglish = (voice: VoiceLike) => /^en([-_]|$)/i.test(voice.lang);
const normalizeLang = (lang: string) => lang.toLowerCase().replace('_', '-');

const UNAVAILABLE = `Speech isn't available in this browser.`;
const NO_VOICES = `There aren't any English voices available yet. Try again in a moment.`;
const SET_VOICE_USAGE =
  'Type `set_voice bot <number or name>` to change the voice for the bot\'s replies, ' +
  'or `set_voice me <number or name>` for your messages. Type `voices` to see them.';
const HELP: Record<string, string> = {
  mute: '`mute`: Stop reading the chat out loud.',
  unmute: '`unmute`: Start reading the chat out loud again.',
  voice: '`voice`: Show which voices read your messages and the bot\'s replies.',
  voices:
    '`voices`: List the English voices that can read the chat. Type `voices en-GB` to only list one region.',
  get_voices: '`get_voices`: Same as `voices`.',
  set_voice: '`set_voice`: ' + SET_VOICE_USAGE,
  reset_voices: '`reset_voices`: Go back to the default voices.',
};

const describe = (voice: VoiceLike) => `${voice.name} (${voice.lang})`;

// how each voice is described, and the word used for it in set_voice commands
const READS: Record<Speaker, string> = { bot: 'the bot\'s replies', user: 'your messages' };
const COMMAND_WORD: Record<Speaker, string> = { bot: 'bot', user: 'me' };
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export class Speech {
  private readonly synth: SynthLike | null;
  private readonly Utterance: (new (text: string) => UtteranceLike) | null;
  private readonly storage: StorageLike | null;
  private settings: SpeechSettings;
  private voices: VoiceLike[] = [];

  public constructor({ synth = null, Utterance = null, storage = null }: SpeechOptions = {}) {
    this.synth = synth && Utterance ? synth : null;
    this.Utterance = Utterance;
    this.storage = storage;
    this.settings = this.load();

    // Chrome loads its voices asynchronously
    this.synth?.addEventListener?.('voiceschanged', () => {
      this.voices = [];
    });
  }

  public get isAvailable() {
    return this.synth !== null;
  }

  public get isMuted() {
    return this.settings.muted;
  }

  // one "`command`: description" line per speech command, for `help`
  public helpLines(): string[] {
    return SPEECH_COMMANDS.map((command) => HELP[command]);
  }

  public speakUser(text: string) {
    this.cancel();
    this.speak(text, 'user');
  }

  public speakBot(text: string) {
    this.speak(text, 'bot');
  }

  public speak(text: string, speaker: Speaker) {
    const words = text.replace(/\s+/g, ' ').trim();
    if (!this.synth || !this.Utterance || this.settings.muted || words === '') {
      return;
    }
    const utterance = new this.Utterance(words);
    const voice = this.getVoice(speaker);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = SPEECH_LANG; // no English voice listed (yet): ask the browser for one
    }
    this.synth.speak(utterance);
  }

  public cancel() {
    this.synth?.cancel();
  }

  /*
   * Returns the reply if the input is a speech command, or null if the
   * message should go to the bot.
   */
  public handleCommand(rawInput: string): SpeechReply | null {
    const input = rawInput.trim().replace(/\s+/g, ' ');

    const help = input.match(/^help (\S+)$/i);
    if (help) {
      const keyword = help[1].toLowerCase();
      return Object.hasOwn(HELP, keyword) ? { message: HELP[keyword] } : null;
    }

    const command = input.match(/^(mute|unmute|voice|reset_voices|get_voices|voices|set_voice)\b(.*)$/i);
    if (!command) {
      return null;
    }
    const name = command[1].toLowerCase();
    const rest = command[2].trim();
    const takesArgs = name === 'voices' || name === 'get_voices' || name === 'set_voice';
    if (command[2] !== '' && (!takesArgs || !command[2].startsWith(' '))) {
      return null; // e.g. "mute please" or "voicesx": not a command
    }

    if (!this.synth) {
      return { message: UNAVAILABLE };
    }

    switch (name) {
    case 'mute':
    case 'unmute': {
      const muted = name === 'mute';
      if (muted) {
        this.cancel();
      }
      this.save({ muted });
      return { message: muted ? 'Muted.' : 'Unmuted.' };
    }
    case 'voice':
      return this.currentVoices();
    case 'reset_voices':
      this.save({ botVoiceURI: undefined, userVoiceURI: undefined });
      return this.currentVoices();
    case 'set_voice':
      return this.setVoice(rest);
    default:
      return this.listVoices(rest);
    }
  }

  private getVoices(): VoiceLike[] {
    if (this.voices.length === 0 && this.synth) {
      this.voices = this.synth.getVoices().filter(isEnglish);
    }
    return this.voices;
  }

  private numbered(): NumberedVoice[] {
    return this.getVoices().map((voice, index) => ({ voice, number: index + 1 }));
  }

  private getVoice(speaker: Speaker): VoiceLike | undefined {
    const voices = this.getVoices();
    const savedURI = speaker === 'bot' ? this.settings.botVoiceURI : this.settings.userVoiceURI;
    const saved = voices.find((voice) => voice.voiceURI === savedURI);
    if (saved) {
      return saved;
    }

    const bot = voices.find((voice) => voice.default) ?? voices[0];
    if (speaker === 'bot' || !bot) {
      return bot;
    }
    // the user gets the next voice after the bot's
    return voices[(voices.indexOf(bot) + 1) % voices.length];
  }

  private currentVoices(): SpeechReply {
    const bot = this.getVoice('bot');
    const user = this.getVoice('user');
    if (!bot || !user) {
      return { message: NO_VOICES };
    }
    return {
      message: `${this.usingBoth()} Type \`voices\` to change them.`,
    };
  }

  // "Your messages are read in **Albert** (en-US) and the bot's replies in **Moira** (en-IE)."
  private usingBoth(): string {
    const bot = this.getVoice('bot');
    const user = this.getVoice('user');
    return `Your messages are read in **${user?.name}** (${user?.lang}) and the bot's replies in **${bot?.name}** (${bot?.lang}).`;
  }

  // "The bot's replies are read in **Moira** (en-IE)."
  private using(speaker: Speaker): string {
    const voice = this.getVoice(speaker);
    return `${capitalize(READS[speaker])} are read in **${voice?.name}** (${voice?.lang}).`;
  }

  private listVoices(locale: string): SpeechReply {
    const all = this.numbered();
    if (all.length === 0) {
      return { message: NO_VOICES };
    }
    const heading = `${this.usingBoth()} Click a command to change either one:`;
    if (locale && !/^en$/i.test(locale)) {
      const wanted = normalizeLang(locale);
      const matching = all.filter(({ voice }) => normalizeLang(voice.lang) === wanted);
      if (matching.length === 0) {
        return { message: `There aren't any English voices for \`${locale}\`. Type \`voices\` to see them all.` };
      }
      return this.voiceList(matching, heading);
    }
    return this.voiceList(all, heading);
  }

  /* A list of voices, each with clickable set_voice commands */
  private voiceList(entries: NumberedVoice[], heading: string, only?: Speaker): SpeechReply {
    const bot = this.getVoice('bot');
    const user = this.getVoice('user');
    const speakers: Speaker[] = only ? [only] : ['bot', 'user'];

    const lines = entries.map(({ voice, number }) => {
      const marks = [voice === bot && 'bot', voice === user && 'your messages'].filter(Boolean);
      const mark = marks.length ? ` **(${marks.join(', ')})**` : '';
      const commands = speakers
        .map((speaker) => {
          const label = speaker === 'bot' ? 'bot' : 'your messages';
          return `${label}: \`set_voice ${COMMAND_WORD[speaker]} ${number}\``;
        })
        .join(' · ');
      return `- [${number}] ${describe(voice)}${mark} — ${commands}`;
    });

    const typed = speakers.map((speaker) => `\`set_voice ${COMMAND_WORD[speaker]} <name>\``).join(' or ');
    const count = entries.length === 1 ? 'one English voice' : `${entries.length} English voices`;
    return {
      message: `${heading}\n\n${lines.join('\n')}\n\nOr type ${typed}.`,
      spoken: `Here ${entries.length === 1 ? 'is' : 'are'} ${count}.`,
    };
  }

  private setVoice(args: string): SpeechReply {
    const all = this.numbered();
    if (all.length === 0) {
      return { message: NO_VOICES };
    }
    if (args === '') {
      return this.voiceList(all, `${this.usingBoth()} Click a command to change either one:`);
    }

    const matches = args.match(/^(bot|computer|user|me|my)(?: (.*))?$/i);
    if (!matches) {
      return { message: SET_VOICE_USAGE };
    }
    const speaker: Speaker = /^(bot|computer)$/i.test(matches[1]) ? 'bot' : 'user';
    const choice = (matches[2] ?? '').trim();
    if (choice === '') {
      return this.voiceList(all, `${this.using(speaker)} Click a command to pick a different voice:`, speaker);
    }

    let voice: VoiceLike | undefined;
    if (/^\d+$/.test(choice)) {
      voice = all[parseInt(choice, 10) - 1]?.voice;
      if (!voice) {
        return { message: `There's no voice ${choice}. Pick a number from 1 to ${all.length}.` };
      }
    } else {
      const wanted = choice.toLowerCase();
      const exact = all.filter(({ voice: v }) => v.name.toLowerCase() === wanted);
      const found = exact.length > 0 ? exact : all.filter(({ voice: v }) => v.name.toLowerCase().startsWith(wanted));
      if (found.length === 0) {
        return { message: `There's no English voice called '${choice}'. Type \`voices\` to see them.` };
      }
      if (found.length > 1) {
        return this.voiceList(found, `Several voices match '${choice}'. Click one to pick it:`, speaker);
      }
      voice = found[0].voice;
    }

    this.save(speaker === 'bot' ? { botVoiceURI: voice.voiceURI } : { userVoiceURI: voice.voiceURI });
    return {
      message: `${capitalize(READS[speaker])} will now be read in ${describe(voice)}.`,
      spoken: `Hi, I'm ${voice.name}.`,
      speaker,
    };
  }

  private load(): SpeechSettings {
    try {
      const raw = this.storage?.getItem(SPEECH_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        return {
          muted: parsed.muted === true,
          botVoiceURI: typeof parsed.botVoiceURI === 'string' ? parsed.botVoiceURI : undefined,
          userVoiceURI: typeof parsed.userVoiceURI === 'string' ? parsed.userVoiceURI : undefined,
        };
      }
    } catch {
      // corrupt or blocked: use the defaults
    }
    return { muted: false };
  }

  private save(changes: Partial<SpeechSettings>) {
    this.settings = { ...this.settings, ...changes };
    try {
      this.storage?.setItem(SPEECH_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // storage full or blocked: the setting still applies for this page load
    }
  }
}
