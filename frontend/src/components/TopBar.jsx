import Brand from "./Brand.jsx";

export default function TopBar({sidebarOpen, children}) {
  return (
    <header className="relative flex h-18 shrink-0 items-center gap-3 px-4 sm:px-6">
      <div inert={sidebarOpen} className={`transition-all duration-700 ease-expo ${sidebarOpen ? "-translate-x-4 opacity-0" : ""}`}>
        <Brand/>
      </div>
      {children}
    </header>
  );
}
