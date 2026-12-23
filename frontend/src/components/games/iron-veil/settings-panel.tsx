"use client";

import type { GameSettings, QualityId } from "@/lib/iron-veil/settings";
import { DIFFICULTIES, type DifficultyId } from "@/lib/iron-veil/weapons";
import { Choice } from "./ui";

type Props = {
  settings: GameSettings;
  onChange: (settings: GameSettings) => void;
  /** During a mission, the difficulty is fixed. */
  inMission?: boolean;
};

const KEYS: Array<[string, string]> = [
  ["Move", "W A S D"],
  ["Look and fire", "Mouse, left button"],
  ["Aim", "Hold Option (Alt), or right button"],
  ["Sprint", "Shift"],
  ["Crouch, crawl", "C, Z"],
  ["Jump, climb over", "Space"],
  ["Lean", "Q, E"],
  ["Use, open, search", "F"],
  ["Pick up guns and supplies", "Walk over them"],
  ["Reload, fire mode", "R, V"],
  ["Weapons", "1 to 6, or wheel"],
  ["Grenade", "G"],
  ["Detonator", "T"],
  ["Medkit", "Hold H"],
  ["Night vision", "N"],
  ["Map, objectives", "M, Tab"],
  ["Pause", "Esc or P"],
];

export default function SettingsPanel({
  settings,
  onChange,
  inMission,
}: Props) {
  const set = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) =>
    onChange({ ...settings, [key]: value });
  const slider = (
    key: "sensitivity" | "fov" | "volume" | "music",
    label: string,
    low: number,
    high: number,
    step: number,
    show: (value: number) => string,
  ) => (
    <label className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2">
      <span className="font-bold">{label}</span>
      <span className="text-sm tabular-nums text-[#ece9dc]/70">
        {show(settings[key])}
      </span>
      <input
        type="range"
        min={low}
        max={high}
        step={step}
        value={settings[key]}
        onChange={(event) => set(key, Number(event.target.value))}
        className="col-span-2 w-full accent-amber-500"
      />
    </label>
  );
  const toggle = (
    key: "invertY" | "speech" | "subtitles" | "toggleAim",
    label: string,
  ) => (
    <label className="flex items-center justify-between gap-4">
      <span className="font-bold">{label}</span>
      <input
        type="checkbox"
        checked={settings[key]}
        onChange={(event) => set(key, event.target.checked)}
        className="size-5 accent-amber-500"
      />
    </label>
  );
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  return (
    <div className="grid gap-x-14 gap-y-8 lg:grid-cols-2">
      <div className="grid content-start gap-6">
        {!inMission && (
          <div className="grid gap-2.5">
            <span className="font-bold">Difficulty</span>
            <Choice
              label="Difficulty"
              value={settings.difficulty}
              options={(Object.keys(DIFFICULTIES) as DifficultyId[]).map(
                (id) => [id, DIFFICULTIES[id].name],
              )}
              onChange={(value) => set("difficulty", value)}
            />
            <p className="text-sm text-[#ece9dc]/70">
              {DIFFICULTIES[settings.difficulty].blurb}
            </p>
          </div>
        )}
        <div className="grid gap-2.5">
          <span className="font-bold">Graphics</span>
          <Choice<QualityId>
            label="Graphics"
            value={settings.quality}
            options={[
              ["auto", "Auto"],
              ["low", "Low"],
              ["medium", "Medium"],
              ["high", "High"],
            ]}
            onChange={(value) => set("quality", value)}
          />
          <p className="text-sm text-[#ece9dc]/70">
            {inMission
              ? "A new graphics level starts with the next mission you open."
              : "Auto picks a level for this device and lowers the resolution if it runs slowly."}
          </p>
        </div>
        {slider("fov", "Field of view", 55, 90, 1, (value) => `${value}°`)}
        {slider("sensitivity", "Look speed", 0.2, 3, 0.05, (value) =>
          value.toFixed(2),
        )}
        {slider("volume", "Sound", 0, 1, 0.05, percent)}
        {slider("music", "Music", 0, 1, 0.05, percent)}
        {toggle("toggleAim", "Press once to aim")}
        {toggle("invertY", "Invert up and down")}
        {toggle("speech", "Spoken radio and guards")}
        {toggle("subtitles", "Subtitles")}
      </div>
      <dl className="grid content-start grid-cols-[1fr_auto] gap-x-6 gap-y-2.5 text-sm">
        {KEYS.map(([action, keys]) => (
          <div key={action} className="contents">
            <dt className="text-[#ece9dc]/70">{action}</dt>
            <dd className="text-right font-bold">{keys}</dd>
          </div>
        ))}
        <p className="col-span-2 mt-3 text-[#ece9dc]/70">
          A gamepad works too: triggers aim and fire, X uses, B crouches, Y
          changes weapon.
        </p>
      </dl>
    </div>
  );
}
