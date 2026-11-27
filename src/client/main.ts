import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';
import $ from 'jquery';
import { ChatClient } from './chat_client';
import { ChatView } from './chat_view';
import { HistoryRecaller } from './history_recaller';
import { Speech } from './speech';

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // e.g. storage blocked: the chat still works, it just won't remember you
  }
}

const UP_ARROW = 'ArrowUp';
const DOWN_ARROW = 'ArrowDown';

$(() => {
  const $userText = $('#userText');
  const $history = $('#history');
  const $error = $('#error');
  const historyRecaller = new HistoryRecaller();

  const storage = getStorage();
  const client = new ChatClient({ storage });
  const speech = new Speech({
    synth: 'speechSynthesis' in window ? window.speechSynthesis : null,
    Utterance: 'SpeechSynthesisUtterance' in window ? window.SpeechSynthesisUtterance : undefined,
    storage,
  });
  new ChatView(client, $userText, $history, $error, historyRecaller, speech);

  $userText.trigger('focus');

  $userText.on('keydown', (e) => {
    let setted = false;
    if (e.key === UP_ARROW) {
      $userText.val(historyRecaller.getEarlierText());
      setted = true;
    }
    if (e.key === DOWN_ARROW) {
      $userText.val(historyRecaller.getLaterText());
      setted = true;
    }
    return !setted;
  });
});
