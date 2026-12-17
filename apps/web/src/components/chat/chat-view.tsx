'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { AlertCircle, ArrowDown, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react';
import { Button } from '@/components/ui/button';
import { handleAuthFailure } from '@/lib/handle-auth-failure';
import {
  textOfParts,
  type ChatRequest,
  type ChatUIMessage,
} from '@/lib/chat/message';
import { loadOlderMessagesAction } from '@/server/chat/actions';
import { Composer } from './composer';
import { MessageItem } from './message-item';
import { MESSAGE_ROLE, isChatBusy } from '@/lib/chat/constants';

const createdChats = new Map<string, ChatUIMessage[]>();

function takeCreatedChat(chatId: string | null): ChatUIMessage[] | undefined {
  if (!chatId) return undefined;
  const messages = createdChats.get(chatId);
  createdChats.delete(chatId);
  return messages;
}

function errorText(error: Error | undefined): string | null {
  if (!error) return null;
  try {
    const parsed = JSON.parse(error.message) as { message?: unknown };
    if (typeof parsed.message === 'string') return parsed.message;
  } catch {
    return error.message || 'Something went wrong.';
  }
  return error.message || 'Something went wrong.';
}

function lastUserText(messages: ChatUIMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message?.role !== MESSAGE_ROLE.user) continue;
    return message.parts
      .flatMap((part) => (part.type === 'text' ? [part.text] : []))
      .join('\n');
  }
  return null;
}

export function ChatView({
  chatId: initialChatId,
  initialMessages,
  initialHasMore,
}: {
  chatId: string | null;
  initialMessages: ChatUIMessage[];
  initialHasMore: boolean;
}) {
  const router = useRouter();
  const [chatId, setChatId] = useState(initialChatId);
  const chatIdRef = useRef(initialChatId);
  const [instanceId] = useState(() => initialChatId ?? crypto.randomUUID());
  const [startMessages] = useState(
    () => takeCreatedChat(initialChatId) ?? initialMessages,
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const restoreFrom = useRef<number | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [olderError, setOlderError] = useState<string | null>(null);
  const [loadingOlder, startLoadingOlder] = useTransition();

  const transport = useMemo(
    () =>
      new DefaultChatTransport<ChatUIMessage>({
        api: '/api/chat',
        prepareSendMessagesRequest: ({ messages, body }) => ({
          body: {
            chatId: (body as Partial<ChatRequest> | undefined)?.chatId,
            text: textOfParts(messages.at(-1)?.parts ?? []),
          } satisfies ChatRequest,
        }),
      }),
    [],
  );

  const {
    messages,
    setMessages,
    sendMessage,
    status: chatStatus,
    stop,
    error,
    clearError,
  } = useChat<ChatUIMessage>({
    id: instanceId,
    messages: startMessages,
    transport,
    onData: (part) => {
      if (part.type === 'data-status') setStatus(part.data.label);
      if (part.type === 'data-chat') {
        chatIdRef.current = part.data.id;
        setChatId(part.data.id);
        window.history.replaceState(null, '', `/chat/${part.data.id}`);
      }
    },
    onFinish: ({ messages: finished }) => {
      setStatus(null);
      if (initialChatId === null && chatIdRef.current) {
        createdChats.set(chatIdRef.current, finished);
      }
      router.refresh();
    },
    onError: () => setStatus(null),
  });

  const busy = isChatBusy(chatStatus);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (restoreFrom.current !== null) {
      el.scrollTop = el.scrollHeight - restoreFrom.current;
      restoreFrom.current = null;
      return;
    }
    if (stickToBottom.current) scrollToBottom();
  }, [messages, status, scrollToBottom]);

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    stickToBottom.current = near;
    setAtBottom(near);
  }

  function send(text: string) {
    stickToBottom.current = true;
    clearError();
    void sendMessage(
      { text },
      { body: { chatId: chatIdRef.current ?? undefined } },
    );
  }

  function retry() {
    const text = lastUserText(messages);
    if (!text) return;
    const lastUserIndex = messages.findLastIndex(
      (m) => m.role === MESSAGE_ROLE.user,
    );
    setMessages(messages.slice(0, lastUserIndex));
    send(text);
  }

  function loadOlder() {
    const first = messages[0];
    if (!first || !chatId) return;
    setOlderError(null);
    startLoadingOlder(async () => {
      const result = await loadOlderMessagesAction({
        chatId,
        beforeMessageId: first.id,
      });
      if (await handleAuthFailure(result, router)) return;
      if (!result.ok) {
        setOlderError(result.message ?? 'Could not load older messages.');
        return;
      }
      const el = scrollRef.current;
      restoreFrom.current = el ? el.scrollHeight - el.scrollTop : null;
      setHasMore(result.data.hasMore);
      setMessages((current) => [...result.data.messages, ...current]);
    });
  }

  const message = errorText(error);
  const lastId = messages.at(-1)?.id;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="relative min-h-0 flex-1 overflow-y-auto"
        data-testid="chat-scroll"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-8">
          {hasMore && (
            <div className="flex flex-col items-center gap-1">
              <Button
                variant="ghost"
                className="h-8 text-xs"
                onClick={loadOlder}
                disabled={loadingOlder}
              >
                {loadingOlder ? 'Loading…' : 'Load older messages'}
              </Button>
              {olderError && (
                <p className="text-xs text-danger">{olderError}</p>
              )}
            </div>
          )}
          {messages.length === 0 && !busy && (
            <p className="py-16 text-center text-sm text-fg-subtle">
              Say ciao to start practising.
            </p>
          )}
          {messages.map((item) => (
            <MessageItem
              key={item.id}
              message={item}
              streaming={busy && item.id === lastId}
            />
          ))}
          {busy && status && (
            <output
              className="block pl-11 text-xs text-fg-subtle italic"
              aria-live="polite"
            >
              {status}
            </output>
          )}
          {message && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p className="flex-1">{message}</p>
              <button
                type="button"
                onClick={retry}
                className="inline-flex items-center gap-1 font-medium hover:underline"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                Retry
              </button>
            </div>
          )}
        </div>
      </div>
      {!atBottom && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              stickToBottom.current = true;
              scrollToBottom('smooth');
            }}
            aria-label="Scroll to latest message"
            className="absolute -top-12 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-line-strong bg-surface-raised text-fg-muted shadow-overlay hover:text-fg"
          >
            <ArrowDown className="size-4" aria-hidden />
          </button>
        </div>
      )}
      <div className="px-6 pb-6">
        <Composer busy={busy} onSend={send} onStop={() => void stop()} />
      </div>
    </div>
  );
}
