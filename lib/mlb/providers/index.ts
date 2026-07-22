import type { MlbProvider } from "../provider";
import { ReplayMlbProvider } from "./replay";
import {
  SportsDataIoMlbProvider,
  type SportsDataIoClientOptions,
} from "./sportsdataio";

export type SupportedMlbProvider = "replay" | "sportsdataio";
export type CreateMlbProviderOptions = Partial<SportsDataIoClientOptions>;

export function createMlbProvider(
  providerName = process.env.MLB_PROVIDER ?? "replay",
  options: CreateMlbProviderOptions = {},
): MlbProvider {
  if (providerName === "replay") return new ReplayMlbProvider();
  if (providerName === "sportsdataio") {
    return new SportsDataIoMlbProvider({
      ...options,
      apiKey: options.apiKey ?? process.env.SPORTSDATAIO_API_KEY ?? "",
    });
  }

  throw new Error(
    `Unsupported MLB_PROVIDER "${providerName}". Supported providers: replay, sportsdataio.`,
  );
}

let provider: MlbProvider | undefined;

export function getMlbProvider(): MlbProvider {
  provider ??= createMlbProvider();
  return provider;
}
