import type { MissionDefinition } from "../state";
import { mission1 } from "./mission-1";
import { mission2 } from "./mission-2";
import { mission3 } from "./mission-3";
import { mission4 } from "./mission-4";
import { mission5 } from "./mission-5";
import { mission6 } from "./mission-6";
import { mission7 } from "./mission-7";
import { mission8 } from "./mission-8";

/** The campaign in order. */
export const MISSIONS: MissionDefinition[] = [
  mission1,
  mission2,
  mission3,
  mission4,
  mission5,
  mission6,
  mission7,
  mission8,
];

export function getMission(id: string) {
  return MISSIONS.find((mission) => mission.id === id) ?? MISSIONS[0];
}
