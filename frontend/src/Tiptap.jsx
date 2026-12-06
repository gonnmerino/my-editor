import {useEditor, EditorContent} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Highlight from "@tiptap/extension-highlight";
import {SlashCommand} from "./utils/slashCommand.js";
import {BubbleToolbar} from "./components/BubbleToolbar.jsx";
import {TableContextMenu} from "./components/TableContextMenu.jsx";
import {Markdown} from "@tiptap/markdown";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import {TableKit} from "@tiptap/extension-table";
import { HocuspocusProvider } from '@hocuspocus/provider'
import Collaboration from '@tiptap/extension-collaboration'
import {useEffect, useRef} from 'react'
import { getFreshAccessToken } from './utils/client.js'

const OFFLINE_DELAY_MS = 4000

export const Tiptap = ({ydoc, content, onContentChange, noteId, readOnly, status, onStatusChange}) => {
    const seeded = useRef(false)
    useEffect(() => {
        const offlineTimer = setTimeout(() => onStatusChange("offline"), OFFLINE_DELAY_MS)
        const provider = new HocuspocusProvider({
            url: import.meta.env.VITE_HOCUSPOCUS_URL,
            name: noteId,
            document: ydoc,
            token: () => getFreshAccessToken(),
            onSynced() {
                clearTimeout(offlineTimer)
                onStatusChange("live")
                if (seeded.current) return
                seeded.current = true
                if (editor.isEmpty && content) {
                    editor.commands.setContent(content, {contentType: 'markdown'})
                }
            },
        })

        return () => {
            clearTimeout(offlineTimer)
            provider.destroy()
        }
    }, [noteId, ydoc])
    const editor = useEditor({
        extensions: [
            StarterKit.configure({undoRedo: false}),
            Highlight,
            SlashCommand,
            Markdown,
            TaskList,
            TaskItem,
            TableKit.configure({table: {resizable: true}}),
            Collaboration.configure({document: ydoc}),
        ],
        editable: !readOnly,
        onUpdate: ({editor}) => onContentChange(editor.getMarkdown()),
    })
    const local = useEditor({
        extensions: [StarterKit, Highlight, SlashCommand, Markdown, TaskList, TaskItem, TableKit.configure({table: {resizable: true}})],
        content: content ?? '',
        contentType: 'markdown',
        editable: false,
        onUpdate: ({editor}) => onContentChange(editor.getMarkdown()),
    })
    useEffect(() => {
        local?.setEditable(status === "offline" && !readOnly, false)
    }, [local, status, readOnly])
    if (!editor || !local) return null

    const live = status === "live"
    const active = live ? editor : local

    return (
        <>
            {!live && <EditorContent editor={local}/>}
            <div className={live ? "" : "hidden"}>
                <EditorContent editor={editor}/>
            </div>
            <BubbleToolbar editor={active}/>
            <TableContextMenu editor={active}/>
        </>
    )
}

export default Tiptap
