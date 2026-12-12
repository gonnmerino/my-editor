const dayFormat = new Intl.DateTimeFormat("es", {day: "numeric", month: "short"})
const relative = new Intl.RelativeTimeFormat("es", {numeric: "auto"})

const UNITS = [
  {name: "day", seconds: 86400},
  {name: "hour", seconds: 3600},
  {name: "minute", seconds: 60},
]

export const shortDate = (value) => dayFormat.format(new Date(value))

export const dayLabel = (day) => dayFormat.format(new Date(`${day}T00:00:00`))

export function ago(value) {
  const seconds = (new Date(value) - Date.now()) / 1000
  const unit = UNITS.find(({seconds: size}) => Math.abs(seconds) >= size) ?? UNITS[2]
  return relative.format(Math.round(seconds / unit.seconds), unit.name)
}
