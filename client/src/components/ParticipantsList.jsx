import { getParticipantColor } from '../utils/colors.js'

const ROLE_LABELS = {
  host: 'Hôte',
  editor: 'Éditeur',
  viewer: 'Lecteur',
}

// Barre latérale : liste des participants connectés à la salle et gestion des rôles.
function ParticipantsList({
  participants,
  currentId,
  currentRole,
  typingUser,
  onPermissionChange,
}) {
  const isHost = currentRole === 'host'

  return (
    <section className="participants">
      <h2>Participants ({participants.length})</h2>
      <ul>
        {participants.map((p) => (
          <li key={p.id}>
            <span
              className="participant-dot"
              style={{ background: getParticipantColor(p.id) }}
              aria-hidden="true"
            />
            <span className="participant-name">
              {p.username}
              {p.id === currentId && <span className="participant-me"> (vous)</span>}
            </span>
            {isHost && p.id !== currentId && p.role !== 'host' ? (
              <select
                className="role-select"
                value={p.role || 'editor'}
                aria-label={`Rôle de ${p.username}`}
                onChange={(e) => onPermissionChange?.(p.id, e.target.value)}
              >
                <option value="editor">Éditeur</option>
                <option value="viewer">Lecteur</option>
              </select>
            ) : (
              <span className={`role-badge role-${p.role || 'editor'}`}>
                {ROLE_LABELS[p.role] || 'Éditeur'}
              </span>
            )}
          </li>
        ))}
      </ul>
      {typingUser && (
        <p className="typing-indicator">{typingUser} est en train d'écrire…</p>
      )}
    </section>
  )
}

export default ParticipantsList
