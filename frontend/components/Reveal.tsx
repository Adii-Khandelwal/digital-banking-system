/** Show or hide small content. The one layout animation allowed: the row height grows 0fr to 1fr while the content fades and rises 6px (see .reveal in globals.css). */
export default function Reveal({ open, id, children }: { open: boolean; id?: string; children: React.ReactNode }) {
  return (
    <div className="reveal" data-open={open} id={id}>
      <div className="reveal-inner" inert={!open}>
        {children}
      </div>
    </div>
  );
}
