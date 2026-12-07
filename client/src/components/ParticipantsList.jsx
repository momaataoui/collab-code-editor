// Barre latérale : liste des participants connectés à la salle.
// - participants : [{ id, username }, ...] (reçu du serveur avec "participants-update")
// - currentId    : l'id de notre propre connexion, pour afficher "(vous)"
function ParticipantsList({ participants, currentId }) {
  return (
    <aside className="participants">
      <h2>Participants ({participants.length})</h2>
      <ul>
        {participants.map((p) => (
          <li key={p.id}>
            <span className="participant-dot" aria-hidden="true" />
            {p.username}
            {p.id === currentId && <span className="participant-me"> (vous)</span>}
          </li>
        ))}
      </ul>
    </aside>
  )
}

export default ParticipantsList
