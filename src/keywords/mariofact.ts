import { DictionaryResponder } from './dictionary';

export default class MarioFactResponder extends DictionaryResponder {
  public constructor(input: string) {
    super(input);
    this.setName('mariofact')
      .setDescription('Hear a fact about Mario and his friends.')
      .setDictionary('mariofacts');
  }

  public testMatch(input: string) {
    this.setParsedRequestedDictionaryItem(input, /^mariofact ([1-9]+[0-9]?)$/);
    return input.match(/^mariofact\b/);
  }

  public async getResponse(): Promise<string> {
    return this.getRequested((i: number) => `Here is Mario fact number ${i}`);
  }
}
