import {useEffect, useState} from "react";
import {btnDanger, btnPrimary, input, sectionLabel} from "../utils/menuStyles.js";
import {apiFetch} from "../utils/client.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import Icon from "./Icon.jsx";

const MCP_URL = `${import.meta.env.VITE_API_URL}/mcp`;

function Step({number, title}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-ui bg-ink text-sm font-extrabold text-on-ink">{number}</span>
      <h4 className="text-lg font-extrabold tracking-tight text-ink">{title}</h4>
    </div>
  );
}

function CopyRow({label, value}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <p className={`${sectionLabel} mb-2`}>{label}</p>
      <div className="flex items-center gap-4 rounded-ui bg-tint py-2 pl-5 pr-2">
        <code className="min-w-0 flex-1 select-all break-all font-mono text-sm font-semibold text-ink">{value}</code>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copiado" : `Copiar ${label.toLowerCase()}`}
          className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-ui bg-surface text-ink-soft shadow-sm transition-all duration-500 ease-expo hover:text-ink active:scale-90 active:duration-100"
        >
          <Icon name={copied ? "check" : "copy"}/>
        </button>
      </div>
    </div>
  );
}

export default function McpSettings() {
  const [tokens, setTokens] = useState([]);
  const [name, setName] = useState("");
  const [newToken, setNewToken] = useState(null);
  const [tokenToRevoke, setTokenToRevoke] = useState(null);

  useEffect(() => {
    const loadTokens = async () => {
      const res = await apiFetch("/api-tokens");
      if (!res.ok) return;
      setTokens(await res.json());
    };
    loadTokens();
  }, []);

  const createToken = async (e) => {
    e.preventDefault();
    const res = await apiFetch("/api-tokens", {method: "POST", body: JSON.stringify({name})});
    if (!res.ok) return;

    const created = await res.json();
    setNewToken(created.token);
    setName("");
    setTokens((prev) => [{id: created.id, name: created.name, last_used_at: null}, ...prev]);
  };

  const revokeToken = async () => {
    const id = tokenToRevoke.id;
    setTokenToRevoke(null);
    const res = await apiFetch(`/api-tokens/${id}`, {method: "DELETE"});
    if (!res.ok) return;

    setTokens((prev) => prev.filter((token) => token.id !== id));
  };

  return (
    <div className="flex flex-col gap-10">
      <header>
        <h3 className="mb-3 text-3xl font-extrabold tracking-tight text-ink">Servidor MCP</h3>
        <p className="max-w-xl text-base text-ink-soft">
          Conectá tus notas a cualquier aplicación o agente compatible con MCP usando una URL y un token personal.
        </p>
      </header>

      <section>
        <Step number="1" title="Creá un token"/>
        <form onSubmit={createToken} className="flex items-center gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            required
            placeholder="Nombre del token, por ejemplo Mi computadora"
            aria-label="Nombre del token"
            className={`${input} min-w-0 flex-1`}
          />
          <button type="submit" className={btnPrimary}>
            Crear token
          </button>
        </form>
      </section>

      <section>
        <Step number="2" title="Copiá los datos de conexión"/>
        <div className="flex flex-col gap-5">
          <CopyRow label="URL del servidor" value={MCP_URL}/>
          {newToken ? (
            <>
              <CopyRow label="Token" value={newToken}/>
              <CopyRow label="Header de autenticación" value={`Authorization: Bearer ${newToken}`}/>
              <p className="text-sm font-semibold text-ink">Copialo ahora: el token no se vuelve a mostrar.</p>
            </>
          ) : (
            <p className="rounded-ui bg-tint px-5 py-4 text-sm text-ink-soft">
              Cuando crees el token, acá vas a ver el token y el header listos para copiar.
            </p>
          )}
        </div>
      </section>

      <section>
        <h4 className={`${sectionLabel} mb-3`}>Tus tokens</h4>
        {tokens.length === 0 ? (<p className="py-6 text-center text-sm text-ink-faint">Todavía no creaste ningún token</p>) : (
          <ul className="divide-y divide-line rounded-ui border border-line">
            {tokens.map((token) => (<li key={token.id} className="flex items-center gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{token.name}</p>
                  <p className="mt-1 text-xs text-ink-faint">
                    {token.last_used_at ? `Último uso el ${new Date(token.last_used_at).toLocaleDateString("es-AR")}` : "Sin usar"}
                  </p>
                </div>
                <button type="button" onClick={() => setTokenToRevoke(token)} className={btnDanger}>
                  Revocar
                </button>
              </li>))}
          </ul>)}
        <p className="mt-3 text-xs text-ink-faint">
          Si perdiste un token, revocalo y creá otro. Revocarlo corta el acceso de esa app al instante.
        </p>
      </section>

      <ConfirmDialog
        open={tokenToRevoke !== null}
        title="¿Revocar token?"
        message={`"${tokenToRevoke?.name}" dejará de funcionar y quien lo use perderá el acceso a tus notas.`}
        confirmLabel="Revocar"
        danger
        onConfirm={revokeToken}
        onCancel={() => setTokenToRevoke(null)}
      />
    </div>
  );
}
