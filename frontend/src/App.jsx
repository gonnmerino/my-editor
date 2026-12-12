import './App.css'
import Sidebar from "./components/Sidebar.jsx";
import NoteView from "./components/NoteView.jsx";
import {useCallback, useEffect, useRef, useState} from "react";
import Home from "./components/Home.jsx";
import Calendar from "./components/Calendar.jsx";
import {apiFetch} from "./utils/client.js";
import ConfirmDialog from "./components/ConfirmDialog.jsx";
import MembersDialog from "./components/MembersDialog.jsx";
import Dock from "./components/Dock.jsx";
import SearchDialog from "./components/SearchDialog.jsx";

const SYNC_INTERVAL_MS = 10000

const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches

async function fetchNotes() {
  const res = await apiFetch("/notes")
  if (!res.ok) return null
  const sharedRes = await apiFetch("/sharing/shared")
  return [...await res.json(), ...(sharedRes.ok ? await sharedRes.json() : [])]
}

export default function App() {
  const [activeNote, setActiveNote] = useState();
  const [notes, setNotes] = useState([]);
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [membersNoteId, setMembersNoteId] = useState(null);
  const [shareInfo, setShareInfo] = useState(null);
  const [chatResult, setChatResult] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(isDesktop);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!event.ctrlKey || event.code !== "Space") return
      event.preventDefault()
      setSearchOpen((open) => !open)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const loadNotes = useCallback(async () => {
    const fresh = await fetchNotes()
    if (fresh) setNotes(fresh)
  }, [])

  const syncNotes = useCallback(async () => {
    const fresh = await fetchNotes()
    if (!fresh) return
    setNotes((prev) => {
      const known = new Map(prev.map((note) => [note.id, note]))
      return fresh.map((note) => known.get(note.id) ?? note)
    })
  }, [])

  const noteIds = notes.map((note) => note.id).sort().join()

  useEffect(() => {
    const refresh = async () => {
      if (document.hidden) return
      const res = await apiFetch("/notes/ids")
      if (!res.ok) return
      const ids = await res.json()
      if (ids.sort().join() !== noteIds) syncNotes()
    }
    const timer = setInterval(refresh, SYNC_INTERVAL_MS)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [noteIds, syncNotes])

  useEffect(() => {
    const joinFromUrl = async () => {
      const match = window.location.pathname.match(/^\/join\/(.+)$/)
      if (match) {
        const res = await apiFetch(`/sharing/join/${match[1]}`, {method: "POST"})
        window.history.replaceState(null, "", "/")
        if (res.ok) {
          const data = await res.json()
          setActiveNote(data.noteId)
        }
      }
      await loadNotes()
    }

    joinFromUrl()
  }, [loadNotes])

  const timer = useRef(null)
  const ms = 600

  const saveNote = (id, content) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      apiFetch(`/notes/${id}/content`, {
        method: "PATCH",
        body: JSON.stringify({content})
      })
    }, ms)
  }

  const titleTimer = useRef(null)
  const saveTitle = (id, title) => {
    clearTimeout(titleTimer.current)
    titleTimer.current = setTimeout(() => {
      apiFetch(`/notes/${id}`, {
        method: "PATCH",
        body: JSON.stringify({title})
      })
    }, ms)
  }

  const changeName = (id, title) => {
    setNotes((prev) => prev.map((note) => note.id === id ? {...note, title} : note))
  }
  const changeContent = (id, content) => {
    setNotes((prev) => prev.map((note) => note.id === id ? {...note, content} : note))
    saveNote(id, content)
  }
  const descriptionTimers = useRef({})
  const changeDescription = (id, description) => {
    setNotes((prev) => prev.map((note) => note.id === id ? {...note, description} : note))
    clearTimeout(descriptionTimers.current[id])
    descriptionTimers.current[id] = setTimeout(() => {
      apiFetch(`/notes/${id}`, {
        method: "PATCH",
        body: JSON.stringify({description})
      })
    }, ms)
  }
  const togglePinned = async (id) => {
    const note = notes.find((note) => note.id === id)
    const res = await apiFetch(`/notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify({is_pinned: !note.is_pinned})
    })
    if (!res.ok) return

    const updated = await res.json()
    setNotes((prev) => prev.map((note) => note.id === updated.id ? updated : note));
  }

  const closeSidebarOnMobile = () => {
    if (!isDesktop()) setSidebarOpen(false)
  }

  const handleActiveNote = (id) => {
    let active = id;
    setActiveNote(active);
    setCalendarOpen(false);
    setShareInfo(null);
    setSearchOpen(false);
    closeSidebarOnMobile();
  }

  const openCalendar = () => {
    setActiveNote(undefined);
    setShareInfo(null);
    setCalendarOpen(true);
    closeSidebarOnMobile();
  }

  const deleteNote = async (id) => {
    const res = await apiFetch(`/notes/${id}`, {
      method: "DELETE"
    })
    if (!res.ok) return

    setNotes((prev) => prev.filter((note) => note.id !== id))
    if (id === activeNote) {
      setActiveNote(undefined)
    }
  }


  const handleNewNote = async () => {
    const res = await apiFetch("/notes", {
      method: "POST",
      body: JSON.stringify({title: "", content: "Nueva nota"})
    })
    if (!res.ok) return

    const created = await res.json()
    setNotes((prev) => [created, ...prev])
    setActiveNote(created.id)
    closeSidebarOnMobile();
  }

  const shareNote = async (id, role) => {
    const res = await apiFetch(`/sharing/notes/${id}`, {
      method: "POST",
      body: JSON.stringify({role})
    })
    if (!res.ok) return

    const data = await res.json()
    const path = role === "lector" ? "view" : "join"
    setShareInfo({role, link: `${window.location.origin}/${path}/${data.token}`})
  }

  const restoreNote = (note) => {
    setNotes((prev) => [...prev, note])
  }

  const confirmDelete = async () => {
    await deleteNote(noteToDelete.id)
    setNoteToDelete(null)
  }

  const currentNote = notes.find(note => activeNote === note.id);
  const view = currentNote ? "note" : calendarOpen ? "calendar" : "home";
  const goHome = () => handleActiveNote(undefined);
  const openSearch = () => setSearchOpen(true);
  const openSidebar = () => setSidebarOpen(true);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-paper text-left text-ink">
      <Sidebar open={sidebarOpen} view={view} notes={notes} activeId={activeNote} onClose={() => setSidebarOpen(false)} onSearch={openSearch} onSelect={handleActiveNote} onHome={goHome} onCalendar={openCalendar} onNewNote={handleNewNote} togglePinned={togglePinned} onRestore={restoreNote}/>
      <div className="relative flex min-w-0 flex-1 flex-col">
        {currentNote ? (
          <NoteView currentNote={currentNote} sidebarOpen={sidebarOpen} onOpenSidebar={openSidebar} onDelete={() => setNoteToDelete(currentNote)} onShare={shareNote} onMembers={setMembersNoteId} shareInfo={shareInfo} onCloseShare={() => setShareInfo(null)} changeName={changeName} changeContent={changeContent} changeDescription={changeDescription} saveTitle={saveTitle}/>
        ) : calendarOpen ? (
          <Calendar sidebarOpen={sidebarOpen} onOpenSidebar={openSidebar}/>
        ) : (
          <Home sidebarOpen={sidebarOpen} onOpenSidebar={openSidebar} notes={notes} result={chatResult} onResult={setChatResult} onNotesChanged={loadNotes} onOpenNote={handleActiveNote} onOpenCalendar={openCalendar}/>
        )}
        <Dock visible={!sidebarOpen} view={view} notes={notes} activeId={activeNote} onOpenSidebar={openSidebar} onHome={goHome} onCalendar={openCalendar} onSearch={openSearch} onNewNote={handleNewNote} onSelect={handleActiveNote} onRestore={restoreNote} togglePinned={togglePinned}/>
      </div>
      {searchOpen && <SearchDialog notes={notes} onSelect={handleActiveNote} onClose={() => setSearchOpen(false)}/>}
      <ConfirmDialog
        open={noteToDelete !== null}
        title="¿Eliminar nota?"
        message={`"${noteToDelete?.title || "Sin título"}" se enviará a la papelera.`}
        confirmLabel="Eliminar"
        onConfirm={confirmDelete}
        onCancel={() => setNoteToDelete(null)}
      />
      <MembersDialog
        open={membersNoteId !== null}
        noteId={membersNoteId}
        onClose={() => setMembersNoteId(null)}
      />
    </div>
  );
}
