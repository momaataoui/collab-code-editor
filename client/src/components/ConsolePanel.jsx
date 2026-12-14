import { CloseIcon, TerminalIcon } from './Icons.jsx'

// Console de sortie partagée entre tous les participants de la salle.
function ConsolePanel({ output, running, onClose, onClear }) {
  return (
    <section className="console-panel">
      <div className="console-header">
        <span className="console-title">
          <TerminalIcon size={13} />
          <span>Console partagée</span>
          {running && <em className="console-running">Exécution ({running.language})…</em>}
          {!running && output && (
            <>
              <span className="console-meta">
                {output.username} • {output.language} • {output.durationMs} ms
              </span>
              <span className={`exit-badge ${output.exitCode === 0 ? 'ok' : 'err'}`}>
                exit {output.exitCode}
              </span>
            </>
          )}
        </span>
        <div className="console-actions">
          <button type="button" className="topbar-btn" onClick={onClear}>
            Effacer
          </button>
          <button
            type="button"
            className="topbar-btn topbar-btn-icon"
            aria-label="Fermer la console"
            onClick={onClose}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      </div>

      <pre className="console-body">
        {!output && !running && (
          <span className="console-empty">
            Cliquez sur « Exécuter » pour lancer le code.
          </span>
        )}
        {output?.stdout}
        {output?.stderr && <span className="console-stderr">{output.stderr}</span>}
        {output && !output.stdout && !output.stderr && (
          <span className="console-empty">(Aucune sortie)</span>
        )}
      </pre>
    </section>
  )
}

export default ConsolePanel
