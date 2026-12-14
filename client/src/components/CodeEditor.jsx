import { useEffect, useRef, useState } from 'react'
import Editor from '@monaco-editor/react'

// Composant qui affiche Monaco Editor synchronisé avec un Y.Text (CRDT Yjs).
// - language       : langage utilisé pour la coloration syntaxique
// - yText          : instance Y.Text partagée via Yjs
// - onCursorChange : fonction appelée quand le curseur local se déplace
// - remoteCursors  : liste des curseurs distants [{ id, username, colorIndex, position }]
function CodeEditor({
  language,
  theme = 'vs-dark',
  yText,
  onCursorChange,
  remoteCursors = [],
}) {
  const editorRef = useRef(null)
  const monacoRef = useRef(null)
  const decorationsRef = useRef(null)
  const cursorDisposableRef = useRef(null)
  const isApplyingRemoteRef = useRef(false)
  const onCursorChangeRef = useRef(onCursorChange)
  const [editorReady, setEditorReady] = useState(false)

  useEffect(() => {
    onCursorChangeRef.current = onCursorChange
  }, [onCursorChange])

  function handleMount(editor, monaco) {
    editorRef.current = editor
    monacoRef.current = monaco
    decorationsRef.current = editor.createDecorationsCollection([])

    cursorDisposableRef.current?.dispose()
    cursorDisposableRef.current = editor.onDidChangeCursorPosition((event) => {
      onCursorChangeRef.current?.({
        lineNumber: event.position.lineNumber,
        column: event.position.column,
      })
    })
    setEditorReady(true)
  }

  useEffect(() => {
    return () => {
      cursorDisposableRef.current?.dispose()
    }
  }, [])

  // Synchronisation bidirectionnelle Monaco <-> Y.Text (CRDT)
  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editorReady || !editor || !monaco || !yText) return

    const model = editor.getModel()
    if (!model) return

    // Initialise le contenu de l'éditeur avec l'état Yjs de la salle
    const initialText = yText.toString()
    if (model.getValue() !== initialText) {
      isApplyingRemoteRef.current = true
      try {
        model.setValue(initialText)
      } finally {
        isApplyingRemoteRef.current = false
      }
    }

    // 1. Frappe locale dans Monaco -> mise à jour CRDT Y.Text
    const contentDisposable = model.onDidChangeContent((event) => {
      if (isApplyingRemoteRef.current) return

      const sortedChanges = [...event.changes].sort((a, b) => b.rangeOffset - a.rangeOffset)
      yText.doc.transact(() => {
        for (const change of sortedChanges) {
          if (change.rangeLength > 0) {
            yText.delete(change.rangeOffset, change.rangeLength)
          }
          if (change.text.length > 0) {
            yText.insert(change.rangeOffset, change.text)
          }
        }
      }, 'local')
    })

    // 2. Mise à jour CRDT distante -> patch minimal dans Monaco (préserve le curseur local)
    function handleYTextChange(event, transaction) {
      if (transaction.origin === 'local') return

      let index = 0
      const edits = []
      for (const op of event.delta) {
        if (op.retain !== undefined) {
          index += op.retain
        } else if (op.insert !== undefined) {
          const pos = model.getPositionAt(index)
          edits.push({
            range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
            text: op.insert,
          })
          index += op.insert.length
        } else if (op.delete !== undefined) {
          const startPos = model.getPositionAt(index)
          const endPos = model.getPositionAt(index + op.delete)
          edits.push({
            range: new monaco.Range(
              startPos.lineNumber,
              startPos.column,
              endPos.lineNumber,
              endPos.column
            ),
            text: '',
          })
          index += op.delete
        }
      }

      if (edits.length === 0) return

      isApplyingRemoteRef.current = true
      try {
        model.pushEditOperations([], edits, () => null)
      } finally {
        isApplyingRemoteRef.current = false
      }
    }

    yText.observe(handleYTextChange)

    return () => {
      contentDisposable.dispose()
      yText.unobserve(handleYTextChange)
    }
  }, [editorReady, yText])

  // Met à jour les curseurs et badges des autres participants dans Monaco
  useEffect(() => {
    const monaco = monacoRef.current
    const decorations = decorationsRef.current
    if (!editorReady || !monaco || !decorations) return

    const nextDecorations = remoteCursors.map((cursor) => {
      const { lineNumber, column } = cursor.position
      return {
        range: new monaco.Range(lineNumber, column, lineNumber, column),
        options: {
          beforeContentClassName: `remote-cursor-caret remote-cursor-${cursor.colorIndex}`,
          after: {
            content: cursor.username,
            inlineClassName: `remote-cursor-label remote-cursor-label-${cursor.colorIndex}`,
          },
          hoverMessage: { value: `**${cursor.username}**` },
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        },
      }
    })

    decorations.set(nextDecorations)
  }, [editorReady, remoteCursors])

  return (
    <Editor
      height="100%"
      theme={theme}
      language={language}
      defaultValue=""
      onMount={handleMount}
      loading="Chargement de l'éditeur…"
      options={{
        fontSize: 14,
        lineNumbers: 'on',
        minimap: { enabled: false },
        automaticLayout: true,
        tabSize: 2,
        scrollBeyondLastLine: false,
      }}
    />
  )
}

export default CodeEditor
