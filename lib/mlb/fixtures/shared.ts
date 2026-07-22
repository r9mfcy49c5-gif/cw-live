import type { BaseState, Player, Team } from "../types";

export const teams = {
  redSox: { id: "bos", name: "Boston Red Sox", abbreviation: "BOS" },
  yankees: { id: "nyy", name: "New York Yankees", abbreviation: "NYY" },
  dodgers: { id: "lad", name: "Los Angeles Dodgers", abbreviation: "LAD" },
  giants: { id: "sf", name: "San Francisco Giants", abbreviation: "SF" },
  cubs: { id: "chc", name: "Chicago Cubs", abbreviation: "CHC" },
  cardinals: { id: "stl", name: "St. Louis Cardinals", abbreviation: "STL" },
  mariners: { id: "sea", name: "Seattle Mariners", abbreviation: "SEA" },
  astros: { id: "hou", name: "Houston Astros", abbreviation: "HOU" },
} as const satisfies Record<string, Team>;

export const players = {
  bostonBatter: { id: "bos-17", name: "Alex Mercer", jerseyNumber: "17" },
  bostonNextBatter: { id: "bos-12", name: "Jordan Lee", jerseyNumber: "12" },
  bostonRunnerOne: { id: "bos-4", name: "Luis Ortega", jerseyNumber: "4" },
  bostonRunnerTwo: { id: "bos-31", name: "Caleb Price", jerseyNumber: "31" },
  bostonPitcher: { id: "bos-46", name: "Simon Hayes", jerseyNumber: "46" },
  newYorkBatter: { id: "nyy-23", name: "Derek Cole", jerseyNumber: "23" },
  newYorkPitcher: { id: "nyy-52", name: "Marcus Reed", jerseyNumber: "52" },
  chicagoBatter: { id: "chc-9", name: "Noah Brooks", jerseyNumber: "9" },
  stLouisPitcher: { id: "stl-38", name: "Evan Hale", jerseyNumber: "38" },
} as const satisfies Record<string, Player>;

export const emptyBases: BaseState = {
  first: null,
  second: null,
  third: null,
};
