import "server-only";
import { getSetting, setSetting } from "./settings";
import { parsePlaybook, type HousePlaybook } from "./house-playbook-rules";

// The company receptionist's playbook, kept in the "house.playbook" setting (rules in
// house-playbook-rules.ts).

const KEY = "house.playbook";

export async function housePlaybook(): Promise<HousePlaybook> {
  return parsePlaybook(await getSetting(KEY).catch(() => null));
}

export async function saveHousePlaybook(p: HousePlaybook): Promise<void> {
  await setSetting(KEY, JSON.stringify(parsePlaybook(JSON.stringify(p))));
}

/** The playbook for a receptionist profile: only the company line has one. */
export async function playbookFor(r: { bookingAddsToCrm?: boolean | null }): Promise<HousePlaybook | null> {
  return r.bookingAddsToCrm ? housePlaybook() : null;
}
