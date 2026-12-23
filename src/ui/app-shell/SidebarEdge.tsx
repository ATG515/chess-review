import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useRef,
} from "react";
import { motionTime, standardEase } from "../lib/motionTime";
import {
  setSidebarWidth,
  SIDEBAR,
  type SidebarPlace,
  type SidebarState,
  snapWidth,
} from "./sidebarWidth";

export interface SidebarEdgeProps {
  sidebar: SidebarState;
  place: SidebarPlace;
  onChange: (sidebar: SidebarState) => void;
}

const STEP = 16;

/** The sidebar's right edge. Drag it, or use the arrow keys, Home, End and Enter. */
export function SidebarEdge({ sidebar, place, onChange }: SidebarEdgeProps) {
  const edge = useRef<HTMLDivElement>(null);
  const moving = useRef<Animation[]>([]);
  const width = sidebar[place] ? sidebar.width : SIDEBAR.closed;

  /** The layout changes once. What moves after that is only for the eye. */
  const goTo = (to: number, isSmooth: boolean) => {
    const nav = edge.current?.previousElementSibling;
    const main = edge.current?.parentElement?.nextElementSibling;
    if (!edge.current || !nav || !main) return;
    if (!isSmooth) return setSidebarWidth(place, to);

    const from = nav.getBoundingClientRect().width;
    for (const animation of moving.current) animation.cancel();
    setSidebarWidth(place, to);
    const shift = `${from - to}px`;
    const options = { duration: motionTime("panel"), easing: standardEase() };
    const slide = [
      { transform: `translateX(${shift})` },
      { transform: "none" },
    ];
    moving.current = [
      nav.animate(
        [{ "--sidebar-shift": shift }, { "--sidebar-shift": "0px" }],
        options
      ),
      edge.current.animate(slide, options),
      main.animate(slide, options),
    ];
  };

  const keep = (to: number) => {
    const isOpen = to !== SIDEBAR.closed;
    onChange({
      ...sidebar,
      width: isOpen ? to : sidebar.width,
      [place]: isOpen,
    });
  };

  const change = (to: number) => {
    if (to === width) return;
    goTo(to, true);
    keep(to);
  };
  const toggle = () => change(sidebar[place] ? SIDEBAR.closed : sidebar.width);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const element = event.currentTarget;
    const { pointerId, clientX: start } = event;
    element.setPointerCapture(pointerId);
    element.dataset.dragging = "";
    let now = width;

    const move = (e: PointerEvent) => {
      const to = snapWidth(width + e.clientX - start);
      if (e.clientX === start || to === now) return;
      const isSnap = (to === SIDEBAR.closed) !== (now === SIDEBAR.closed);
      now = to;
      goTo(to, isSnap);
    };
    const end = () => {
      delete element.dataset.dragging;
      element.removeEventListener("pointermove", move);
      element.removeEventListener("lostpointercapture", end);
      if (now !== width) keep(now);
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("lostpointercapture", end);
  };

  const onKeyDown = (event: ReactKeyboardEvent) => {
    const isOpen = sidebar[place];
    const to = {
      ArrowLeft: width - STEP < SIDEBAR.min ? SIDEBAR.closed : width - STEP,
      ArrowRight: isOpen ? Math.min(width + STEP, SIDEBAR.max) : SIDEBAR.min,
      Home: SIDEBAR.closed,
      End: SIDEBAR.max,
      Enter: isOpen ? SIDEBAR.closed : sidebar.width,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    change(to);
  };

  return (
    <div
      ref={edge}
      role="separator"
      aria-orientation="vertical"
      aria-label="Sidebar width"
      aria-valuenow={width}
      aria-valuemin={SIDEBAR.closed}
      aria-valuemax={SIDEBAR.max}
      aria-valuetext={sidebar[place] ? `${width} pixels` : "Closed"}
      tabIndex={0}
      onPointerDown={onPointerDown}
      // A press with the mouse doesn't take the focus, so the arrow keys stay
      // with the board.
      onMouseDown={(event) => event.preventDefault()}
      onDoubleClick={toggle}
      onKeyDown={onKeyDown}
      className="group absolute inset-y-0 -right-4 z-1 w-8 cursor-col-resize touch-none outline-none focus-ring-inset"
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-2 w-2 bg-ink opacity-0 transition-opacity motion-fast group-hover:opacity-100 group-data-dragging:opacity-100"
      />
    </div>
  );
}
