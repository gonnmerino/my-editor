import {useState} from "react";
import {btnPrimary, btnSoft, input, sectionLabel} from "../utils/menuStyles.js";

export default function ShareMenu({link, role, onClose}) {
  const [copied, setCopied] = useState(false);
  const isReader = role === "lector";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="absolute right-4 top-16 z-20 w-[calc(100vw-2rem)] max-w-sm animate-sheet rounded-ui border border-line bg-surface p-5 text-ink shadow-lift sm:right-6">
      <p className={`${sectionLabel} mb-2`}>{isReader ? "Enlace de lectura" : "Enlace de colaboración"}</p>
      <p className="mb-3 text-sm text-ink-soft">
        {isReader
          ? "Quien tenga el enlace puede leer la nota sin iniciar sesión."
          : "Quien tenga el enlace y una cuenta puede editar la nota."}
      </p>
      <input
        readOnly
        value={link}
        onFocus={(e) => e.target.select()}
        className={`${input} mb-3 bg-paper`}
      />
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className={btnSoft}>
          Cerrar
        </button>
        <button type="button" onClick={copy} className={btnPrimary}>
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
    </div>
  );
}
