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
import {useEffect, useRef, useState} from 'react'
import { getFreshAccessToken } from './utils/client.js'

export const Tiptap = ({ydoc, content, onContentChange, noteId, readOnly}) => {
    const seeded = useRef(false)
    const [synced, setSynced] = useState(false)
    useEffect(() => {
        const provider = new HocuspocusProvider({
            url: import.meta.env.VITE_HOCUSPOCUS_URL,
            name: noteId,
            document: ydoc,
            token: () => getFreshAccessToken(),
            onSynced() {
                setSynced(true)
                if (seeded.current) return
                seeded.current = true
                if (editor.isEmpty && content) {
                    editor.commands.setContent(content, {contentType: 'markdown'})
                }
            },
        })

        return () => provider.destroy()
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
    const preview = useEditor({
        extensions: [StarterKit, Highlight, Markdown, TaskList, TaskItem, TableKit],
        content: content ?? '',
        contentType: 'markdown',
        editable: false,
    })
    if (!editor || !preview) return null

    return (
        <>
            {!synced && <EditorContent editor={preview}/>}
            <div className={synced ? "" : "hidden"}>
                <EditorContent editor={editor}/>
            </div>
            <BubbleToolbar editor={editor}/>
            <TableContextMenu editor={editor}/>
        </>
    )
}

export default Tiptap
