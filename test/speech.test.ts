import { Speech, SPEECH_STORAGE_KEY } from '../src/client/speech';
import type { SynthLike, UtteranceLike, VoiceLike } from '../src/client/speech';
import { MemoryStorage } from './utils';

const voice = (name: string, lang: string, isDefault = false): VoiceLike => ({
  name,
  lang,
  voiceURI: `uri:${name}`,
  default: isDefault,
});

// English voices, in order: 1 Samantha, 2 Daniel, 3 Bad News, 4 Karen, 5 Danielle
const VOICES = [
  voice('Amélie', 'fr-CA'),
  voice('Samantha', 'en-US', true),
  voice('Thomas', 'fr-FR'),
  voice('Daniel', 'en-GB'),
  voice('Bad News', 'en-US'),
  voice('Anna', 'de-DE'),
  voice('Karen', 'en-AU'),
  voice('Danielle', 'en_ZA'),
];

class FakeUtterance implements UtteranceLike {
  public voice: VoiceLike | null = null;
  public lang = '';
  public constructor(public readonly text: string) {}
}

class FakeSynth implements SynthLike {
  public log: string[] = [];
  public voicesChanged: () => void = () => undefined;
  public constructor(public voices: VoiceLike[] = VOICES) {}
  public getVoices() {
    return this.voices;
  }
  public speak(utterance: UtteranceLike) {
    const { text, voice: v, lang } = utterance as FakeUtterance;
    this.log.push(`speak ${v?.name ?? `none/${lang}`}: ${text}`);
  }
  public cancel() {
    this.log.push('cancel');
  }
  public addEventListener(_type: 'voiceschanged', listener: () => void) {
    this.voicesChanged = listener;
  }
}

const setup = (storage = new MemoryStorage(), synth = new FakeSynth()) => ({
  storage,
  synth,
  speech: new Speech({ synth, Utterance: FakeUtterance, storage }),
});

const message = (speech: Speech, input: string) => speech.handleCommand(input)?.message;

