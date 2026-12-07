"use client";

import { useRef, useState } from "react";
import styles from "./muscle-group-picker.module.scss";

export const MUSCLE_GROUPS = [
  { key: "shoulders", label: "Shoulders" },
  { key: "chest", label: "Chest" },
  { key: "biceps", label: "Biceps" },
  { key: "triceps", label: "Triceps" },
  { key: "forearms", label: "Forearms" },
  { key: "abs", label: "Abs" },
  { key: "obliques", label: "Obliques" },
  { key: "traps", label: "Traps" },
  { key: "back", label: "Back" },
  { key: "lats", label: "Lats" },
  { key: "lowerBack", label: "Lower back" },
  { key: "glutes", label: "Glutes" },
  { key: "quads", label: "Quads" },
  { key: "adductors", label: "Adductors" },
  { key: "hamstrings", label: "Hamstrings" },
  { key: "calves", label: "Calves" },
] as const;

type MuscleGroupKey = (typeof MUSCLE_GROUPS)[number]["key"];
type Level = "primary" | "secondary";
type RegionShape = { key: MuscleGroupKey; shapes: React.ReactNode };

const LABEL_BY_KEY: Map<string, string> = new Map(MUSCLE_GROUPS.map((m) => [m.key, m.label]));
const PAINT_RANK = { secondary: 1, primary: 2 };

const FRONT: RegionShape[] = [
  { key: "shoulders", shapes: <><circle cx="30" cy="56" r="13" /><circle cx="130" cy="56" r="13" /></> },
  { key: "biceps", shapes: <><rect x="18" y="64" width="20" height="42" rx="9" /><rect x="122" y="64" width="20" height="42" rx="9" /></> },
  { key: "forearms", shapes: <><rect x="15" y="108" width="19" height="55" rx="9" /><rect x="126" y="108" width="19" height="55" rx="9" /></> },
  { key: "chest", shapes: <rect x="50" y="52" width="60" height="30" rx="8" /> },
  { key: "abs", shapes: <rect x="58" y="84" width="44" height="38" rx="8" /> },
  { key: "obliques", shapes: <><rect x="50" y="84" width="8" height="38" rx="4" /><rect x="102" y="84" width="8" height="38" rx="4" /></> },
  { key: "quads", shapes: <><rect x="46" y="122" width="28" height="108" rx="14" /><rect x="86" y="122" width="28" height="108" rx="14" /></> },
  { key: "adductors", shapes: <><rect x="68" y="122" width="12" height="70" rx="6" /><rect x="80" y="122" width="12" height="70" rx="6" /></> },
];

const BACK: RegionShape[] = [
  { key: "traps", shapes: <rect x="45" y="40" width="70" height="24" rx="8" /> },
  { key: "shoulders", shapes: <><circle cx="30" cy="56" r="13" /><circle cx="130" cy="56" r="13" /></> },
  { key: "triceps", shapes: <><rect x="18" y="64" width="20" height="42" rx="9" /><rect x="122" y="64" width="20" height="42" rx="9" /></> },
  { key: "forearms", shapes: <><rect x="15" y="108" width="19" height="55" rx="9" /><rect x="126" y="108" width="19" height="55" rx="9" /></> },
  { key: "back", shapes: <rect x="61" y="64" width="38" height="38" rx="8" /> },
  { key: "lats", shapes: <><rect x="48" y="64" width="13" height="38" rx="6" /><rect x="99" y="64" width="13" height="38" rx="6" /></> },
  { key: "lowerBack", shapes: <rect x="50" y="102" width="60" height="20" rx="6" /> },
  { key: "glutes", shapes: <rect x="46" y="122" width="68" height="30" rx="14" /> },
  { key: "hamstrings", shapes: <><rect x="46" y="152" width="28" height="78" rx="14" /><rect x="86" y="152" width="28" height="78" rx="14" /></> },
  { key: "adductors", shapes: <><rect x="68" y="152" width="12" height="70" rx="6" /><rect x="80" y="152" width="12" height="70" rx="6" /></> },
  { key: "calves", shapes: <><rect x="48" y="230" width="24" height="70" rx="10" /><rect x="88" y="230" width="24" height="70" rx="10" /></> },
];

const HOW_TO = "tap a muscle group once for primary, twice for secondary, three times to clear";

function labelsAt(levels: Map<string, Level>, level: Level) {
  return MUSCLE_GROUPS.filter((m) => levels.get(m.key) === level).map((m) => m.label);
}

type RegionProps = {
  levels: Map<string, Level>;
  hoveredKey: MuscleGroupKey | null;
  onCycle: (key: MuscleGroupKey) => void;
  onHoverChange: (key: MuscleGroupKey, hovering: boolean) => void;
};

