import {useEffect, useRef, useState} from "react";
import {btnSoft, dialogTitle, modal, navItem, navItemActive} from "../utils/menuStyles.js";
import Icon from "./Icon.jsx";
import McpSettings from "./McpSettings.jsx";

const TABS = [
  {id: "mcp", label: "MCP", icon: "code", Panel: McpSettings},
];

export default function SettingsDialog({open, onClose}) {
  const dialogRef = useRef(null);
  const [tab, setTab] = useState(TABS[0].id);
  const {Panel} = TABS.find((item) => item.id === tab);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleCancel = (e) => {
    e.preventDefault();
    onClose();
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      aria-labelledby="settings-title"
      className={`${modal} sm:max-w-5xl!`}
    >
      <div className="flex h-[min(44rem,90dvh)] flex-col sm:flex-row">
        <nav aria-label="Secciones" className="flex shrink-0 flex-col gap-4 border-b border-line p-5 sm:w-64 sm:border-b-0 sm:border-r sm:p-6">
          <h2 id="settings-title" className={`${dialogTitle} px-1 sm:px-2 sm:pb-2`}>
            Configuración
          </h2>
          <div role="tablist" aria-orientation="vertical" className="flex gap-1 overflow-x-auto sm:flex-col">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === tab}
                onClick={() => setTab(item.id)}
                className={`${navItem} ${item.id === tab ? navItemActive : ""}`}
              >
                <Icon name={item.icon}/>
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div role="tabpanel" className="scroll-soft min-h-0 flex-1 overflow-y-auto p-6 sm:p-10">
            {open && <Panel/>}
          </div>
          <div className="flex justify-end border-t border-line px-6 py-4 sm:px-10">
            <button type="button" onClick={onClose} className={btnSoft}>
              Cerrar
            </button>
          </div>
        </section>
      </div>
    </dialog>
  );
}
