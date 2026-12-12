import {useEffect, useState} from "react";
import * as Y from "yjs";
import {btnPrimary, btnSoft, pageTitle} from "../utils/menuStyles.js";
import Tiptap from "../Tiptap.jsx";
import Icon from "./Icon.jsx";
import ShareMenu from "./ShareMenu.jsx";
import TopBar from "./TopBar.jsx";

function NoteEditor({note, changeName, changeContent, changeDescription, saveTitle}) {
  const [ydoc] = useState(() => new Y.Doc());
  const titleText = ydoc.getText("title");
  const [title, setTitle] = useState(note.title);
  const [status, setStatus] = useState("syncing");
  const readOnly = note.shared_role === "lector";

  useEffect(() => {
    const syncTitle = () => {
      const value = titleText.toString();
      setTitle(value);
      changeName(note.id, value);
    };
    titleText.observe(syncTitle);
    return () => titleText.unobserve(syncTitle);
  }, [titleText, note.id, changeName]);

  const handleTitle = (value) => {
    if (status === "live") {
      ydoc.transact(() => {
        titleText.delete(0, titleText.length);
        titleText.insert(0, value);
      });
      return;
    }
    setTitle(value);
    changeName(note.id, value);
    saveTitle(note.id, value);
  };

  return (
    <>
      <header className="mb-10 flex flex-col gap-2 sm:mb-12">
        <h1>
          <input
            className={`${pageTitle} w-full border-none bg-transparent outline-none placeholder:text-ink-faint disabled:bg-transparent`}
            placeholder="Sin título"
            value={title}
            disabled={readOnly || status === "syncing"}
            onChange={(e) => handleTitle(e.target.value)}
          />
        </h1>
        <input
          className="w-full border-none bg-transparent text-base font-semibold text-ink-faint outline-none placeholder:text-ink-faint disabled:bg-transparent"
          placeholder="Describí para qué sirve esta nota"
          value={note.description ?? ""}
          disabled={Boolean(note.shared_role)}
          onChange={(e) => changeDescription(note.id, e.target.value)}
        />
      </header>
      <Tiptap
        ydoc={ydoc}
        noteId={note.id}
        content={note.content}
        readOnly={readOnly}
        status={status}
        onStatusChange={setStatus}
        onContentChange={(markdown) => changeContent(note.id, markdown)}
      />
    </>
  );
}

const iconOnly = "max-sm:w-11 max-sm:px-0";

export default function NoteView({sidebarOpen, onOpenSidebar, currentNote, changeName, changeContent, changeDescription, saveTitle, onDelete, onShare, onMembers, shareInfo, onCloseShare}) {
  const isOwner = !currentNote.shared_role;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <TopBar sidebarOpen={sidebarOpen} onOpenSidebar={onOpenSidebar}>
        <p className={`pointer-events-none absolute inset-x-0 mx-auto flex w-fit items-center gap-1 text-xs font-semibold text-ink-faint transition-[translate] duration-700 ease-expo max-lg:hidden ${sidebarOpen ? "lg:-translate-x-36" : ""}`}>
          <Icon name="check" size={16}/>
          Guardado
        </p>

        {isOwner && (
          <div className="ml-auto flex items-center gap-2">
            <button type="button" aria-label="Accesos" onClick={() => onMembers(currentNote.id)} className={`${btnSoft} ${iconOnly}`}>
              <Icon name="users"/><span className="max-sm:hidden">Accesos</span>
            </button>
            <button type="button" aria-label="Eliminar" onClick={() => onDelete(currentNote.id)} className={`${btnSoft} ${iconOnly}`}>
              <Icon name="trash"/><span className="max-sm:hidden">Eliminar</span>
            </button>
            <button type="button" aria-label="Compartir" onClick={() => onShare(currentNote.id, "lector")} className={`${btnSoft} ${iconOnly}`}>
              <Icon name="share"/><span className="max-sm:hidden">Compartir</span>
            </button>
            <button type="button" aria-label="Colaborar" onClick={() => onShare(currentNote.id, "editor")} className={`${btnPrimary} ${iconOnly}`}>
              <Icon name="userPlus"/><span className="max-sm:hidden">Colaborar</span>
            </button>
          </div>
        )}
        {shareInfo && (
          <ShareMenu link={shareInfo.link} role={shareInfo.role} onClose={onCloseShare}/>
        )}
      </TopBar>

      <main className="flex-1 overflow-y-auto">
        <article className="mx-auto w-full max-w-[42.5rem] animate-rise px-4 pb-40 pt-4 sm:px-6">
          <NoteEditor key={currentNote.id} note={currentNote} changeName={changeName} changeContent={changeContent} changeDescription={changeDescription} saveTitle={saveTitle}/>
        </article>
      </main>
    </div>
  );
}
