import $ from 'jquery';
import type { ChatClient } from './chat_client';
import type { ChatResponse, UserFormat } from '../types';
import type { HistoryRecaller } from './history_recaller';
import { DisplayMessage, formatMessage } from './message_formatter';
import type { Speaker, Speech } from './speech';

// Commands handled in the page (speech, timers) that never reach the bot
export interface PageCommands {
  handleCommand(input: string): { message: string; spoken?: string; speaker?: Speaker } | null;
  helpLines(): string[];
}

/*
 * The chat UI (formerly public/js/ajax.js). Same behavior, except messages go
 * to the in-browser ChatClient instead of POST /chat.
 */
export class ChatView {
  public constructor(
    private readonly client: ChatClient,
    private readonly $userText: JQuery<HTMLElement>,
    private readonly $history: JQuery<HTMLElement>,
    private readonly $error: JQuery<HTMLElement>,
    private readonly historyRecaller: HistoryRecaller,
    private readonly speech: Speech,
    private readonly pageCommands: PageCommands[]
  ) {
    $('#chat').on('submit', this.handleSubmit());

    this.sendMessage('HELO', 'syn', (_message, response) => {
      this.updateHistory(this.$history, [response]);
    });
  }

  private prepareHistory($container: JQuery<HTMLElement>) {
    this.removeListeners();

    // clear space
    const $fresh = $(
      `<div id="history-user" aria-hidden="true"></div> <div id="history-bot" aria-live="polite"></div>`
    );
    $container.empty();
    $container.append($fresh);
  }

  private getOnCodeMouse(direction: 'enter' | 'leave') {
    return ({ target }: JQuery.TriggeredEvent) => {
      if (direction === 'enter') {
        $(target).addClass('codeHover');
        return;
      }
      $(target).removeClass('codeHover');
    };
  }

  private getOnCodeClick() {
    return ({ target }: JQuery.TriggeredEvent) => {
      const captureText = (target as HTMLElement).innerText;
      if (captureText) {
        // set it to the input
        this.$userText.val(captureText);
        this.$userText.trigger('focus');
      }
    };
  }

  private addListeners() {
    $('code').on({
      click: this.getOnCodeClick(),
      mouseenter: this.getOnCodeMouse('enter'),
      mouseleave: this.getOnCodeMouse('leave'),
    });
  }

  private removeListeners() {
    $('code').off();
  }

  // `spoken` overrides what's read out for the bot's message
  private updateHistory(
    $container: JQuery<HTMLElement>,
    messages: DisplayMessage[],
    spoken?: { text?: string; speaker?: Speaker }
  ) {
    this.prepareHistory($container);

    for (const message of messages) {
      const html = formatMessage(message);
      if (html) {
        const $html = $(html);
        const $userContainer = $container.find('#history-user');
        const $botContainer = $container.find('#history-bot');

        if (message.format === 'user') {
          $userContainer.append($html); // add to page
        } else {
          $botContainer.append($html); // add to page

          this.addListeners();
          // read it as displayed, unless told otherwise
          this.speech.speak(spoken?.text ?? $html.text(), spoken?.speaker ?? 'bot');
        }

        const fadeTo = message.format === 'user' ? 0 : 1200;
        $html.fadeTo(0, 0); // make invisible
        $html.fadeTo(fadeTo, 1); // make visible
      }
    }
  }

  // A bot message that isn't a reply, e.g. a timer going off
  public announce(text: string) {
    this.updateHistory(this.$history, [{ format: 'markdown', message: `⏰ ${text}` }], { text });
  }

  public showError(err: unknown) {
    console.error(err);

    const text = err instanceof Error ? err.message : String(err);
    const $alert = $('<div class="alert alert-danger" role="alert"></div>').text(`Error: ${text}`);

    this.$error.empty();
    this.$error.append($alert);
  }

  private sendMessage(
    messageText: string,
    messageFormat: UserFormat,
    callback: (message: DisplayMessage, response: ChatResponse) => void
  ) {
    const message = { format: messageFormat, message: messageText };

    this.client.send(messageText, messageFormat).then(
      (response) => {
        this.$error.empty();
        callback(message, response);
      },
      (err) => this.showError(err)
    );
  }

  // the page's own commands, in the same "- `command`: description" form as the bot's help
  private pageCommandsHelp() {
    const lines = this.pageCommands.flatMap((commands) => commands.helpLines()).map((line) => `- ${line}`);
    return `Speech and timer commands:\n\n${lines.join('\n')}`;
  }

  private handleSubmit() {
    return (e: JQuery.SubmitEvent) => {
      e.preventDefault();

      const messageText = String(this.$userText.val());
      if (messageText === '') {
        // prefill with last message, and stop
        this.$userText.val(this.historyRecaller.getEarlierText());
        return false;
      } else {
        this.historyRecaller.addHistory(messageText);
      }

      this.speech.speakUser(messageText);

      const userMessage: DisplayMessage = { format: 'user', message: messageText };
      let pageReply: ReturnType<PageCommands['handleCommand']> = null;
      for (const commands of this.pageCommands) {
        pageReply = commands.handleCommand(messageText);
        if (pageReply !== null) {
          break;
        }
      }
      if (pageReply !== null) {
        // page commands are handled here and never reach the bot
        this.$userText.val('');
        this.$error.empty();
        this.updateHistory(this.$history, [userMessage, { format: 'markdown', message: pageReply.message }], {
          text: pageReply.spoken,
          speaker: pageReply.speaker,
        });
        return undefined;
      }

      this.sendMessage(messageText, 'user', (message, response) => {
        this.$userText.val('');
        if (/^help$/i.test(messageText.trim()) && response.format === 'markdown') {
          response = { ...response, message: `${response.message}\n\n${this.pageCommandsHelp()}` };
        }
        this.updateHistory(this.$history, [message, response]);
      });
      return undefined;
    };
  }
}
