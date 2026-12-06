import * as Y from 'yjs';
import { HocuspocusProvider } from '@hocuspocus/provider';

const token = process.env.TOKEN;
const noteId = process.env.NOTE_ID;
const url = process.env.COLLAB_URL || 'ws://localhost:1234';
const writeText = process.env.WRITE;

if (!token || !noteId) {
  console.error('Faltan TOKEN o NOTE_ID');
  process.exit(1);
}

const ydoc = new Y.Doc();
const text = ydoc.getText('content');

const timeout = setTimeout(() => {
  console.log('sin respuesta del servidor');
  process.exit(1);
}, 10000);

const provider = new HocuspocusProvider({
  url,
  name: noteId,
  document: ydoc,
  token,
  onSynced() {
    clearTimeout(timeout);
    console.log('sincronizado');
    console.log('texto actual:', JSON.stringify(text.toString()));

    if (writeText) {
      text.insert(text.length, writeText);
      console.log('escrito:', JSON.stringify(writeText));
    }

    setTimeout(() => {
      provider.destroy();
      process.exit(0);
    }, 3000);
  },
  onAuthenticationFailed({ reason }) {
    clearTimeout(timeout);
    console.log('autenticacion rechazada:', reason);
    process.exit(1);
  },
});
