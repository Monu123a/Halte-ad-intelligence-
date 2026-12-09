/**
 * Converts district/market labels into clean, newline-separated
 * "City, State, India" lines accepted by Meta Ads Manager's
 * "Add Locations in Bulk -> Cities" tool.
 */

const CITY_EXPANSIONS: Record<string, string[]> = {
  "north goa (panaji, mapusa, calangute, porvorim)": ["Panaji", "Mapusa", "Calangute", "Porvorim"],
  "south goa (margao, vasco da gama, ponda)": ["Margao", "Vasco da Gama", "Ponda"],
  "hubballi-dharwad": ["Hubli", "Dharwad"],
  "bhilai-durg": ["Bhilai", "Durg"],
  "bengaluru urban": ["Bengaluru"],
  "bengaluru rural": ["Bengaluru"],
  "ernakulam (kochi)": ["Kochi"],
  "sas nagar (mohali)": ["Mohali"],
  "mohali (sas nagar)": ["Mohali"],
  "kangra (dharamshala)": ["Dharamshala"],
  "guwahati (kamrup metro)": ["Guwahati"],
  "west tripura (agartala)": ["Agartala"],
  "east khasi hills (shillong)": ["Shillong"],
  "west garo hills (tura)": ["Tura"],
  "papum pare (itanagar)": ["Itanagar"],
  "east sikkim (gangtok)": ["Gangtok"],
  "south sikkim (namchi)": ["Namchi"],
  "west sikkim (gyalshing)": ["Gyalshing"],
  "north sikkim (mangan)": ["Mangan"],
  "south andaman (port blair)": ["Port Blair"],
  "chandigarh sector belt": ["Chandigarh"],
  "south delhi": ["New Delhi"],
  "west delhi": ["New Delhi"],
  "north delhi": ["Delhi"],
  "east delhi": ["Delhi"],
  "vasant kunj": ["New Delhi"],
  "civil lines": ["Delhi"],
  "lutyens zone": ["New Delhi"],
  "imphal west": ["Imphal"],
  "imphal east": ["Imphal"],
  "north 24 parganas": ["Barasat"],
  "south 24 parganas": ["Baruipur"],
  "medchal–malkajgiri": ["Malkajgiri"],
  "medchal-malkajgiri": ["Malkajgiri"],
  "ranga reddy": ["Hyderabad"],
  "udham singh nagar": ["Rudrapur"],
  "chhatrapati sambhajinagar": ["Aurangabad"],
  "north and middle andaman": ["Mayabunder"],
  "nicobar": ["Car Nicobar"],
  "ri-bhoi": ["Nongpoh"],
  "east siang": ["Pasighat"],
  "west kameng": ["Bomdila"],
};

const STATE_NAME_FOR_META: Record<string, string> = {
  "Delhi": "Delhi",
  "Jammu and Kashmir": "Jammu and Kashmir",
  "Dadra and Nagar Haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "Andaman and Nicobar Islands": "Andaman and Nicobar Islands",
};

export function extractMetaBulkCities(stateName: string, districts: string[]): string[] {
  const cleanState = STATE_NAME_FOR_META[stateName] || stateName;
  const seen = new Set<string>();
  const lines: string[] = [];

  for (const raw of districts) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.toLowerCase() === "major district centers") continue;

    const lower = trimmed.toLowerCase();
    let expanded: string[];
    if (CITY_EXPANSIONS[lower]) {
      expanded = CITY_EXPANSIONS[lower];
    } else {
      // Strip any parenthetical notes e.g. "City (District)" -> "City"
      const noParens = trimmed.replace(/\s*\([^)]*\)\s*/g, "").trim();
      expanded = noParens ? [noParens] : [];
    }

    for (const city of expanded) {
      const key = `${city.toLowerCase()}|${cleanState.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // Meta Ads "Add Locations in Bulk -> Cities" requires one "City, State, Country" per line
      lines.push(`${city}, ${cleanState}, India`);
    }
  }

  return lines;
}

export function formatCitiesForMetaBulkUpload(stateName: string, districts: string[]): string {
  return extractMetaBulkCities(stateName, districts).join("\n");
}
