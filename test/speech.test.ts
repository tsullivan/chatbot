import { Speech, SPEECH_STORAGE_KEY } from '../src/client/speech';
import type { SynthLike, UtteranceLike, VoiceLike } from '../src/client/speech';
import { MemoryStorage } from './utils';

const voice = (name: string, lang: string, isDefault = false): VoiceLike => ({
  name,
  lang,
  voiceURI: `uri:${name}`,
  default: isDefault,
});

const VOICES = [
  voice('Amélie', 'fr-CA'),
  voice('Samantha', 'en-US', true),
  voice('Thomas', 'fr-FR'),
  voice('Daniel', 'en-GB'),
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
    const { text, voice: v } = utterance as FakeUtterance;
    this.log.push(`speak ${v?.name ?? 'none'}: ${text}`);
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

describe('Speech', () => {
  it('speaks the bot in the default voice and the user in the next voice with the same language', () => {
    const { speech, synth } = setup();
    speech.speakUser('Tim');
    speech.speakBot('Hello,   Tim!\n Nice to meet you.');
    expect(synth.log).toEqual([
      'cancel',
      'speak Daniel: Tim',
      'speak Samantha: Hello, Tim! Nice to meet you.',
    ]);
  });

  it('falls back to the first voice when there is no default', () => {
    const { speech, synth } = setup(new MemoryStorage(), new FakeSynth([voice('A', 'en-US'), voice('B', 'de-DE')]));
    speech.speakBot('hi');
    speech.speakUser('yo');
    expect(synth.log).toEqual(['speak A: hi', 'cancel', 'speak B: yo']);
  });

  it('picks up voices that load after the page starts', () => {
    const synth = new FakeSynth([]);
    const { speech } = setup(new MemoryStorage(), synth);
    expect(speech.handleCommand('voices')).toMatch(/aren't any voices available yet/);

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

  it('mutes both voices, and remembers it', () => {
    const { speech, synth, storage } = setup();
    expect(speech.handleCommand('MUTE')).toEqual('Muted.');
    expect(synth.log).toEqual(['cancel']);
    speech.speakUser('Tim');
    speech.speakBot('Hello');
    expect(synth.log).toEqual(['cancel', 'cancel']);

    const reloaded = setup(storage).speech;
    expect(reloaded.isMuted).toBe(true);
    expect(reloaded.handleCommand('unmute')).toEqual('Unmuted.');
    expect(setup(storage).speech.isMuted).toBe(false);
  });

  it('lists the voices, marking the current ones', () => {
    const { speech } = setup();
    expect(speech.handleCommand('voices')).toEqual(
      [
        'Here are the voices you can use:',
        '',
        '- `[1]` Amélie (fr-CA)',
        '- `[2]` Samantha (en-US) **(bot)**',
        '- `[3]` Thomas (fr-FR)',
        '- `[4]` Daniel (en-GB) **(user)**',
        '',
        'Type `set_voice bot <number>` or `set_voice user <number>`. Type `voices` to see the voice numbers.',
      ].join('\n')
    );
  });

  it('filters the voice list by language', () => {
    const { speech } = setup();
    const reply = speech.handleCommand('get_voices fr-FR');
    expect(reply).toContain('`[3]` Thomas (fr-FR)');
    expect(reply).not.toContain('Amélie');
    expect(speech.handleCommand('voices xx-XX')).toMatch(/aren't any voices for `xx-XX`/);
  });

  it('sets voices by number and remembers them', () => {
    const { speech, synth, storage } = setup();
    expect(speech.handleCommand('set_voice computer 3')).toEqual('Set the bot voice to Thomas (fr-FR).');
    expect(speech.handleCommand('set_voice user 1')).toEqual('Set the user voice to Amélie (fr-CA).');
    speech.speakBot('bonjour');
    expect(synth.log).toEqual(['speak Thomas: bonjour']);

    const reloaded = setup(storage);
    reloaded.speech.speakUser('salut');
    expect(reloaded.synth.log).toEqual(['cancel', 'speak Amélie: salut']);
  });

  it('falls back to the defaults when a saved voice is gone', () => {
    const storage = new MemoryStorage();
    storage.setItem(SPEECH_STORAGE_KEY, JSON.stringify({ muted: false, botVoiceURI: 'uri:Gone' }));
    const { speech, synth } = setup(storage);
    speech.speakBot('hi');
    expect(synth.log).toEqual(['speak Samantha: hi']);
  });

  it('shows usage for a bad set_voice', () => {
    const { speech } = setup();
    for (const input of ['set_voice', 'set_voice bot', 'set_voice bot 9', 'set_voice robot 1', 'set_voice bot 0']) {
      expect(speech.handleCommand(input)).toMatch(/^Type `set_voice bot <number>`/);
    }
  });

  it('answers help for speech commands only', () => {
    const { speech } = setup();
    expect(speech.handleCommand('help mute')).toMatch(/^`mute`:/);
    expect(speech.handleCommand('help set_voice')).toMatch(/^`set_voice`:/);
    expect(speech.handleCommand('help roll')).toBeNull();
    expect(speech.handleCommand('help constructor')).toBeNull();
    expect(speech.handleCommand('help')).toBeNull();
  });

  it('leaves everything else to the bot', () => {
    const { speech } = setup();
    for (const input of ['say mute', 'mute please', 'voicesx', 'Tim', '']) {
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
    expect(speech.handleCommand('mute')).toEqual(`Speech isn't available in this browser.`);
    expect(speech.handleCommand('voices')).toEqual(`Speech isn't available in this browser.`);
    expect(speech.handleCommand('Tim')).toBeNull();
  });
});
