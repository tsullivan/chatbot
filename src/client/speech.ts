import type { StorageLike } from './chat_client';

/*
 * Reads the chat aloud with the browser's SpeechSynthesis API: bot replies in
 * one voice and the user's messages in another (as in bookshelf-adventures).
 * Speech commands (mute, unmute, voices, set_voice) are handled here, in the
 * page, and never reach the bot.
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

interface SpeechSettings {
  muted: boolean;
  botVoiceURI?: string;
  userVoiceURI?: string;
}

type Speaker = 'bot' | 'user';

export const SPEECH_COMMANDS = ['mute', 'unmute', 'voices', 'set_voice'];

const UNAVAILABLE = `Speech isn't available in this browser.`;
const SET_VOICE_USAGE =
  'Type `set_voice bot <number>` or `set_voice user <number>`. Type `voices` to see the voice numbers.';
const HELP: Record<string, string> = {
  mute: '`mute`: Stop reading the chat out loud.',
  unmute: '`unmute`: Start reading the chat out loud again.',
  voices: '`voices`: List the voices that can read the chat. Type `voices en-US` to only list one language.',
  get_voices: '`get_voices`: Same as `voices`.',
  set_voice: '`set_voice`: ' + SET_VOICE_USAGE,
};

const langPrefix = (voice: VoiceLike) => voice.lang.split(/[-_]/)[0].toLowerCase();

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

  public speakUser(text: string) {
    this.cancel();
    this.speak(text, 'user');
  }

  public speakBot(text: string) {
    this.speak(text, 'bot');
  }

  public cancel() {
    this.synth?.cancel();
  }

  /*
   * Returns a markdown reply if the input is a speech command, or null if the
   * message should go to the bot.
   */
  public handleCommand(rawInput: string): string | null {
    const input = rawInput.trim();

    const help = input.match(/^help\s+(\S+)$/i);
    if (help) {
      const keyword = help[1].toLowerCase();
      return Object.hasOwn(HELP, keyword) ? HELP[keyword] : null;
    }

    if (/^(mute|unmute)$/i.test(input)) {
      if (!this.synth) {
        return UNAVAILABLE;
      }
      const muted = input.toLowerCase() === 'mute';
      if (muted) {
        this.cancel();
      }
      this.save({ muted });
      return muted ? 'Muted.' : 'Unmuted.';
    }

    const list = input.match(/^(?:get_voices|voices)(?:\s+(\S+))?$/i);
    if (list) {
      return this.synth ? this.listVoices(list[1]) : UNAVAILABLE;
    }

    if (/^set_voice\b/i.test(input)) {
      return this.synth ? this.setVoice(input) : UNAVAILABLE;
    }

    return null;
  }

  private speak(text: string, speaker: Speaker) {
    const words = text.replace(/\s+/g, ' ').trim();
    if (!this.synth || !this.Utterance || this.settings.muted || words === '') {
      return;
    }
    const utterance = new this.Utterance(words);
    const voice = this.getVoice(speaker);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    this.synth.speak(utterance);
  }

  private getVoices(): VoiceLike[] {
    if (this.voices.length === 0 && this.synth) {
      this.voices = this.synth.getVoices();
    }
    return this.voices;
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

    // the user gets the next voice after the bot's, preferring the same language
    const start = voices.indexOf(bot);
    const after = [...voices.slice(start + 1), ...voices.slice(0, start)];
    return after.find((voice) => langPrefix(voice) === langPrefix(bot)) ?? after[0] ?? bot;
  }

  private listVoices(locale?: string): string {
    const voices = this.getVoices();
    if (voices.length === 0) {
      return `There aren't any voices available yet. Try again in a moment.`;
    }

    const bot = this.getVoice('bot');
    const user = this.getVoice('user');
    const wanted = locale?.toLowerCase().replace('_', '-');
    const lines = voices
      .map((voice, index) => {
        if (wanted && voice.lang.toLowerCase().replace('_', '-') !== wanted) {
          return null;
        }
        const marks = [voice === bot && 'bot', voice === user && 'user'].filter(Boolean);
        const mark = marks.length ? ` **(${marks.join(', ')})**` : '';
        return `- \`[${index + 1}]\` ${voice.name} (${voice.lang})${mark}`;
      })
      .filter((line) => line !== null);

    if (lines.length === 0) {
      return `There aren't any voices for \`${locale}\`. Type \`voices\` to see them all.`;
    }
    return `Here are the voices you can use:\n\n${lines.join('\n')}\n\n${SET_VOICE_USAGE}`;
  }

  private setVoice(input: string): string {
    const matches = input.match(/^set_voice\s+(bot|computer|user)\s+(\d+)$/i);
    const voice = matches ? this.getVoices()[parseInt(matches[2], 10) - 1] : undefined;
    if (!matches || !voice) {
      return SET_VOICE_USAGE;
    }

    const speaker: Speaker = matches[1].toLowerCase() === 'user' ? 'user' : 'bot';
    this.save(speaker === 'bot' ? { botVoiceURI: voice.voiceURI } : { userVoiceURI: voice.voiceURI });
    return `Set the ${speaker} voice to ${voice.name} (${voice.lang}).`;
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
