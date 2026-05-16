import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, Loader } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { chatService } from '../../services/ChatAssistantService';
import { useStrategyStore } from '../../store/useStrategyStore';
import { useExposureStore } from '../../store/useExposureStore';
import { useClientStore } from '../../store/useClientStore';
import { ChatMessage, ChatContext } from '../../types';

const PAGE_NAMES: Record<string, string> = {
  '/terminal': 'terminal',
  '/exposures': 'exposures',
  '/strategy': 'strategy',
  '/settings': 'settings',
  '/derivatives': 'derivatives',
};

export const ChatBot: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Ciao! Sono l\'assistente AI di **Hedge AI**. Posso aiutarti con strategie di copertura, derivati e navigazione della piattaforma. Come posso aiutarti?',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const activeStrategy = useStrategyStore((s) => s.activeStrategy);
  const activeClientId = useClientStore((s) => s.activeClientId);
  const exposures = useExposureStore((s) => s.getExposures(activeClientId));

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: Math.random().toString(36).substring(2),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    const ctx: ChatContext = {
      activeStrategy: activeStrategy ?? undefined,
      currentPage: PAGE_NAMES[location.pathname] ?? 'terminal',
      exposures,
    };

    const response = await chatService.sendMessage(text, ctx);
    setMessages((prev) => [...prev, response]);
    setLoading(false);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (location.pathname === '/contacts') return null;

  return (
    <>
      {/* Floating button */}
      <button
        className="chat-fab"
        onClick={() => setOpen((o) => !o)}
        aria-label="Open chat assistant"
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="chat-panel">
          <div className="chat-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bot size={16} color="var(--accent)" />
              <span style={{ fontWeight: 600, fontSize: 13 }}>AI Assistant</span>
            </div>
            <span className="badge badge-live" style={{ fontSize: 10 }}>ONLINE</span>
          </div>

          <div className="chat-messages">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={['chat-message', msg.role === 'user' ? 'chat-message-user' : 'chat-message-assistant'].join(' ')}
              >
                {msg.role === 'assistant' && (
                  <div className="chat-message-icon">
                    <Bot size={12} color="var(--accent)" />
                  </div>
                )}
                <div className="chat-message-bubble">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              </div>
            ))}
            {loading && (
              <div className="chat-message chat-message-assistant">
                <div className="chat-message-icon">
                  <Bot size={12} color="var(--accent)" />
                </div>
                <div className="chat-message-bubble chat-typing">
                  <Loader size={12} className="spin" />
                  <span>Elaborazione...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="chat-input-area">
            <input
              type="text"
              className="chat-input"
              placeholder="Scrivi un messaggio..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              disabled={loading}
            />
            <button
              className="chat-send-btn"
              onClick={sendMessage}
              disabled={loading || !input.trim()}
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
