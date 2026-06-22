import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

export default function AI() {
  const navigate = useNavigate();
  const { userId } = useSelector(state => state.user);
  
  const [messages, setMessages] = useState([
    { 
      role: 'assistant', 
      content: "Hello! I am your AI Financial Advisor. I have access to your monthly totals, budget limits, active savings goals, and debts (securely summarized without any individual description details). How can I assist you today?"
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const suggestionPrompts = [
    "Analyze my monthly spending and suggest improvements",
    "Create a budget based on my expenses",
    "Detect any overspending categories in my finances",
    "Predict my end-of-month balance"
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = async (textToSend) => {
    const query = textToSend || input;
    if (!query.trim() || loading) return;

    // Add user message
    const updatedMessages = [...messages, { role: 'user', content: query }];
    setMessages(updatedMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await window.api.askAI(userId, query);
      if (res.success) {
        if (res.answer === 'API_KEY_MISSING') {
          setMessages(prev => [...prev, { 
            role: 'assistant', 
            content: "API KEY MISSING: Please configure your OpenAI API Key in the Settings page to enable the AI Financial Assistant. Don't worry, your key is stored 100% locally in your SQLite database." 
          }]);
        } else {
          setMessages(prev => [...prev, { role: 'assistant', content: res.answer }]);
        }
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${res.error}` }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Failed to connect: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  // Safe and simple Markdown parser
  const renderFormattedContent = (text) => {
    if (!text) return '';
    
    // Replace API Key Missing with a clickable link
    if (text.startsWith("API KEY MISSING")) {
      return (
        <div>
          <p className="text-warning fw-bold mb-2">
            <i className="bi bi-shield-exclamation me-2 fs-5"></i>
            OpenAI API Key Not Found
          </p>
          <p className="small mb-3">To use the AI Assistant, you must enter a valid OpenAI API key. This key will be stored securely on your local device.</p>
          <button onClick={() => navigate('/settings')} className="btn btn-sm btn-outline-info">
            <i className="bi bi-gear me-1"></i> Go to Settings
          </button>
        </div>
      );
    }

    // Convert simple markdown headings, lists, bold text to JSX elements
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      let trimmed = line.trim();
      
      // Headers
      if (trimmed.startsWith('### ')) {
        return <h6 key={idx} className="fw-bold mt-3 text-info">{trimmed.replace('### ', '')}</h6>;
      }
      if (trimmed.startsWith('## ')) {
        return <h5 key={idx} className="fw-bold mt-3 text-info" style={{ fontFamily: 'var(--font-display)' }}>{trimmed.replace('## ', '')}</h5>;
      }
      if (trimmed.startsWith('# ')) {
        return <h4 key={idx} className="fw-extrabold mt-3 text-info" style={{ fontFamily: 'var(--font-display)' }}>{trimmed.replace('# ', '')}</h4>;
      }

      // Bullet items
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        const itemText = trimmed.substring(2);
        return (
          <li key={idx} className="ms-3 mb-1 small">
            {parseBoldText(itemText)}
          </li>
        );
      }

      // Standard paragraphs
      if (trimmed === '') return <div key={idx} style={{ height: '10px' }}></div>;
      
      return <p key={idx} className="mb-2 small">{parseBoldText(line)}</p>;
    });
  };

  // Helper to parse **bold** words
  const parseBoldText = (text) => {
    const parts = text.split(/\*\*(.*?)\*\*/g);
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return <strong key={index} className="text-white">{part}</strong>;
      }
      return part;
    });
  };

  return (
    <div className="container-fluid animate-fade-in p-0">
      {/* Header Panel */}
      <div className="mb-4">
        <h1 className="fw-extrabold text-white mb-0" style={{ fontFamily: 'var(--font-display)' }}>AI Financial Assistant</h1>
        <p className="text-muted mb-0">Ask questions and receive budget optimizations powered by OpenAI</p>
      </div>

      <div className="row g-4">
        {/* Suggestion Chips */}
        <div className="col-12 col-xl-3 order-xl-last">
          <div className="finance-card">
            <h6 className="fw-bold mb-3 text-info"><i className="bi bi-lightbulb-fill me-2"></i>Quick Questions</h6>
            <div className="d-flex flex-column gap-2">
              {suggestionPrompts.map((prompt, idx) => (
                <button 
                  key={idx}
                  onClick={() => handleSend(prompt)}
                  disabled={loading}
                  className="btn btn-sm text-start p-2.5 rounded bg-secondary bg-opacity-25 text-secondary-text hover-glow border-0"
                  style={{ fontSize: '0.85rem', lineHeight: '1.4' }}
                >
                  <i className="bi bi-chat-left-text me-2 text-info"></i>
                  {prompt}
                </button>
              ))}
            </div>
            <hr className="my-3" style={{ borderColor: 'var(--border-color)' }} />
            <p className="text-muted small mb-0">
              <i className="bi bi-shield-lock-fill me-1"></i>
              <strong>Privacy Notice:</strong> The assistant does not read individual transaction descriptions or private notes, ensuring your raw text details never leave your computer.
            </p>
          </div>
        </div>

        {/* Chat Window */}
        <div className="col-12 col-xl-9">
          <div className="chat-container">
            {/* Messages body */}
            <div className="chat-messages">
              {messages.map((msg, idx) => (
                <div key={idx} className={`chat-bubble ${msg.role}`}>
                  {msg.role === 'assistant' ? (
                    renderFormattedContent(msg.content)
                  ) : (
                    <p className="mb-0">{msg.content}</p>
                  )}
                </div>
              ))}
              
              {loading && (
                <div className="chat-bubble assistant">
                  <div className="d-flex align-items-center gap-2 py-1">
                    <span className="spinner-grow spinner-grow-sm text-info" role="status"></span>
                    <span className="small text-muted">Smart Budget AI is analyzing your numbers...</span>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            {/* Input area */}
            <div className="chat-input-area">
              <form 
                onSubmit={(e) => { e.preventDefault(); handleSend(); }} 
                className="d-flex gap-2"
              >
                <input 
                  type="text"
                  className="form-control py-2.5"
                  placeholder="Ask a question (e.g. How can I increase my savings rate?)..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={loading}
                  style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}
                />
                <button 
                  type="submit" 
                  disabled={loading || !input.trim()}
                  className="btn btn-gradient px-4 d-flex align-items-center gap-2"
                  style={{ borderRadius: 'var(--radius-sm)' }}
                >
                  <i className="bi bi-send-fill"></i>
                  <span className="d-none d-sm-inline">Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .hover-glow {
          transition: all 0.2s ease;
        }
        .hover-glow:hover:not(:disabled) {
          background-color: var(--bg-card-hover) !important;
          color: var(--text-primary) !important;
          transform: translateX(2px);
        }
        .chat-bubble li {
          list-style-type: square;
        }
      `}</style>
    </div>
  );
}
