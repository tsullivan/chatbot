import { DictionaryResponder } from './dictionary';

export default class StarWarsFactResponder extends DictionaryResponder {
  public constructor(input: string) {
    super(input);
    this.setName('starwarsfact').setDescription('Hear a fact about Star Wars.').setDictionary('starwarsfacts');
  }

  public testMatch(input: string) {
    this.setParsedRequestedDictionaryItem(input, /^starwarsfact ([1-9]+[0-9]?)$/);
    return input.match(/^starwarsfact\b/);
  }

  public async getResponse(): Promise<string> {
    return this.getRequested((i: number) => `Here is superhero fact number ${i}`);
  }
}
