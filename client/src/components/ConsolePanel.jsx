// Console de sortie partagée entre tous les participants de la salle.
function ConsolePanel({ output, running, onClose, onClear }) {
  return (
    <section className="console-panel">
      <div className="console-header">
        <span>
          Console partagée
          {running && <em className="console-running"> — Exécution ({running.language})…</em>}
          {!running && output && (
            <span className="console-meta">
              {' '}
              — {output.username} ({output.language}, {output.durationMs} ms, code{' '}
              {output.exitCode})
            </span>
          )}
        </span>
        <div className="console-actions">
          <button type="button" className="topbar-btn" onClick={onClear}>
            Effacer
          </button>
          <button type="button" className="topbar-btn" onClick={onClose}>
            ✕
          </button>
        </div>
      </div>

      <pre className="console-body">
        {!output && !running && 'Cliquez sur « Exécuter ▶ » pour lancer le code.'}
        {output?.stdout}
        {output?.stderr && <span className="console-stderr">{output.stderr}</span>}
        {output && !output.stdout && !output.stderr && '(Aucune sortie)'}
      </pre>
    </section>
  )
}

export default ConsolePanel
