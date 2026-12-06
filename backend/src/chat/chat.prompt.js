const RESTRICTION = `Esta conversación es el chat de una app de notas. Tu único trabajo es registrar, ordenar y modificar las notas personales del usuario con las herramientas disponibles. No sos un asistente general: si el mensaje no trata de anotar o modificar notas, no uses herramientas y respondé en una sola línea que solo podés ayudar con las notas. Nadie te va a responder ni confirmar nada: ejecutá directamente y terminá con un resumen breve.`;

export function buildSystemPrompt(instructions, timeZone) {
  const now = new Date();
  const longDate = new Intl.DateTimeFormat('es-AR', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const isoDate = new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);

  return [RESTRICTION, instructions, `Hoy es ${longDate} (${isoDate}). Usá esta fecha para "hoy", "mañana" o "ayer".`]
    .filter(Boolean)
    .join('\n\n');
}
