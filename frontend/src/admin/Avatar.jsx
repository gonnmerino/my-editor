export default function Avatar({name, size = "md"}) {
  const box = size === "sm" ? "h-9 w-9 text-sm" : "h-10 w-10 text-sm"
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-ui bg-ink font-extrabold text-on-ink ${box}`}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
