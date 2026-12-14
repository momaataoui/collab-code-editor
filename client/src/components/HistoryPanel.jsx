import { useState } from 'react'
import { CloseIcon, HistoryIcon } from './Icons.jsx'

// Panneau d'historique des versions : sauvegarder un instantané et restaurer une version.
function HistoryPanel({ versions, canEdit, onSaveVersion, onRestoreVersion, onClose }) {
  const [label, setLabel] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    onSaveVersion(label.trim() || 'Instantané')
    setLabel('')
  }

  return (
    <div className="history-drawer">
      <div className="history-header">
        <h2>
          <HistoryIcon size={14} />
          Historique ({versions.length})
        </h2>
        <button
          type="button"
          className="topbar-btn topbar-btn-icon"
          aria-label="Fermer l'historique"
          onClick={onClose}
        >
          <CloseIcon size={12} />
        </button>
      </div>

      {canEdit && (
        <form className="history-form" onSubmit={handleSubmit}>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Nom de la version…"
            maxLength={80}
          />
          <button type="submit" className="topbar-btn">
            Sauvegarder
          </button>
        </form>
      )}

      <ul className="history-list">
        {versions.length === 0 ? (
          <li className="chat-empty">Aucune version enregistrée.</li>
        ) : (
          [...versions].reverse().map((v) => (
            <li key={v._id} className="history-item">
              <div className="history-info">
                <strong>{v.label}</strong>
                <span>
                  {v.savedBy} • {new Date(v.createdAt).toLocaleTimeString()}
                </span>
              </div>
              {canEdit && (
                <button
                  type="button"
                  className="topbar-btn"
                  onClick={() => onRestoreVersion(v._id)}
                >
                  Restaurer
                </button>
              )}
            </li>
          ))
        )}
      </ul>
    </div>
  )
}

export default HistoryPanel
