import { DictionaryResponder } from './dictionary';

export default class PokemonFactResponder extends DictionaryResponder {
  public constructor(input: string) {
    super(input);
    this.setName('pokemonfact')
      .setDescription('Hear a fact about Pokémon.')
      .setDictionary('pokemonfacts');
  }

  public testMatch(input: string) {
    this.setParsedRequestedDictionaryItem(input, /^pokemonfact ([1-9]+[0-9]?)$/);
    return input.match(/^pokemonfact\b/);
  }

  public async getResponse(): Promise<string> {
    return this.getRequested((i: number) => `Here is Pokémon fact number ${i}`);
  }
}
