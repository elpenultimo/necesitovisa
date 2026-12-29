import fs from "fs";
import path from "path";
import transitions from "@/data/visa-transitions.json";

export type DestinationEntry = {
  key: string;
  name_es: string;
  slug_es: string;
  requirement: string;
  override?: {
    source: string;
    verifiedAt: string;
    effectiveFrom: string | null;
    expiresAt: string | null;
    note: string | null;
  };
};

export type OriginVisaData = {
  origin_key: string;
  origin_name_es: string;
  origin_slug_es: string;
  destinations: DestinationEntry[];
  slug_to_key: Record<string, string>;
  alt_slug_to_slug: Record<string, string>;
  raw?: {
    origin: string;
    destinations: Record<string, string>;
  };
};

const dataDir = path.join(process.cwd(), "data", "generated");

export function readVisaDataByKey(originKey: string): OriginVisaData | null {
  const filePath = path.join(dataDir, `${originKey}.json`);
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8");
  return applyVisaTransitions(JSON.parse(raw) as OriginVisaData);
}

export function resolveDestinationBySlug(
  data: OriginVisaData,
  slug: string,
): { canonicalSlug: string; destination: DestinationEntry } | null {
  const canonicalSlug = data.alt_slug_to_slug[slug] ?? slug;
  const key = data.slug_to_key[canonicalSlug];
  if (!key) return null;
  const destination = data.destinations.find((dest) => dest.key === key);
  if (!destination) return null;
  return { canonicalSlug, destination };
}

// Future rules become active when data is read after their destination-local start.
// Pages affected by transitions bypass the route cache so midnight changes are immediate.
export function applyVisaTransitions(data: OriginVisaData, now = new Date()): OriginVisaData {
  for (const change of transitions) {
    if (change.origin !== data.origin_key || now.getTime() < Date.parse(change.effectiveAt)) continue;
    const destination = data.destinations.find(entry => entry.key === change.destination);
    if (!destination) continue;
    destination.requirement = change.requirement;
    destination.override = {
      source: change.source,
      verifiedAt: change.verifiedAt,
      effectiveFrom: change.effectiveFrom,
      expiresAt: null,
      note: change.note,
    };
    if (data.raw) data.raw.destinations[change.destination] = change.requirement;
  }
  return data;
}
