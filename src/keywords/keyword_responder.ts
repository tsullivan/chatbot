import { ResponseFormat } from '../types';
import { Session } from '../bot';
import { GameSet } from '../games/lib';

export interface ResponderOptions {
  chat?: Session;
  gameSet?: GameSet;
  format?: ResponseFormat;
}

export type ResponderClass = new (
  input: string,
  options: ResponderOptions
) => KeywordResponder;

export interface ResponderSet {
  [responderKey: string]: ResponderClass;
}

export class KeywordResponder {
  protected input: string;
  private name: string | null;
  private description: string;
  private format: ResponseFormat;

  public constructor(input: string | null, { format }: { format?: ResponseFormat } = {}) {
    this.name = null;
    this.description = '';
    this.input = input;
    this.format = format || 'markdown';
  }

  public setName(name: string) {
    this.name = name;
    return this;
  }
  public getName() {
    return this.name;
  }

  // one short line for the `help` list
  public setDescription(description: string) {
    this.description = description;
    return this;
  }
  public getDescription() {
    return this.description;
  }

  public getFormat() {
    return this.format;
  }

  public isImpromptu() {
    return false;
  }

  public isListed() {
    return true;
  }

  public testMatch(input: string) {
    return input.match(/^$/);
  }

  public inputMatches() {
    return this.testMatch(this.input) !== null;
  }

  public help() {
    return `Type \`${this.name}\` and see what happens...`;
  }

  public async getResponse(): Promise<string> {
    return 'Nothing to say.';
  }

  public async getRandom() {
    return this.getResponse();
  }

  public async runKeyword(): Promise<string> {
    const needsHelpMatches = this.input.match(/ help$/);
    if (needsHelpMatches !== null) {
      return this.help();
    }

    return this.getResponse();
  }
}
