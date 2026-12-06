import {useEffect, useRef, useState} from "react";
import {btnDanger, btnSoft, dialogTitle, modal, sectionLabel} from "../utils/menuStyles.js";
import {apiFetch} from "../utils/client.js";

export default function MembersDialog({open, noteId, onClose}) {
  const dialogRef = useRef(null);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open || !noteId) return;
    const loadMembers = async () => {
      const res = await apiFetch(`/sharing/notes/${noteId}/members`);
      if (!res.ok) return;
      setMembers(await res.json());
    };
    loadMembers();
  }, [open, noteId]);

  const removeMember = async (userId) => {
    const res = await apiFetch(`/sharing/notes/${noteId}/members/${userId}`, {method: "DELETE"});
    if (!res.ok) return;
    setMembers((prev) => prev.filter((member) => member.user_id !== userId));
  };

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
      aria-labelledby="members-title"
      className={modal}
    >
      <div className="p-6">
        <p className={`${sectionLabel} mb-3`}>Accesos</p>
        <h2 id="members-title" className={`${dialogTitle} mb-4`}>
          Personas con acceso
        </h2>

        {members.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-faint">Nadie tiene acceso todavía</p>
        ) : (
          <ul className="flex max-h-72 flex-col gap-px overflow-y-auto">
            {members.map((member) => (
              <li key={member.user_id} className="flex items-center gap-3 rounded-ui px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{member.name}</p>
                  <p className="text-xs text-ink-faint">{member.role === "editor" ? "Colaborador" : "Lector"}</p>
                </div>
                <button type="button" onClick={() => removeMember(member.user_id)} className={btnDanger}>
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex justify-end">
          <button type="button" onClick={onClose} className={btnSoft}>
            Cerrar
          </button>
        </div>
      </div>
    </dialog>
  );
}
