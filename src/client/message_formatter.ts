import $ from 'jquery';
import jsrender from 'jsrender';
import markdownit from 'markdown-it';

// jsrender's browser build exports a function that attaches it to a jQuery
// instance (jQuery isn't a global when bundled)
const $r = typeof jsrender === 'function' ? jsrender($) : jsrender;
const md = markdownit(); // raw HTML in messages stays escaped (html: false)

// {{>message}} HTML-encodes; {{:message}} is only used for markdown-it output
$r.templates({
  user: `<p class="userMessageBody" data-template-type="user">{{>message}}</p>`,
  plain: `
    <div class="messageBody messagePlain" data-template-type="plain">
      <p>{{>message}}</p>
    </div>`,
  markdown: `<div class=" messageBody messageMarkdown" data-template-type="markdown">
      {{:message}}
    </div>`,
});

export interface DisplayMessage {
  format: string;
  message: string;
}

const formatters: Record<string, (message: DisplayMessage) => string> = {
  user: (message) => $r.render.user(message),
  plain: (message) => $r.render.plain(message),
  markdown: (message) =>
    $r.render.markdown({
      format: message.format,
      message: md.render(message.message),
    }),
};

export function formatMessage(message: DisplayMessage): string | undefined {
  const formatter = formatters[message.format];
  if (formatter) {
    return formatter(message);
  }
  return undefined;
}
