import { useEffect, useRef, useState } from 'react'
import { getParticipantColor } from '../utils/colors.js'

// Panneau de discussion en temps réel dans la barre latérale droite.
function ChatPanel({ messages, currentId, onSendMessage }) {
  const [draft, setDraft] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  function handleSubmit(event) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    onSendMessage(text)
    setDraft('')
  }

  return (
    <section className="chat-panel">
      <h2>Chat</h2>
      <div className="chat-messages">
        {messages.length === 0 ? (
          <p className="chat-empty">Aucun message pour l'instant.</p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="chat-message">
              <span
                className="chat-author"
                style={{ color: getParticipantColor(msg.senderId) }}
              >
                {msg.username}
                {msg.senderId === currentId ? ' (vous)' : ''}
              </span>
              <span className="chat-text">{msg.text}</span>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
      <form className="chat-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Message…"
          maxLength={500}
        />
        <button type="submit" className="topbar-btn">
          Envoyer
        </button>
      </form>
    </section>
  )
}

export default ChatPanel
