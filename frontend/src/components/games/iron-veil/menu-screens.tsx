"use client";

import { ArrowLeft, ChevronRight, Lock, Star } from "lucide-react";
import { MISSIONS } from "@/lib/iron-veil/missions";
import { type Campaign, RATINGS, type Reward } from "@/lib/iron-veil/settings";
import type { MissionDefinition, MissionResult } from "@/lib/iron-veil/state";
import {
  DIFFICULTIES,
  type DifficultyId,
  WEAPONS,
  type WeaponId,
} from "@/lib/iron-veil/weapons";
import { Choice, clock, MenuButton, Screen } from "./ui";

export function BackButton({
  onClick,
  children = "Back",
}: {
  onClick: () => void;
  children?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-6 inline-flex items-center gap-2 self-start rounded text-sm font-bold text-[#ece9dc]/75 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-amber-300"
    >
      <ArrowLeft aria-hidden="true" size={16} />
      {children}
    </button>
  );
}

export function MainMenu({
  campaign,
  checkpoint,
  onContinue,
  onNew,
  onMissions,
  onSettings,
  onExit,
}: {
  campaign: Campaign;
  /** Name of the mission that can be continued. */
  checkpoint: string | null;
  onContinue: () => void;
  onNew: () => void;
  onMissions: () => void;
  onSettings: () => void;
  onExit: () => void;
}) {
  return (
    <div className="absolute inset-0 overflow-y-auto text-[#ece9dc]">
      <div className="flex min-h-full flex-col justify-end bg-gradient-to-t from-[#0b0f0d] via-[#0b0f0d]/60 to-transparent p-6 sm:justify-center sm:bg-gradient-to-r sm:p-14 lg:p-20 [@media(max-height:520px)]:px-10 [@media(max-height:520px)]:py-4">
        <div className="w-full max-w-sm">
          <h2 className="font-display text-6xl font-black leading-[0.86] tracking-tight sm:text-8xl [@media(max-height:520px)]:text-4xl">
            Iron
            <br className="[@media(max-height:520px)]:hidden" /> Veil
          </h2>
          <p className="mt-5 max-w-xs text-sm [@media(max-height:520px)]:hidden leading-6 text-[#ece9dc]/85">
            One operative. No backup. Get in, finish the job, and get out before
            they know your name.
          </p>
          <nav
            aria-label="Main menu"
            className="mt-8 grid gap-2 [@media(max-height:520px)]:mt-4"
          >
            {checkpoint && (
              <MenuButton primary autoFocus onClick={onContinue}>
                Continue{" "}
                <span className="truncate text-sm font-bold opacity-75">
                  {checkpoint}
                </span>
              </MenuButton>
            )}
            <MenuButton
              primary={!checkpoint}
              autoFocus={!checkpoint}
              onClick={onNew}
            >
              New game
            </MenuButton>
            <MenuButton onClick={onMissions}>
              Missions
              <span className="text-sm font-bold tabular-nums opacity-70">
                {Object.keys(campaign.records).length} of {MISSIONS.length}
              </span>
            </MenuButton>
            <MenuButton onClick={onSettings}>Settings</MenuButton>
            <MenuButton onClick={onExit}>Exit to page</MenuButton>
          </nav>
        </div>
      </div>
    </div>
  );
}

function Rating({ value }: { value: number }) {
  return (
    <span
      className="inline-flex items-center gap-1"
      role="img"
      aria-label={`Rating: ${RATINGS[value] || "none"}`}
    >
      {[1, 2, 3, 4].map((k) => (
        <Star
          key={k}
          aria-hidden="true"
          size={15}
          className={k <= value ? "text-amber-400" : "text-[#ece9dc]/25"}
          fill={k <= value ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

export function MissionList({
  campaign,
  onPick,
  onBack,
}: {
  campaign: Campaign;
  onPick: (id: string) => void;
  onBack: () => void;
}) {
  return (
    <Screen label="Missions">
      <BackButton onClick={onBack} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-4xl font-black">Missions</h2>
        <p className="font-bold tabular-nums text-[#ece9dc]/80">
          {campaign.xp.toLocaleString("en")} XP
        </p>
      </div>
      <ol className="mt-7 divide-y divide-[#d9d6c8]/15 border-y border-[#d9d6c8]/15">
        {MISSIONS.map((mission) => {
          const open = mission.number <= campaign.unlocked;
          const record = campaign.records[mission.id];
          return (
            <li key={mission.id}>
              <button
                type="button"
                disabled={!open}
                onClick={() => onPick(mission.id)}
                className="grid w-full grid-cols-[2.5rem_1fr_auto] items-center gap-4 px-1 py-4 text-left outline-none hover:bg-[#d9d6c8]/10 focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-45 disabled:hover:bg-transparent sm:grid-cols-[4rem_1fr_auto]"
              >
                <span className="font-display text-3xl font-black tabular-nums text-[#ece9dc]/50 sm:text-4xl">
                  {mission.number}
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-lg font-extrabold sm:text-xl">
                    {mission.name}
                  </span>
                  <span className="block text-sm text-[#ece9dc]/70">
                    {mission.place}. {mission.env.time}.
                  </span>
                  {record && (
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                      <Rating value={record.rating} />
                      <span className="tabular-nums text-[#ece9dc]/70">
                        Best time {clock(record.time)}
                      </span>
                    </span>
                  )}
                </span>
                {open ? (
                  <ChevronRight aria-hidden="true" size={22} />
                ) : (
                  <Lock aria-label="Locked" size={20} />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </Screen>
  );
}

export function Briefing({
  mission,
  campaign,
  difficulty,
  extra,
  ready,
  progress,
  touch,
  onDifficulty,
  onExtra,
  onStart,
  onBack,
}: {
  mission: MissionDefinition;
  campaign: Campaign;
  difficulty: DifficultyId;
  extra: WeaponId | null;
  ready: boolean;
  /** 0 to 1 while the map loads. */
  progress: number;
  touch: boolean;
  onDifficulty: (value: DifficultyId) => void;
  onExtra: (value: WeaponId | null) => void;
  onStart: () => void;
  onBack: () => void;
}) {
  const slots = mission.loadout.map((entry) => WEAPONS[entry.weapon].slot);
  const choices = campaign.weapons.filter(
    (id) => !slots.includes(WEAPONS[id].slot) || WEAPONS[id].slot === 3,
  );
  return (
    <Screen label={`Briefing: ${mission.name}`}>
      <BackButton onClick={onBack} />
      <h2 className="font-display text-4xl font-black sm:text-5xl">
        {mission.name}
      </h2>
      <p className="mt-2 text-[#ece9dc]/75">
        {mission.place}. {mission.env.time}.
      </p>
      <div className="mt-8 grid gap-x-14 gap-y-9 lg:grid-cols-[1.25fr_1fr]">
        <div className="grid content-start gap-8">
          <div className="grid max-w-prose gap-3.5 leading-7 text-[#ece9dc]/90">
            {mission.brief.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
          <section>
            <h3 className="font-display text-lg font-extrabold">Objectives</h3>
            <ul className="mt-3 grid gap-2">
              {mission.objectives
                .filter((entry) => !entry.hidden || !entry.optional)
                .map((entry) => (
                  <li key={entry.id} className="flex items-baseline gap-3">
                    <span
                      aria-hidden="true"
                      className={`size-2.5 shrink-0 translate-y-px border-2 ${entry.optional ? "border-[#ece9dc]/50" : "border-amber-400 bg-amber-400"}`}
                    />
                    <span>
                      {entry.text}
                      {entry.optional && (
                        <span className="text-[#ece9dc]/60"> (optional)</span>
                      )}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
          <section>
            <h3 className="font-display text-lg font-extrabold">Ways in</h3>
            <ul className="mt-3 grid gap-2 text-[#ece9dc]/85">
              {mission.approaches.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
        </div>
        <div className="grid content-start gap-8">
          <section>
            <h3 className="font-display text-lg font-extrabold">Equipment</h3>
            <ul className="mt-3 divide-y divide-[#d9d6c8]/15 border-y border-[#d9d6c8]/15 text-sm">
              {mission.loadout.map(({ weapon, rounds }) => (
                <li key={weapon} className="flex justify-between gap-4 py-2.5">
                  <span>
                    <span className="font-bold">{WEAPONS[weapon].name}</span>
                    <span className="text-[#ece9dc]/65">
                      {" "}
                      {WEAPONS[weapon].kind}
                    </span>
                  </span>
                  {WEAPONS[weapon].slot !== 1 && (
                    <span className="tabular-nums">{rounds}</span>
                  )}
                </li>
              ))}
            </ul>
            {choices.length > 0 && (
              <div className="mt-4 grid gap-2">
                <p className="text-sm font-bold">
                  Bring one more from your armoury
                </p>
                <Choice<WeaponId | "none">
                  label="Extra weapon"
                  value={extra ?? "none"}
                  options={[
                    ["none", "None"],
                    ...choices.map((id): [WeaponId, string] => [
                      id,
                      WEAPONS[id].name,
                    ]),
                  ]}
                  onChange={(value) => onExtra(value === "none" ? null : value)}
                />
              </div>
            )}
          </section>
          <section>
            <h3 className="font-display text-lg font-extrabold">Difficulty</h3>
            <div className="mt-3 grid gap-2.5">
              <Choice
                label="Difficulty"
                value={difficulty}
                options={(Object.keys(DIFFICULTIES) as DifficultyId[]).map(
                  (id) => [id, DIFFICULTIES[id].name],
                )}
                onChange={onDifficulty}
              />
              <p className="text-sm text-[#ece9dc]/70">
                {DIFFICULTIES[difficulty].blurb}
              </p>
            </div>
          </section>
          <div className="grid gap-3">
            <MenuButton
              primary
              autoFocus={!touch}
              disabled={!ready}
              onClick={onStart}
              className="py-4 text-lg"
            >
              {ready
                ? "Start mission"
                : `Preparing the area, ${Math.round(progress * 100)}%`}
              {ready && <ChevronRight aria-hidden="true" size={22} />}
            </MenuButton>
            {!ready && (
              <div className="h-1 overflow-hidden rounded bg-[#d9d6c8]/15">
                <div
                  className="h-full bg-amber-500 transition-[width]"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
            )}
            {touch && (
              <p className="text-sm text-[#ece9dc]/70">
                Turn your phone sideways. A keyboard and mouse give the best
                control.
              </p>
            )}
          </div>
        </div>
      </div>
    </Screen>
  );
}

export function Results({
  mission,
  result,
  reward,
  onNext,
  onRetry,
  onRestart,
  onMenu,
}: {
  mission: MissionDefinition;
  result: MissionResult;
  reward: Reward;
  onNext: (id: string) => void;
  onRetry: () => void;
  onRestart: () => void;
  onMenu: () => void;
}) {
  const { stats, won } = result;
  const facts: Array<[string, string]> = [
    ["Time", clock(stats.time)],
    ["Enemies down", String(stats.kills)],
    [
      "Accuracy",
      stats.shots
        ? `${Math.min(100, Math.round((stats.hits / stats.shots) * 100))}%`
        : "No shots",
    ],
    ["Headshots", String(stats.headshots)],
    ["Times spotted", String(stats.spotted)],
    ["Alarms", String(stats.alarms)],
  ];
  return (
    <Screen label={won ? "Mission complete" : "Mission failed"}>
      <div className="my-auto">
        <h2
          className={`font-display text-5xl font-black sm:text-7xl ${won ? "text-[#ece9dc]" : "text-[#e2604c]"}`}
        >
          {won ? "Mission complete" : "Mission failed"}
        </h2>
        <p className="mt-3 text-lg text-[#ece9dc]/85">
          {mission.name}. {result.reason}
        </p>
        <div className="mt-9 grid gap-x-14 gap-y-9 lg:grid-cols-[1.2fr_1fr]">
          <div className="grid content-start gap-8">
            {won && (
              <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
                <span className="font-display text-2xl font-black text-amber-400">
                  {RATINGS[reward.rating]}
                </span>
                <Rating value={reward.rating} />
              </div>
            )}
            <ul className="grid gap-2">
              {result.objectives.map((entry) => (
                <li key={entry.id} className="flex items-baseline gap-3">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 translate-y-px border-2 ${entry.done ? "border-amber-400 bg-amber-400" : "border-[#ece9dc]/45"}`}
                  />
                  <span className={entry.done ? "" : "text-[#ece9dc]/60"}>
                    {entry.text}
                    {entry.optional && " (optional)"}
                    <span className="sr-only">
                      {entry.done ? ": done" : ": not done"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
              {facts.map(([name, value]) => (
                <div key={name}>
                  <dt className="text-sm text-[#ece9dc]/65">{name}</dt>
                  <dd className="font-display text-2xl font-extrabold tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid content-start gap-6">
            {won && (
              <dl className="divide-y divide-[#d9d6c8]/15 border-y border-[#d9d6c8]/15 text-sm">
                {reward.lines.map((line) => (
                  <div
                    key={line.text}
                    className="flex justify-between gap-4 py-2.5"
                  >
                    <dt>{line.text}</dt>
                    <dd className="font-bold tabular-nums">+{line.xp} XP</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-4 py-2.5 text-base font-extrabold">
                  <dt>Total</dt>
                  <dd className="tabular-nums text-amber-400">
                    +{reward.xp} XP
                  </dd>
                </div>
              </dl>
            )}
            {reward.weapon && (
              <p>
                New in your armoury:{" "}
                <strong className="text-amber-400">
                  {WEAPONS[reward.weapon].name}
                </strong>
                , {WEAPONS[reward.weapon].kind.toLowerCase()}.
              </p>
            )}
            <div className="grid gap-2">
              {won && reward.nextMission && (
                <MenuButton
                  primary
                  autoFocus
                  onClick={() => onNext(reward.nextMission as string)}
                >
                  Next mission <ChevronRight aria-hidden="true" size={20} />
                </MenuButton>
              )}
              {!won && (
                <MenuButton primary autoFocus onClick={onRetry}>
                  Back to last checkpoint
                </MenuButton>
              )}
              <MenuButton
                primary={won && !reward.nextMission}
                onClick={onRestart}
              >
                {won ? "Play again" : "Restart mission"}
              </MenuButton>
              <MenuButton onClick={onMenu}>Main menu</MenuButton>
            </div>
          </div>
        </div>
      </div>
    </Screen>
  );
}
