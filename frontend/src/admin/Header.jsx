import {pageTitle, sectionLabel} from "../utils/menuStyles.js";

export default function Header({eyebrow, title}) {
  return (
    <header className="flex animate-rise flex-col gap-2">
      <p className={sectionLabel}>{eyebrow}</p>
      <h1 className={pageTitle}>{title}</h1>
    </header>
  );
}
