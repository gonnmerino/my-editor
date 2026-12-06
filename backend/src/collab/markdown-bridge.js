import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { TableKit } from '@tiptap/extension-table';
import { Markdown, MarkdownManager } from '@tiptap/markdown';
import { prosemirrorJSONToYXmlFragment } from '@tiptap/y-tiptap';

const extensions = [
  StarterKit.configure({ undoRedo: false }),
  Highlight,
  Markdown,
  TaskList,
  TaskItem,
  TableKit,
];
const schema = getSchema(extensions);
const manager = new MarkdownManager({ extensions });

export function replaceFragmentWithMarkdown(fragment, markdown) {
  fragment.delete(0, fragment.length);
  prosemirrorJSONToYXmlFragment(schema, manager.parse(markdown), fragment);
}
