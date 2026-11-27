// Remembers the last 25 things the user typed, for the up/down arrow keys
const KEY = 'user_messages';
const MAX = 25;

export class HistoryRecaller {
  private userMessages: string[] = [];
  private pointer = -1;

  public constructor() {
    try {
      const stored = localStorage.getItem(KEY);
      if (stored != null) {
        this.userMessages = JSON.parse(stored);
      }
    } catch {
      this.userMessages = [];
    }
  }

  public addHistory(text: string) {
    this.userMessages.unshift(text);
    this.save();
  }

  public getLaterText() {
    this.pointer = Math.max(0, this.pointer - 1);
    return this.userMessages[this.pointer] || '';
  }

  public getEarlierText() {
    this.pointer = Math.min(this.userMessages.length - 1, this.pointer + 1);
    return this.userMessages[this.pointer] || '';
  }

  private save() {
    this.userMessages.length = Math.min(MAX, this.userMessages.length);
    this.pointer = -1;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.userMessages));
    } catch {
      // storage blocked: history only lasts for this page load
    }
  }
}
