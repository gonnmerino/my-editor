import {Extension} from "@tiptap/core"
import {Plugin} from "@tiptap/pm/state"

function syncColumnWidths(view) {
  const {tr, doc} = view.state
  let changed = false

  doc.descendants((node, pos) => {
    if (node.type.name !== "tableCell" && node.type.name !== "tableHeader") return
    const {colwidth, colspan} = node.attrs
    if (!colwidth || colspan !== 1) return
    const width = Math.round(view.nodeDOM(pos)?.getBoundingClientRect().width ?? colwidth[0])
    if (Math.abs(width - colwidth[0]) <= 1) return
    tr.setNodeMarkup(pos, null, {...node.attrs, colwidth: [width]})
    changed = true
  })

  if (changed) view.dispatch(tr)
}

export const TableMinWidth = Extension.create({
  name: "tableMinWidth",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        view(view) {
          let resizing = false
          const onMouseDown = () => {
            resizing = view.editable && view.dom.classList.contains("resize-cursor")
          }
          const onMouseUp = () => {
            if (!resizing) return
            resizing = false
            setTimeout(() => !view.isDestroyed && syncColumnWidths(view), 0)
          }
          window.addEventListener("mousedown", onMouseDown, true)
          window.addEventListener("mouseup", onMouseUp)
          return {
            destroy() {
              window.removeEventListener("mousedown", onMouseDown, true)
              window.removeEventListener("mouseup", onMouseUp)
            },
          }
        },
      }),
    ]
  },
})
