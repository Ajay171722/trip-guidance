import React, { useEffect, useRef, useState } from 'react';
import './ChatBox.css';
import { FaComments, FaPaperPlane, FaTimes, FaTrashAlt } from 'react-icons/fa';
import { sendChatMessage } from '../../api';

const welcomeMessage = {
  role: 'assistant',
  content: 'Hello! I’m your TRIP travel assistant. Ask about destinations, food, budgets, or a day-by-day itinerary.'
};

const suggestedQuestions = [
  'Tell me about the Taj Mahal',
  'Plan a 5-day trip to Kerala',
  'What are the famous foods in Chennai?'
];

const renderInlineText = (text) => text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
  part.startsWith('**') && part.endsWith('**')
    ? <strong key={index}>{part.slice(2, -2)}</strong>
    : part
));

const renderMessage = (content) => content.split('\n').map((line, index) => {
  if (/^#{1,3}\s/.test(line)) {
    return <strong className="message-heading" key={index}>{renderInlineText(line.replace(/^#{1,3}\s/, ''))}</strong>;
  }
  if (/^\s*[-*]\s+/.test(line)) {
    return <span className="message-list-item" key={index}>{renderInlineText(line.replace(/^\s*[-*]\s+/, ''))}</span>;
  }
  if (/^\s*\d+[.)]\s+/.test(line)) {
    return <span className="message-list-item" key={index}>{renderInlineText(line.replace(/^\s*\d+[.)]\s+/, ''))}</span>;
  }
  return line ? <span className="message-paragraph" key={index}>{renderInlineText(line)}</span> : <br key={index} />;
});

const ChatBox = ({ demoMode = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([welcomeMessage]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const submitMessage = async (value) => {
    if (demoMode) return;
    const question = value.trim();
    if (!question || isTyping) return;

    const conversation = [
      ...messages.filter((message) => message.role !== 'error').slice(-8),
      { role: 'user', content: question }
    ];
    setMessages((current) => [...current, { role: 'user', content: question }]);
    setInputMessage('');
    setIsTyping(true);
    try {
      const { answer, sources } = await sendChatMessage(conversation);
      setMessages((current) => [...current, { role: 'assistant', content: answer, sources: sources || [] }]);
    } catch (error) {
      setMessages((current) => [...current, { role: 'error', content: error.message }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitMessage(inputMessage);
  };

  const clearConversation = () => {
    if (isTyping) return;
    setMessages([welcomeMessage]);
    setInputMessage('');
  };

  return (
    <div className={`chatbox-container${isOpen ? ' open' : ''}`}>
      <button
        className="chat-toggle"
        type="button"
        aria-label={isOpen ? 'Close travel assistant' : 'Open travel assistant'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? <FaTimes className="chat-toggle-icon" /> : <FaComments className="chat-toggle-icon" />}
      </button>

      <section className="chat-box" aria-label="TRIP travel assistant">
        <header className="chat-box-header">
          <h2 className="chat-box-header-title">
            <span className="chat-assistant-mark"><FaComments aria-hidden="true" /></span>
            <span>Travel Assistant<small>Answers grounded in TRIP destinations</small></span>
          </h2>
          <div className="chat-box-header-actions">
            <button type="button" className="chat-box-header-action" onClick={clearConversation} disabled={isTyping} aria-label="Clear conversation" title="Clear conversation">
              <FaTrashAlt aria-hidden="true" />
            </button>
            <button type="button" className="chat-box-header-action" aria-label="Close travel assistant" onClick={() => setIsOpen(false)}>
              <FaTimes aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="chat-box-messages" aria-live="polite" aria-label="Conversation">
          {messages.map((message, index) => (
            <article key={`${index}-${message.role}`} className={`message ${message.role}`}>
              {renderMessage(message.content)}
              {!!message.sources?.length && (
                <div className="message-sources">
                  <strong>Sources</strong>
                  {[...new Map(message.sources
                    .filter((source) => /^https?:\/\//i.test(source.url || ''))
                    .map((source) => [source.url, source])).values()].map((source) => (
                      <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                        {source.label || source.url}
                      </a>
                    ))}
                </div>
              )}
            </article>
          ))}
          {messages.length === 1 && (
            <div className="chat-suggestions" aria-label="Suggested questions">
              {suggestedQuestions.map((question) => (
                <button key={question} type="button" onClick={() => submitMessage(question)} disabled={isTyping || demoMode}>
                  {question}
                </button>
              ))}
            </div>
          )}
          {isTyping && (
            <div className="typing" role="status" aria-label="Travel assistant is typing">
              <span className="dot" /><span className="dot" /><span className="dot" />
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {demoMode && (
          <p className="chat-demo-notice" role="status">Chat responses require the backend and are disabled in Demo Mode.</p>
        )}
        <form className="chat-input" onSubmit={handleSubmit}>
          <input
            type="text"
            className="chat-input-field"
            placeholder="Ask about your next trip…"
            aria-label="Message the travel assistant"
            value={inputMessage}
            maxLength={2000}
            onChange={(event) => setInputMessage(event.target.value)}
            disabled={isTyping || demoMode}
          />
          <button type="submit" className="chat-input-submit" disabled={isTyping || demoMode || !inputMessage.trim()} aria-label="Send message">
            <FaPaperPlane aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </section>
    </div>
  );
};

export default ChatBox;
