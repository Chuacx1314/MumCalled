export type SpeakFn = (
  text: string,
  options?: any,
  onStart?: () => void,
  onEnd?: () => void
) => void;

export interface SpeechQueue {
  enqueue: (
    text: string,
    options?: any,
    onStart?: () => void,
    onEnd?: () => void
  ) => void;
  clear: () => void;
}

export function createSpeechQueue(speak: SpeakFn): SpeechQueue {
  type QueueItem = {
    text: string;
    options?: any;
    onStart?: () => void;
    onEnd?: () => void;
  };

  let queue: QueueItem[] = [];
  let isSpeaking = false;
  let currentToken = 0;

  function processNext() {
    if (queue.length === 0) {
      isSpeaking = false;
      return;
    }
    isSpeaking = true;
    const item = queue.shift()!;
    const token = ++currentToken;

    speak(
      item.text,
      item.options,
      item.onStart,
      () => {
        try {
          item.onEnd?.();
        } finally {
          if (token === currentToken) {
            processNext();
          }
        }
      }
    );
  }

  function enqueue(
    text: string,
    options?: any,
    onStart?: () => void,
    onEnd?: () => void
  ) {
    queue.push({ text, options, onStart, onEnd });
    if (!isSpeaking) {
      processNext();
    }
  }

  function clear() {
    queue = [];
    isSpeaking = false;
    currentToken++;
  }

  return { enqueue, clear };
}