// `overlay` repaints a selected region on top of its neighbors (SVG has no
// z-index), leaving the focusable originals in a stable tab order.
function Region({
  muscleKey,
  overlay = false,
  levels,
  hoveredKey,
  onCycle,
  onHoverChange,
  children,
}: RegionProps & { muscleKey: MuscleGroupKey; overlay?: boolean; children: React.ReactNode }) {
  let label = LABEL_BY_KEY.get(muscleKey) ?? muscleKey;
  let level = levels.get(muscleKey);
  let classNames = [
    styles.region,
    level === "primary" ? styles.regionPrimary : level === "secondary" ? styles.regionSecondary : "",
    hoveredKey === muscleKey ? styles.regionHovered : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <g
      className={classNames}
      {...(overlay
        ? { "aria-hidden": true }
        : {
            role: "button",
            "aria-label": `${label}: ${level ?? "not targeted"}`,
            tabIndex: 0,
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onCycle(muscleKey);
              }
            },
          })}
      onClick={() => onCycle(muscleKey)}
      onMouseEnter={() => onHoverChange(muscleKey, true)}
      onMouseLeave={() => onHoverChange(muscleKey, false)}
    >
      {overlay ? null : <title>{label}</title>}
      {children}
    </g>
  );
}

function Body({ view, regions, children, ...props }: RegionProps & { view: string; regions: RegionShape[]; children: React.ReactNode }) {
  let selected = regions
    .filter((r) => props.levels.has(r.key))
    .sort((a, b) => PAINT_RANK[props.levels.get(a.key)!] - PAINT_RANK[props.levels.get(b.key)!]);
  return (
    <svg viewBox="0 0 160 330" className={styles.body}>
      <desc>{`${view} view — ${HOW_TO}`}</desc>
      {children}
      {regions.map((r) => (
        <Region key={r.key} muscleKey={r.key} {...props}>
          {r.shapes}
        </Region>
      ))}
      {selected.map((r) => (
        <Region key={`overlay-${r.key}`} muscleKey={r.key} overlay {...props}>
          {r.shapes}
        </Region>
      ))}
    </svg>
  );
}

// Each tap cycles a group: not targeted → primary → secondary → not targeted.
export function MuscleGroupPicker({
  name,
  secondaryName,
  defaultValue = [],
  defaultSecondary = [],
}: {
  name: string;
  secondaryName: string;
  defaultValue?: string[];
  defaultSecondary?: string[];
}) {
  let [levels, setLevels] = useState(
    () =>
      new Map<string, Level>([
        ...defaultSecondary.map((key) => [key, "secondary"] as const),
        ...defaultValue.map((key) => [key, "primary"] as const),
      ]),
  );
  let [hoveredKey, setHoveredKey] = useState<MuscleGroupKey | null>(null);
  let wrapperRef = useRef<HTMLDivElement>(null);

  // Shared by key, not by element — so hovering a region in one view (e.g.
  // front-view shoulders) also highlights its counterpart in the other view.
  function handleHoverChange(key: MuscleGroupKey, hovering: boolean) {
    setHoveredKey((prev) => {
      if (hovering) return key;
      return prev === key ? null : prev;
    });
  }

  function cycle(key: MuscleGroupKey) {
    setLevels((prev) => {
      let next = new Map(prev);
      let level = prev.get(key);
      if (!level) next.set(key, "primary");
      else if (level === "primary") next.set(key, "secondary");
      else next.delete(key);
      return next;
    });
    // Clicking an SVG region doesn't fire a native input event the way a
    // real form control would — dispatch one so ancestors (e.g. a submit
    // button tracking "has this form been touched since it saved") see it.
    wrapperRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }

  let region = { levels, hoveredKey, onCycle: cycle, onHoverChange: handleHoverChange };
  let primary = labelsAt(levels, "primary");
  let secondary = labelsAt(levels, "secondary");

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      {Array.from(levels, ([key, level]) => (
        <input key={key} type="hidden" name={level === "primary" ? name : secondaryName} value={key} />
      ))}

      <div className={styles.diagrams}>
        <Body view="Front" regions={FRONT} {...region}>
          <circle className={styles.decorative} cx="80" cy="22" r="18" />
          <rect className={styles.decorative} x="72" y="38" width="16" height="10" rx="3" />
          <rect className={styles.decorative} x="48" y="230" width="24" height="70" rx="10" />
          <rect className={styles.decorative} x="88" y="230" width="24" height="70" rx="10" />
        </Body>
        <Body view="Back" regions={BACK} {...region}>
          <circle className={styles.decorative} cx="80" cy="22" r="18" />
          <rect className={styles.decorative} x="72" y="38" width="16" height="10" rx="3" />
        </Body>
      </div>

      <p className={styles.hint} aria-live="polite">
        {levels.size === 0 ? (
          "Tap once for primary, twice for secondary"
        ) : (
          <>
            {primary.length > 0 ? <span className={styles.hintPrimary}>Primary: {primary.join(", ")}</span> : null}
            {primary.length > 0 && secondary.length > 0 ? " · " : null}
            {secondary.length > 0 ? <span>Secondary: {secondary.join(", ")}</span> : null}
          </>
        )}
      </p>
    </div>
  );
}
