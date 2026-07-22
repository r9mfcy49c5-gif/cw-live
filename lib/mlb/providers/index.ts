import type { MlbProvider } from "../provider";
import { ReplayMlbProvider } from "./replay";

export type SupportedMlbProvider = "replay";

export function createMlbProvider(
  providerName = process.env.MLB_PROVIDER ?? "replay",
): MlbProvider {
  if (providerName === "replay") return new ReplayMlbProvider();

  throw new Error(
    `Unsupported MLB_PROVIDER "${providerName}". Supported providers: replay.`,
  );
}

let provider: MlbProvider | undefined;

export function getMlbProvider(): MlbProvider {
  provider ??= createMlbProvider();
  return provider;
}
