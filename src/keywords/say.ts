import { KeywordResponder as CKeywordResponder} from './keyword_responder';

export default class SayResponder extends CKeywordResponder {
  private thingToSay: string;

  public constructor(input: string) {
    super(input);
    this.setName('say').setDescription('Make me say something, like `say hello`.');
    this.thingToSay = null;
  }

  public testMatch(input: string) {
    const matches = input.match(/^say\s*(.*)$/);
    if (matches !== null) {
      const thingToSay = matches[1];
      if (thingToSay.trim() !== '') {
        this.thingToSay = thingToSay;
      }
    }

    return input.match(/^say(.*)$/);
  }

  public help() {
    return `\`say\`: Type \`say something\` and see what happens.`;
  }

  public async getResponse(): Promise<string> {
    if (this.thingToSay === null) {
      return this.help();
    }

    return this.thingToSay;
  }
}
