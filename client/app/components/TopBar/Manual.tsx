import { CircleQuestionMark } from "lucide-react";
import { useManual } from "~/components/Manual/ManualContext";

// The manual button (?) of the top action bar (URD A.4.2, URF 12.3): opens and closes the user manual drawer.
export default function Manual(){
    const { state, toggle } = useManual();
    return <button
        type="button"
        onClick={toggle}
        data-manual="manual-button"
        aria-label="User manual"
        aria-expanded={state.open}
        title="User manual"
        className={`p-3 text-m cursor-pointer bg-sidebar-surface rounded ${state.open ? "ring-2 ring-manual-accent" : ""}`}
    >
        <CircleQuestionMark className="size-[1em]" />
    </button>;
}
