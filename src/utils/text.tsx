import React from 'react';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Highlights occurrences of `expression` (including common inflected stems like wince -> winced).
 * Returns React nodes safely without dangerouslySetInnerHTML.
 */
export function renderHighlightedText(text: string | null | undefined, expression: string): React.ReactNode {
  if (!text) return '';
  if (!expression.trim()) return text;

  const trimmed = expression.trim();
  const stem = trimmed.endsWith('e') && trimmed.length >= 5 ? trimmed.slice(0, -1) : trimmed;
  const regex = new RegExp(`(\\b${escapeRegExp(stem)}\\w*)`, 'gi');

  const parts = text.split(regex);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (idx % 2 === 1) {
      return (
        <mark key={idx} className="expr-mark">
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function snippetText(text: string | null | undefined, expression: string, maxLen = 90): string {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  if (!expression) return text.slice(0, maxLen) + '…';

  const idx = text.toLowerCase().indexOf(expression.toLowerCase());
  if (idx === -1) return text.slice(0, maxLen) + '…';

  const start = Math.max(0, idx - 30);
  const end = Math.min(text.length, idx + expression.length + 60);
  let result = text.slice(start, end);
  if (start > 0) result = '…' + result;
  if (end < text.length) result += '…';
  return result;
}

export function speakExpression(text: string, onStateChange?: (speaking: boolean) => void): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'en-US';
  utt.rate = 0.85;
  onStateChange?.(true);
  utt.onend = () => onStateChange?.(false);
  utt.onerror = () => onStateChange?.(false);
  window.speechSynthesis.speak(utt);
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEvent extends Event {
  results: {
    [index: number]: SpeechRecognitionResult;
  };
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  start: () => void;
}

export function startVoiceRecognition(
  lang: 'en-US' | 'ja-JP',
  callbacks: {
    onListeningChange: (listening: boolean) => void;
    onTranscript: (transcript: string) => void;
    onError: (message: string) => void;
  },
): void {
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!SR) {
    callbacks.onError('お使いのブラウザは音声入力に対応していません（Chrome / Safari HTTPS環境でお試しください）。');
    return;
  }
  const recognition = new SR();
  recognition.lang = lang;
  recognition.interimResults = false;
  recognition.onstart = () => callbacks.onListeningChange(true);
  recognition.onend = () => callbacks.onListeningChange(false);
  recognition.onresult = (e) => {
    const transcript = e.results?.[0]?.[0]?.transcript || '';
    if (transcript) callbacks.onTranscript(transcript);
  };
  recognition.onerror = (e) => {
    callbacks.onListeningChange(false);
    if (e.error === 'not-allowed') {
      callbacks.onError('マイクへのアクセスが許可されていません。');
    } else if (e.error === 'network') {
      callbacks.onError('音声認識にはインターネット接続が必要です。');
    } else {
      callbacks.onError(`音声入力エラー: ${e.error}`);
    }
  };
  try {
    recognition.start();
  } catch (err) {
    callbacks.onListeningChange(false);
    callbacks.onError(`音声入力を開始できませんでした: ${err instanceof Error ? err.message : String(err)}`);
  }
}