describe('Speech', () => {
  describe('voices', () => {
    it('speaks the bot in the default voice and the user in the next English voice', () => {
      const { speech, synth } = setup();
      speech.speakUser('Tim');
      speech.speakBot('Hello,   Tim!\n Nice to meet you.');
      expect(synth.log).toEqual([
        'cancel',
        'speak Daniel: Tim',
        'speak Samantha: Hello, Tim! Nice to meet you.',
      ]);
    });

    it('uses the first English voice when the default is not English', () => {
      const synth = new FakeSynth([voice('Thomas', 'fr-FR', true), voice('Karen', 'en-AU'), voice('Moira', 'en-IE')]);
      const { speech } = setup(new MemoryStorage(), synth);
      speech.speakBot('hi');
      speech.speakUser('yo');
      expect(synth.log).toEqual(['speak Karen: hi', 'cancel', 'speak Moira: yo']);
    });

    it('uses the same voice for both when there is only one English voice', () => {
      const synth = new FakeSynth([voice('A', 'en-US'), voice('B', 'de-DE')]);
      const { speech } = setup(new MemoryStorage(), synth);
      speech.speakBot('hi');
      speech.speakUser('yo');
      expect(synth.log).toEqual(['speak A: hi', 'cancel', 'speak A: yo']);
    });

    it('asks the browser for English when there are no English voices', () => {
      const synth = new FakeSynth([voice('Thomas', 'fr-FR', true)]);
      const { speech } = setup(new MemoryStorage(), synth);
      speech.speakBot('hi');
      expect(synth.log).toEqual(['speak none/en-US: hi']);
      expect(message(speech, 'voices')).toMatch(/aren't any English voices available yet/);
      expect(message(speech, 'set_voice bot 1')).toMatch(/aren't any English voices available yet/);
      expect(message(speech, 'voice')).toMatch(/aren't any English voices available yet/);
    });

    it('picks up voices that load after the page starts', () => {
      const synth = new FakeSynth([]);
      const { speech } = setup(new MemoryStorage(), synth);
      expect(message(speech, 'voices')).toMatch(/aren't any English voices available yet/);

      synth.voices = VOICES;
      synth.voicesChanged();
      speech.speakBot('hi');
      expect(synth.log).toEqual(['speak Samantha: hi']);
    });

    it('does not speak empty text', () => {
      const { speech, synth } = setup();
      speech.speakBot('  \n ');
      expect(synth.log).toEqual([]);
    });

    it('falls back to the defaults when a saved voice is gone or not English', () => {
      const storage = new MemoryStorage();
      storage.setItem(
        SPEECH_STORAGE_KEY,
        JSON.stringify({ muted: false, botVoiceURI: 'uri:Gone', userVoiceURI: 'uri:Thomas' })
      );
      const { speech, synth } = setup(storage);
      speech.speakBot('hi');
      speech.speakUser('yo');
      expect(synth.log).toEqual(['speak Samantha: hi', 'cancel', 'speak Daniel: yo']);
    });
  });

  describe('mute', () => {
    it('mutes both voices, and remembers it', () => {
      const { speech, synth, storage } = setup();
      expect(speech.handleCommand('MUTE')).toEqual({ message: 'Muted.' });
      expect(synth.log).toEqual(['cancel']);
      speech.speakUser('Tim');
      speech.speakBot('Hello');
      expect(synth.log).toEqual(['cancel', 'cancel']);

      const reloaded = setup(storage).speech;
      expect(reloaded.isMuted).toBe(true);
      expect(message(reloaded, 'unmute')).toEqual('Unmuted.');
      expect(setup(storage).speech.isMuted).toBe(false);
    });
  });

  describe('voice list', () => {
    it('lists only English voices, says which voice reads what, and speaks just the count', () => {
      const { speech } = setup();
      expect(speech.handleCommand('voices')).toEqual({
        message: [
          'Your messages are read in **Daniel** (en-GB) and the bot\'s replies in **Samantha** (en-US). Click a command to change either one:',
          '',
          '- [1] Samantha (en-US) **(bot)** — bot: `set_voice bot 1` · your messages: `set_voice me 1`',
          '- [2] Daniel (en-GB) **(your messages)** — bot: `set_voice bot 2` · your messages: `set_voice me 2`',
          '- [3] Bad News (en-US) — bot: `set_voice bot 3` · your messages: `set_voice me 3`',
          '- [4] Karen (en-AU) — bot: `set_voice bot 4` · your messages: `set_voice me 4`',
          '- [5] Danielle (en_ZA) — bot: `set_voice bot 5` · your messages: `set_voice me 5`',
          '',
          'Or type `set_voice bot <name>` or `set_voice me <name>`.',
        ].join('\n'),
        spoken: 'Here are 5 English voices.',
      });
      expect(message(speech, 'get_voices')).toEqual(message(speech, 'voices'));
      expect(message(speech, 'voices en')).toEqual(message(speech, 'voices'));
    });

    it('filters by region', () => {
      const { speech } = setup();
      const reply = speech.handleCommand('voices en-ZA');
      expect(reply?.message).toMatch(/^Your messages are read in \*\*Daniel\*\*/);
      expect(reply?.message).toContain('- [5] Danielle (en_ZA)');
      expect(reply?.message).not.toContain('[1] Samantha');
      expect(reply?.spoken).toEqual('Here is one English voice.');
      expect(message(speech, 'voices fr-FR')).toMatch(/aren't any English voices for `fr-FR`/);
    });

    it('lists the voices for set_voice without a choice', () => {
      const { speech } = setup();
      expect(message(speech, 'set_voice')).toEqual(message(speech, 'voices'));

      const bot = message(speech, 'set_voice bot');
      expect(bot).toMatch(
        /^The bot's replies are read in \*\*Samantha\*\* \(en-US\)\. Click a command to pick a different voice:/
      );
      expect(bot).toContain('- [3] Bad News (en-US) — bot: `set_voice bot 3`\n');
      expect(bot).not.toContain('set_voice me');
      expect(bot).toMatch(/Or type `set_voice bot <name>`\.$/);

      for (const input of ['SET_VOICE  user ', 'set_voice me', 'set_voice my']) {
        const user = message(speech, input);
        expect(user).toMatch(
          /^Your messages are read in \*\*Daniel\*\* \(en-GB\)\. Click a command to pick a different voice:/
        );
        expect(user).toContain('- [1] Samantha (en-US) **(bot)** — your messages: `set_voice me 1`\n');
        expect(user).not.toContain('set_voice bot');
      }
    });
  });

  describe('set_voice', () => {
    it('sets by number, plays a sample in the new voice, and remembers it', () => {
      const { speech, synth, storage } = setup();
      expect(speech.handleCommand('set_voice computer 4')).toEqual({
        message: 'The bot\'s replies will now be read in Karen (en-AU).',
        spoken: 'Hi, I\'m Karen.',
        speaker: 'bot',
      });
      expect(speech.handleCommand('set_voice me 3')).toEqual({
        message: 'Your messages will now be read in Bad News (en-US).',
        spoken: 'Hi, I\'m Bad News.',
        speaker: 'user',
      });
      speech.speakBot('hello');
      expect(synth.log).toEqual(['speak Karen: hello']);

      const reloaded = setup(storage);
      reloaded.speech.speakUser('yo');
      expect(reloaded.synth.log).toEqual(['cancel', 'speak Bad News: yo']);
    });

    it('accepts user, me or my for your messages', () => {
      const { speech } = setup();
      expect(message(speech, 'set_voice user 4')).toEqual('Your messages will now be read in Karen (en-AU).');
      expect(message(speech, 'set_voice my 5')).toEqual('Your messages will now be read in Danielle (en_ZA).');
      expect(message(speech, 'set_voice ME 3')).toEqual('Your messages will now be read in Bad News (en-US).');
    });

    it('sets by name: exact, prefix, or with spaces, ignoring case', () => {
      const { speech } = setup();
      expect(message(speech, 'set_voice bot samantha')).toEqual('The bot\'s replies will now be read in Samantha (en-US).');
      expect(message(speech, 'set_voice me KAR')).toEqual('Your messages will now be read in Karen (en-AU).');
      expect(message(speech, 'set_voice me bad news')).toEqual('Your messages will now be read in Bad News (en-US).');
      // "daniel" is an exact match even though "Danielle" starts with it
      expect(message(speech, 'set_voice bot Daniel')).toEqual('The bot\'s replies will now be read in Daniel (en-GB).');
    });

    it('lists the choices when several names match', () => {
      const { speech, storage } = setup();
      const before = storage.getItem(SPEECH_STORAGE_KEY);
      const reply = speech.handleCommand('set_voice me dan');
      expect(reply?.message).toEqual(
        [
          'Several voices match \'dan\'. Click one to pick it:',
          '',
          '- [2] Daniel (en-GB) **(your messages)** — your messages: `set_voice me 2`',
          '- [5] Danielle (en_ZA) — your messages: `set_voice me 5`',
          '',
          'Or type `set_voice me <name>`.',
        ].join('\n')
      );
      expect(reply?.spoken).toEqual('Here are 2 English voices.');
      expect(storage.getItem(SPEECH_STORAGE_KEY)).toEqual(before);
    });

    it('explains what went wrong', () => {
      const { speech } = setup();
      expect(message(speech, 'set_voice bot 9')).toEqual('There\'s no voice 9. Pick a number from 1 to 5.');
      expect(message(speech, 'set_voice bot 0')).toEqual('There\'s no voice 0. Pick a number from 1 to 5.');
      expect(message(speech, 'set_voice bot thomas')).toEqual(
        'There\'s no English voice called \'thomas\'. Type `voices` to see them.'
      );
      expect(message(speech, 'set_voice robot 1')).toEqual(
        'Type `set_voice bot <number or name>` to change the voice for the bot\'s replies, ' +
          'or `set_voice me <number or name>` for your messages. Type `voices` to see them.'
      );
    });
  });

  describe('voice and reset_voices', () => {
    it('shows the current voices', () => {
      const { speech } = setup();
      expect(message(speech, 'voice')).toEqual(
        'Your messages are read in **Daniel** (en-GB) and the bot\'s replies in **Samantha** (en-US). Type `voices` to change them.'
      );
    });

    it('goes back to the default voices but stays muted', () => {
      const { speech, storage } = setup();
      speech.handleCommand('set_voice bot 4');
      speech.handleCommand('set_voice me 5');
      speech.handleCommand('mute');
      expect(message(speech, 'voice')).toMatch(/^Your messages are read in \*\*Danielle\*\*.*bot's replies in \*\*Karen\*\*/);

      expect(message(speech, 'reset_voices')).toEqual(message(speech, 'voice'));
      expect(message(speech, 'voice')).toMatch(/^Your messages are read in \*\*Daniel\*\*.*bot's replies in \*\*Samantha\*\*/);
      const reloaded = setup(storage).speech;
      expect(reloaded.isMuted).toBe(true);
      expect(message(reloaded, 'voice')).toMatch(/bot's replies in \*\*Samantha\*\*/);
    });
  });

  it('has a help line for each speech command', () => {
    const { speech } = setup();
    const lines = speech.helpLines();
    expect(lines.map((line) => line.match(/^`([a-z_]+)`: \S/)?.[1])).toEqual([
      'mute',
      'unmute',
      'voice',
      'voices',
      'set_voice',
      'reset_voices',
    ]);
    expect(lines[0]).toEqual(message(speech, 'help mute'));
  });

  it('answers help for speech commands only', () => {
    const { speech } = setup();
    expect(message(speech, 'help mute')).toMatch(/^`mute`:/);
    expect(message(speech, 'help voice')).toMatch(/^`voice`:/);
    expect(message(speech, 'help reset_voices')).toMatch(/^`reset_voices`:/);
    expect(message(speech, 'help set_voice')).toMatch(/`set_voice me <number or name>` for your messages/);
    expect(message(speech, 'help voice')).toMatch(/read your messages and the bot's replies/);
    expect(speech.handleCommand('help roll')).toBeNull();
    expect(speech.handleCommand('help constructor')).toBeNull();
    expect(speech.handleCommand('help')).toBeNull();
  });

  it('leaves everything else to the bot', () => {
    const { speech } = setup();
    for (const input of ['say mute', 'mute please', 'voice over', 'voicesx', 'voices-x', 'reset_voices now', 'Tim', '']) {
      expect(speech.handleCommand(input)).toBeNull();
    }
  });

  it('ignores corrupt saved settings', () => {
    const storage = new MemoryStorage();
    storage.setItem(SPEECH_STORAGE_KEY, '{nope');
    expect(setup(storage).speech.isMuted).toBe(false);
  });

  it('does nothing without speech support', () => {
    const speech = new Speech({ synth: null, storage: new MemoryStorage() });
    expect(speech.isAvailable).toBe(false);
    expect(() => {
      speech.speakUser('Tim');
      speech.speakBot('Hello');
    }).not.toThrow();
    for (const input of ['mute', 'voice', 'voices', 'set_voice bot 1', 'reset_voices']) {
      expect(message(speech, input)).toEqual(`Speech isn't available in this browser.`);
    }
    expect(speech.handleCommand('Tim')).toBeNull();
  });
});
