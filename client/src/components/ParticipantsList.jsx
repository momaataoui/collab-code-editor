import { getParticipantColor } from '../utils/colors.js'

// Barre latérale : liste des participants connectés à la salle.
// - participants : [{ id, username }, ...] (reçu du serveur avec "participants-update")
// - currentId    : l'id de notre propre connexion, pour afficher "(vous)"
// - typingUser   : nom du participant en train d'écrire (ou vide)
function ParticipantsList({ participants, currentId, typingUser }) {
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
            {p.username}
            {p.id === currentId && <span className="participant-me"> (vous)</span>}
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
