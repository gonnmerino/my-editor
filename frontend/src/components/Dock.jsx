import {glass, navItem, navItemActive} from "../utils/menuStyles.js";
import Icon from "./Icon.jsx";

const item = `${navItem} max-lg:h-14 max-lg:flex-1 max-lg:flex-col max-lg:justify-center max-lg:gap-0.5 max-lg:px-0 max-lg:text-xs`;

export default function Dock({visible, view, onOpenSidebar, onHome, onCalendar, onSearch, onNewNote}) {
  return (
    <nav
      aria-label="Principal"
      inert={!visible}
      className={`${glass} absolute inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-10 mx-auto flex items-center gap-1 rounded-ui p-2 transition duration-700 ease-spring lg:inset-x-0 lg:bottom-6 lg:w-fit ${visible ? "" : "translate-y-8 scale-90 opacity-0"}`}
    >
      <button type="button" onClick={onOpenSidebar} aria-label="Mostrar barra lateral" className={`${item} lg:w-11 lg:justify-center lg:px-0`}>
        <Icon name="panel"/><span className="lg:hidden">Notas</span>
      </button>
      <button type="button" onClick={onHome} className={`${item} ${view === "home" ? navItemActive : ""}`}>
        <Icon name="sun"/>Hoy
      </button>
      <button type="button" onClick={onCalendar} className={`${item} ${view === "calendar" ? navItemActive : ""}`}>
        <Icon name="calendar"/>Calendario
      </button>
      <button type="button" onClick={onSearch} className={item}>
        <Icon name="search"/>Buscar
        <kbd className="rounded-ui bg-ink/[0.07] px-2 py-1 text-xs font-bold text-ink-faint max-lg:hidden">Ctrl Space</kbd>
      </button>
      <button type="button" onClick={onNewNote} aria-label="Nueva nota" className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-ui bg-ink text-on-ink transition-all duration-500 ease-expo hover:scale-110 active:scale-90 active:duration-100 max-lg:h-14 max-lg:w-14">
        <Icon name="plus"/>
      </button>
    </nav>
  );
}
