// Liste des langages proposés.
// "value" est le nom que Monaco comprend, "label" est le texte affiché.
const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
]

// Liste déroulante pour choisir le langage.
// - language : le langage actuellement choisi
// - onChange : fonction appelée avec le nouveau langage quand l'utilisateur change de choix
function LanguageSelector({ language, onChange }) {
  return (
    <label className="language-selector" aria-label="Langage">
      <select value={language} onChange={(e) => onChange(e.target.value)}>
        {LANGUAGES.map((lang) => (
          <option key={lang.value} value={lang.value}>
            {lang.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export default LanguageSelector
