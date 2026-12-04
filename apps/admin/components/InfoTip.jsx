import { useId } from "react";
import t from "@egc/shared/admin.json";

// "i" button that opens an explanation. Native popover: no client state, closes on Escape or a tap outside.
// Never place it inside a <label> or a link (it would become the label's control / nested interactive content).
export default function InfoTip({ label, text }) {
  const id = useId();

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={`${t.helpFor} ${label}`}
        className="inline-grid size-6 shrink-0 place-items-center rounded-full border border-graphite/40 font-display text-xs font-bold text-graphite/80 hover:border-accent hover:text-accent"
      >
        i
      </button>
      <div id={id} popover="auto" className="m-auto max-w-sm border border-line bg-offwhite p-5 text-left text-base font-normal normal-case text-night backdrop:bg-night/40">
        <p className="mb-2 font-display font-bold">{label}</p>
        <p>{text}</p>
        <button type="button" popoverTarget={id} popoverTargetAction="hide" className="mt-4 border border-line px-4 py-2 font-bold">
          {t.closeHelp}
        </button>
      </div>
    </>
  );
}
