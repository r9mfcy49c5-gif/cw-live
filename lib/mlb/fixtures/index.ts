import type { ReplayFixture } from "../provider";
import { delayedFixture } from "./delayed";
import { finalFixture } from "./final";
import { liveFixture } from "./live";
import { scheduledFixture } from "./scheduled";

export const replayFixtures: readonly ReplayFixture[] = [
  scheduledFixture,
  liveFixture,
  delayedFixture,
  finalFixture,
];
