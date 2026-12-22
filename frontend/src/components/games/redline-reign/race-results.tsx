"use client";

import { getCar, getTrack, RANKS } from "@/lib/redline-reign/config";
import type { RaceOutcome, RaceReward } from "@/lib/redline-reign/progress";
import { formatTime, ordinal } from "./race-hud";
import { Stars } from "./race-menu";

type RaceResultsProps = {
  outcome: RaceOutcome;
  reward: RaceReward;
  nextTrackId: string | null;
  onNext: (trackId: string) => void;
  onRetry: () => void;
  onMenu: () => void;
};

export default function RaceResults({
  outcome,
  reward,
  nextTrackId,
  onNext,
  onRetry,
  onMenu,
}: RaceResultsProps) {
  const podium = outcome.position <= 3;
  const news = [
    reward.unlockedTrackId &&
      `Level ${getTrack(reward.unlockedTrackId).level} unlocked: ${getTrack(reward.unlockedTrackId).name}`,
    reward.newRank && `New rank: ${RANKS[reward.newRank - 1].title}`,
    ...reward.unlockedCarIds.map((id) => `New car: ${getCar(id).name}`),
  ].filter(Boolean);
  const secondary =
    "rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-black hover:bg-white/20";

  return (
    <div
      role="dialog"
      aria-label="Race results"
      className="absolute inset-0 flex overflow-y-auto bg-black/45 p-4 text-white"
    >
      <div className="m-auto w-full max-w-md rounded-3xl border border-white/15 bg-[#080c16]/95 p-6 text-center sm:p-8 [@media(max-height:480px)]:grid [@media(max-height:480px)]:max-w-2xl [@media(max-height:480px)]:grid-cols-2 [@media(max-height:480px)]:items-center [@media(max-height:480px)]:gap-6 [@media(max-height:480px)]:p-5">
        <div>
          <p className="font-display text-7xl font-black italic leading-none">
            {outcome.position}
            <span className="align-top text-2xl">
              {ordinal(outcome.position)}
            </span>
          </p>
          <p className="mt-2 text-lg font-bold">
            {outcome.position === 1
              ? "You own this road."
              : podium
                ? "Podium finish."
                : "Finish in the top 3 to unlock the next level."}
          </p>
          <div className="mt-3">
            <Stars count={reward.stars} size={30} />
          </div>
          <dl className="mt-5 grid grid-cols-3 gap-2 text-sm">
            {[
              ["Time", formatTime(outcome.timeMs)],
              ["Best lap", formatTime(outcome.bestLapMs)],
              ["XP", `+${reward.xpGained}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-white/[0.07] px-2 py-3">
                <dt className="text-xs font-bold text-white/65">{label}</dt>
                <dd className="mt-1 font-black tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          {news.length > 0 && (
            <ul className="mt-4 grid gap-2 text-sm font-bold">
              {news.map((item) => (
                <li
                  key={String(item)}
                  className="rounded-xl bg-cyan-300 px-3 py-2 text-slate-950"
                >
                  {item}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 grid gap-2.5">
            {nextTrackId && (
              <button
                type="button"
                autoFocus
                onClick={() => onNext(nextTrackId)}
                className="rounded-xl bg-violet-600 px-5 py-3.5 font-display text-lg font-black italic hover:bg-violet-500"
              >
                Next level
              </button>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                autoFocus={!nextTrackId}
                onClick={onRetry}
                className={secondary}
              >
                Race again
              </button>
              <button type="button" onClick={onMenu} className={secondary}>
                Garage
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
