import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

function idOf(value) {
  if (!value) return '';
  return String(value._id || value);
}

function otherParticipants(conversation, userId) {
  return (conversation.participants || []).filter((participant) => idOf(participant) !== idOf(userId));
}

function conversationTitle(conversation, userId) {
  const names = otherParticipants(conversation, userId)
    .map((participant) => participant.name)
    .filter(Boolean);
  return names.join(', ') || 'Conversation';
}

export default function MessagesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedId = searchParams.get('c');
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(requestedId);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const logRef = useRef(null);
  const userId = idOf(user);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => idOf(conversation) === idOf(activeId)) || null,
    [conversations, activeId]
  );

  const loadConversations = async () => {
    const { data } = await api.get('/conversations');
    setConversations(data.data);
    return data.data;
  };

  const loadMessages = async (conversationId) => {
    if (!conversationId) return;
    const { data } = await api.get(`/conversations/${conversationId}/messages`);
    setMessages(data.data);
    await api.post(`/conversations/${conversationId}/read`);
  };

  useEffect(() => {
    const load = async () => {
      try {
        const items = await loadConversations();
        const preferred = requestedId && items.some((item) => idOf(item) === requestedId)
          ? requestedId
          : items[0]?._id || null;
        setActiveId(preferred);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!activeId) return undefined;
    let cancelled = false;

    const refresh = async () => {
      if (cancelled || document.hidden) return;
      try {
        await loadMessages(activeId);
        if (!cancelled) await loadConversations();
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      }
    };

    refresh();
    const timer = setInterval(refresh, 3000);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [activeId]);

  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    log.scrollTop = log.scrollHeight;
  }, [messages, activeId]);

  const openConversation = (conversationId) => {
    setActiveId(conversationId);
    setSearchParams({ c: conversationId }, { replace: true });
  };

  const send = async (e) => {
    e.preventDefault();
    if (!body.trim() || !activeId || sending) return;
    setSending(true);
    setError('');
    try {
      await api.post(`/conversations/${activeId}/messages`, { body });
      setBody('');
      await loadMessages(activeId);
      await loadConversations();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="messages-page">
      <PageHeader title="Messages" subtitle="Talk with lenders and borrowers on your campus." />
      <ErrorBanner message={error} />
      {loading ? (
        <ItemGridSkeleton count={2} />
      ) : conversations.length === 0 ? (
        <EmptyState title="No conversations" description="Open an item and message the owner to start." />
      ) : (
        <div className="messages-inbox">
          <aside className="messages-sidebar" aria-label="Conversations">
            <h2>Conversations</h2>
            <ul>
              {conversations.map((conversation) => {
                const title = conversationTitle(conversation, userId);
                const selected = idOf(conversation) === idOf(activeId);
                return (
                  <li key={conversation._id}>
                    <button
                      type="button"
                      className={`messages-contact${selected ? ' active' : ''}`}
                      aria-current={selected ? 'true' : undefined}
                      onClick={() => openConversation(conversation._id)}
                    >
                      <strong>{title}</strong>
                      {conversation.item?.title ? <span>{conversation.item.title}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
          <div className="messages-thread">
            <header className="messages-thread__head">
              <h2>{activeConversation ? conversationTitle(activeConversation, userId) : 'Conversation'}</h2>
              {activeConversation?.item?.title ? <p>{activeConversation.item.title}</p> : null}
            </header>
            <ul className="messages-log" ref={logRef}>
              {messages.length === 0 ? (
                <li className="messages-log__empty">No messages yet. Send the first one below.</li>
              ) : (
                messages.map((message) => {
                  const mine = idOf(message.sender) === userId;
                  return (
                    <li
                      key={message._id}
                      className={`message-bubble${mine ? ' message-bubble--mine' : ''}`}
                    >
                      <strong>{mine ? 'You' : message.sender?.name || 'Campus member'}</strong>
                      <p>{message.body}</p>
                    </li>
                  );
                })
              )}
            </ul>
            <form className="messages-composer" onSubmit={send}>
              <label htmlFor="message-body">Message</label>
              <textarea
                id="message-body"
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a message"
              />
              <button type="submit" className="btn small" disabled={sending || !body.trim()}>
                {sending ? 'Sending…' : 'Send'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
