const KEY = "pdf-export-options"

const DEFAULTS = {date: false, readingTime: false, name: false, email: false}

export const EXPORT_FIELDS = [
  {key: "date", label: "Fecha"},
  {key: "readingTime", label: "Tiempo de lectura"},
  {key: "name", label: "Nombre de usuario"},
  {key: "email", label: "Correo de usuario"},
]

export function loadExportOptions() {
  try {
    return {...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY))}
  } catch {
    return DEFAULTS
  }
}

export function saveExportOptions(options) {
  localStorage.setItem(KEY, JSON.stringify(options))
}
