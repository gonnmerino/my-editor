import * as Y from "yjs"

export const currentVector = (ydoc) => Y.decodeStateVector(Y.encodeStateVector(ydoc))

export const vectorFromBase64 = (value) => Y.decodeStateVector(Uint8Array.from(atob(value), (char) => char.charCodeAt(0)))

export const covers = (saved, current) => [...current].every(([client, clock]) => (saved.get(client) ?? 0) >= clock)
