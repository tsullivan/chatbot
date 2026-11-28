import { DictionaryResponder } from './dictionary';

export default class JokeResponder extends DictionaryResponder {
  public constructor(input: string) {
    super(input);
    this.setName('joke').setDescription('Hear a joke. Type `joke 3` to hear joke number 3.').setDictionary('jokes');
  }

  public testMatch(input: string) {
    this.setParsedRequestedDictionaryItem(input, /^joke ([1-9]+[0-9]?)$/);
    return input.match(/^joke\b/);
  }

  public async getResponse(): Promise<string> {
    return this.getRequested((i: number) => `Here is joke number ${i}`);
  }
}
