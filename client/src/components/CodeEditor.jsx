import Editor from '@monaco-editor/react'

// Composant qui affiche Monaco Editor (le moteur d'édition de VS Code).
// - language : langage utilisé pour la coloration syntaxique
// - code     : texte affiché dans l'éditeur
// - onChange : fonction appelée avec le nouveau texte à chaque modification
//
// Anti-boucle (important pour le temps réel) :
// onChange est appelé UNIQUEMENT quand l'utilisateur tape au clavier.
// Quand le code change par le programme (prop "code" mise à jour après un message
// du serveur), @monaco-editor/react lève un drapeau interne pendant la mise à jour
// et n'appelle PAS onChange. Une modification reçue n'est donc jamais renvoyée au serveur.
function CodeEditor({ language, code, onChange }) {
  return (
    <Editor
      height="100%"
      theme="vs-dark"
      language={language}
      value={code}
      // Monaco peut renvoyer undefined si l'éditeur est vide : on le remplace par ''
      onChange={(value) => onChange(value ?? '')}
      loading="Chargement de l'éditeur…"
      options={{
        fontSize: 14,
        lineNumbers: 'on', // numéros de ligne
        minimap: { enabled: false }, // pas de mini-carte à droite (interface plus sobre)
        automaticLayout: true, // l'éditeur s'adapte quand la fenêtre change de taille
        tabSize: 2,
        scrollBeyondLastLine: false,
      }}
    />
  )
}

export default CodeEditor
