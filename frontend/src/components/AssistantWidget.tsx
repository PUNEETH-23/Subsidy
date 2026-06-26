import { useState, useRef, useEffect } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

type Message = {
  sender: 'user' | 'bot';
  text: string;
  time: string;
};

export default function AssistantWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'bot',
      text: 'Namaste! I am your AgriVerify AI assistant. I can explain your application status, details on schemes, or document requirements. How can I help you today?',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (open) {
      scrollToBottom();
    }
  }, [messages, open]);

  // Don't render for admins or non-authenticated users
  if (!user || user.role === 'admin') return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || busy) return;

    const userText = input.trim();
    setInput('');
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setMessages((prev) => [...prev, { sender: 'user', text: userText, time: timeStr }]);
    setBusy(true);

    try {
      const { data } = await api.post('/assistant/chat', { message: userText });
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: data.response,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (ex) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: 'I am unable to answer right now due to a network connection error. Please try again shortly.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, fontFamily: 'system-ui, sans-serif' }}>
      {/* Chat toggle button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #2E7D32 0%, #4CAF50 100%)',
            border: 'none',
            boxShadow: '0 4px 20px rgba(46, 125, 50, 0.4)',
            color: 'white',
            fontSize: 24,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'transform 0.2s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
        >
          💬
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div
          style={{
            width: 360,
            height: 480,
            borderRadius: 20,
            background: 'rgba(255, 255, 255, 0.95)',
            border: '1px solid rgba(226, 232, 240, 0.8)',
            boxShadow: '0 12px 40px rgba(0, 0, 0, 0.12)',
            backdropFilter: 'blur(16px)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '16px 20px',
              background: 'linear-gradient(135deg, #2E7D32 0%, #4CAF50 100%)',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 20 }}>🤖</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Farmer AI Assistant</div>
                <div style={{ fontSize: 10, color: '#C8E6C9' }}>Powered by Grok</div>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'white',
                fontSize: 20,
                cursor: 'pointer',
                opacity: 0.8,
              }}
            >
              ×
            </button>
          </div>

          {/* Messages list */}
          <div style={{ flex: 1, padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {messages.map((msg, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '80%',
                  background: msg.sender === 'user' ? '#2E7D32' : '#EEF2EA',
                  color: msg.sender === 'user' ? 'white' : '#263238',
                  padding: '10px 14px',
                  borderRadius: msg.sender === 'user' ? '16px 16px 2px 16px' : '16px 16px 16px 2px',
                  fontSize: 13,
                  lineHeight: 1.4,
                  boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                }}
              >
                <div>{msg.text}</div>
                <div
                  style={{
                    fontSize: 9,
                    color: msg.sender === 'user' ? '#C8E6C9' : '#607D8B',
                    textAlign: 'right',
                    marginTop: 4,
                  }}
                >
                  {msg.time}
                </div>
              </div>
            ))}
            {busy && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  background: '#EEF2EA',
                  color: '#607D8B',
                  padding: '8px 14px',
                  borderRadius: '16px 16px 16px 2px',
                  fontSize: 12,
                  fontStyle: 'italic',
                }}
              >
                Grok is thinking...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Disclaimer (Guardrail indicator) */}
          <div
            style={{
              padding: '6px 12px',
              background: 'rgba(255, 193, 7, 0.12)',
              borderTop: '1px solid rgba(255, 193, 7, 0.25)',
              borderBottom: '1px solid rgba(255, 193, 7, 0.25)',
              color: '#B45309',
              fontSize: 10,
              textAlign: 'center',
              lineHeight: 1.3,
            }}
          >
            ⚠️ Recommendations are advisory. Eligibility is verified strictly in code.
          </div>

          {/* Footer input form */}
          <form onSubmit={handleSend} style={{ display: 'flex', padding: 12, background: 'white', gap: 8 }}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about your status..."
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                fontSize: 13,
                outline: 'none',
              }}
              disabled={busy}
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                background: '#2E7D32',
                color: 'white',
                border: 'none',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
