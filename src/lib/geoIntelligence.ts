import prisma from "@/lib/prisma";
import { PHONE_PREFIX_TO_STATE, resolvePhoneState } from "@/lib/phoneState";
export { PHONE_PREFIX_TO_STATE, resolvePhoneState };

export interface StateGeoInfo {
  state: string;
  zone: "North" | "West" | "South" | "East" | "Central" | "North East";
  topDistricts: string[];
  recommendedProducts: string[];
  adStrategyTip: string;
  seasonalityNotes: string;
}

export const INDIAN_STATE_INTELLIGENCE: Record<string, StateGeoInfo> = {
  // --- WEST ---
  "Maharashtra": {
    state: "Maharashtra",
    zone: "West",
    topDistricts: ["Pune", "Mumbai", "Thane", "Nashik", "Nagpur", "Kolhapur", "Chhatrapati Sambhajinagar", "Satara", "Solapur", "Sangli"],
    recommendedProducts: ["Hose Reels", "Sprinklers", "Drip irrigation", "Glues", "Velcro Tapes", "Hand Tools"],
    adStrategyTip: "High villa/bungalow density in Pune, Nashik & Thane. Run Gardena premium watering systems + industrial DIY tape bundles for Mumbai workshops.",
    seasonalityNotes: "Peak garden growth post-monsoon through spring (Oct – Feb)."
  },
  "Gujarat": {
    state: "Gujarat",
    zone: "West",
    topDistricts: ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Gandhinagar", "Jamnagar", "Junagadh", "Anand", "Mehsana"],
    recommendedProducts: ["Glues", "Velcro Tapes", "Drip irrigation", "Sprinklers", "Tillers", "Hand Tools"],
    adStrategyTip: "Massive commercial & industrial demand for Velcro/Gorilla waterproof tapes and adhesives in Surat & Ahmedabad. Drip irrigation converts strongly in Saurashtra belt.",
    seasonalityNotes: "Year-round manufacturing & commercial tape usage; irrigation peaks winter/summer."
  },
  "Goa": {
    state: "Goa",
    zone: "West",
    topDistricts: ["North Goa (Panaji, Mapusa, Calangute, Porvorim)", "South Goa (Margao, Vasco da Gama, Ponda)"],
    recommendedProducts: ["Lawn Mowers", "Hose Reels", "Sprinklers", "Waterproof Tape", "Glues"],
    adStrategyTip: "Villas, luxury resorts, boutique hotels and beachside properties. High demand for lawn mowers and coastal anti-corrosion glues/tapes.",
    seasonalityNotes: "Post-monsoon tourist season prep (Oct–April)."
  },
  "Dadra and Nagar Haveli": {
    state: "Dadra and Nagar Haveli",
    zone: "West",
    topDistricts: ["Silvassa", "Daman", "Diu"],
    recommendedProducts: ["Waterproof Tape", "Glues", "Velcro Tapes", "Hand Tools"],
    adStrategyTip: "Industrial manufacturing corridor. Target factory plant maintenance, electrical insulation, and repair workshops.",
    seasonalityNotes: "Year-round industrial operations."
  },

  // --- NORTH ---
  "Uttar Pradesh": {
    state: "Uttar Pradesh",
    zone: "North",
    topDistricts: ["Lucknow", "Noida", "Greater Noida", "Ghaziabad", "Kanpur", "Agra", "Varanasi", "Meerut", "Prayagraj", "Bareilly", "Aligarh"],
    recommendedProducts: ["Tillers", "Brush Cutters", "Portable Sprayers", "Chainsaw", "Hand Tools", "Glues"],
    adStrategyTip: "Split campaigns into Urban NCR (Noida/Ghaziabad for Gardena urban gardening) vs Agricultural belt (Lucknow/Kanpur/Varanasi for BKR Tillers & Sprayers).",
    seasonalityNotes: "Major crop sowing and seasonal farm prep in Oct–Nov and Feb–March."
  },
  "Delhi": {
    state: "Delhi",
    zone: "North",
    topDistricts: ["South Delhi", "West Delhi", "North Delhi", "East Delhi", "Dwarka", "Rohini", "Vasant Kunj", "Civil Lines", "Lutyens Zone"],
    recommendedProducts: ["Hose Reels", "Sprinklers", "Combisystem", "Hand Tools", "Glues", "Velcro Tapes"],
    adStrategyTip: "High-income terrace/balcony gardening market. Promote compact hose reels (City Gardening), automatic tap timers, and clean home-repair glues.",
    seasonalityNotes: "Winter flowers & garden setup peaks between October and February."
  },
  "Punjab": {
    state: "Punjab",
    zone: "North",
    topDistricts: ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda", "SAS Nagar (Mohali)", "Hoshiarpur", "Pathankot", "Moga", "Sangrur"],
    recommendedProducts: ["Brush Cutters", "Tillers", "Chainsaw", "Fogging Machine", "Garden Machinery", "Hand Tools"],
    adStrategyTip: "Focus on heavy-duty reliability, fuel efficiency, and post-harvest crop field clearing. Highlight BKR machine durability in Punjabi/Hindi ad copies.",
    seasonalityNotes: "Intense machine clearing and seasonal farming operations post-paddy and pre-wheat harvest."
  },
  "Haryana": {
    state: "Haryana",
    zone: "North",
    topDistricts: ["Gurugram", "Faridabad", "Karnal", "Panipat", "Hisar", "Ambala", "Sonipat", "Rohtak", "Yamunanagar", "Sirsa"],
    recommendedProducts: ["Tillers", "Brush Cutters", "Sprinklers", "Hose Reels", "Fogging Machine", "Hand Tools"],
    adStrategyTip: "Dual market: Gurugram/Faridabad high-end residential landscaping vs GT Road belt (Karnal, Panipat, Ambala) agricultural machinery demand.",
    seasonalityNotes: "Surge during pre-winter crop sowing and lawn renovation."
  },
  "Himachal Pradesh": {
    state: "Himachal Pradesh",
    zone: "North",
    topDistricts: ["Shimla", "Kullu", "Mandi", "Solan", "Kangra (Dharamshala)", "Bilaspur", "Sirmaur", "Chamba", "Kinnaur"],
    recommendedProducts: ["Chainsaw", "Pole Pruners", "Brush Cutters", "Snow Chains", "Portable Sprayers"],
    adStrategyTip: "🏆 #1 Lowest CPL in India (₹26.6/lead). High orchard maintenance intent (apple/stone fruits in Shimla/Kullu). Push winter chainsaws, pruning tools & snow chains.",
    seasonalityNotes: "Heavy pruning season in winter (Nov–Feb); apple orchard seasonal spray cycles."
  },
  "Rajasthan": {
    state: "Rajasthan",
    zone: "North",
    topDistricts: ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Alwar", "Bhilwara", "Sikar", "Pali"],
    recommendedProducts: ["Drip irrigation", "Sprinklers", "Portable Sprayers", "Hand Tools", "Glues"],
    adStrategyTip: "Water-saving products are essential. Farmhouse and heritage properties in Jaipur & Udaipur respond very well to Gardena sprinklers and drip irrigation.",
    seasonalityNotes: "Irrigation equipment demand spikes during Rabi crop season and dry winter months."
  },
  "Chandigarh": {
    state: "Chandigarh",
    zone: "North",
    topDistricts: ["Chandigarh Sector Belt", "Panchkula", "Mohali (SAS Nagar)", "Zirakpur", "Kharar"],
    recommendedProducts: ["Hose Reels", "Lawn Mowers", "Sprinklers", "Combisystem", "Hand Tools"],
    adStrategyTip: "The highest per-capita residential garden ownership in North India. High willingness to pay for premium Gardena robotic/electric mowers and hose boxes.",
    seasonalityNotes: "Year-round garden pride; winter flower season is huge (Oct–March)."
  },
  "Jammu and Kashmir": {
    state: "Jammu and Kashmir",
    zone: "North",
    topDistricts: ["Jammu", "Srinagar", "Udhampur", "Anantnag", "Baramulla", "Pulwama", "Sopore", "Kathua"],
    recommendedProducts: ["Chainsaw", "Pole Pruners", "Snow Chains", "Brush Cutters", "Portable Sprayers"],
    adStrategyTip: "Orchard pruning in Kashmir apple valleys and winter snow driving in Jammu-Srinagar highway corridor. Push snow chains and cold-weather chainsaws.",
    seasonalityNotes: "Winter orchard dormancy pruning (Nov–Feb); heavy snowfall preparation."
  },
  "Uttarakhand": {
    state: "Uttarakhand",
    zone: "North",
    topDistricts: ["Dehradun", "Haridwar", "Rishikesh", "Nainital", "Haldwani", "Udham Singh Nagar", "Roorkee", "Almora"],
    recommendedProducts: ["Chainsaw", "Hose Reels", "Brush Cutters", "Snow Chains", "Garden Machinery"],
    adStrategyTip: "Resort/hotel gardens in Dehradun, Mussoorie & Nainital require lawn care. Hill terrain demands chainsaws and pruners.",
    seasonalityNotes: "Autumn tourist season prep and winter tree maintenance."
  },
  "Ladakh": {
    state: "Ladakh",
    zone: "North",
    topDistricts: ["Leh", "Kargil"],
    recommendedProducts: ["Snow Chains", "Chainsaw", "Heavy Duty Waterproof Tape", "Hand Tools"],
    adStrategyTip: "Extreme sub-zero climate. Heavy snow protection and vehicle snow chain traction are primary demand drivers.",
    seasonalityNotes: "Extreme winter freeze (Nov–March)."
  },

  // --- SOUTH ---
  "Karnataka": {
    state: "Karnataka",
    zone: "South",
    topDistricts: ["Bengaluru Urban", "Bengaluru Rural", "Mysuru", "Hubballi-Dharwad", "Mangaluru", "Belagavi", "Shivamogga", "Davanagere", "Udupi"],
    recommendedProducts: ["Hose Reels", "Sprinklers", "Drip irrigation", "Combisystem", "Garden Pruners", "Glues"],
    adStrategyTip: "Bengaluru is India's tech gardening capital. Ads for automated drip irrigation kits, smart watering, and ergonomic pruners yield high basket values.",
    seasonalityNotes: "Moderate climate year-round; steady terrace garden and coffee estate pruning demand."
  },
  "Kerala": {
    state: "Kerala",
    zone: "South",
    topDistricts: ["Ernakulam (Kochi)", "Thiruvananthapuram", "Thrissur", "Kozhikode", "Kottayam", "Palakkad", "Kannur", "Malappuram", "Kollam"],
    recommendedProducts: ["Brush Cutters", "Chainsaw", "Pole Pruners", "Hose Reels", "Portable Sprayers", "Waterproof Tape"],
    adStrategyTip: "High rainfall & lush vegetation demand powerful brush cutters, weed clearers, and tree pruners. Extremely low Cost Per Lead (avg ₹38). Target plantation owners.",
    seasonalityNotes: "Active vegetation growth; weed clearing and rubber/spice plantation maintenance."
  },
  "Tamil Nadu": {
    state: "Tamil Nadu",
    zone: "South",
    topDistricts: ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tiruppur", "Erode", "Vellore", "Kanchipuram", "Thanjavur"],
    recommendedProducts: ["Drip irrigation", "Sprinklers", "Waterproof Tape", "Glues", "Brush Cutters", "Hand Tools"],
    adStrategyTip: "Water-conservation and drip automation campaigns perform best in Coimbatore and Chennai. Industrial tapes sell strongly in textile/auto belts (Tiruppur/Salem).",
    seasonalityNotes: "Northeast monsoon season (Oct–Dec) drives planting and garden maintenance."
  },
  "Telangana": {
    state: "Telangana",
    zone: "South",
    topDistricts: ["Hyderabad", "Ranga Reddy", "Medchal–Malkajgiri", "Warangal", "Nizamabad", "Karimnagar", "Khammam"],
    recommendedProducts: ["Drip irrigation", "Hose Reels", "Sprinklers", "Glues", "Velcro Tapes"],
    adStrategyTip: "Gated communities and villa layouts in Gachibowli, Kokapet, and Jubilee Hills are prime for Gardena automatic watering systems.",
    seasonalityNotes: "Dry climate demands efficient automated watering solutions."
  },
  "Andhra Pradesh": {
    state: "Andhra Pradesh",
    zone: "South",
    topDistricts: ["Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Nellore", "Rajahmundry", "Kakinada", "Kurnool", "Anantapur"],
    recommendedProducts: ["Drip irrigation", "Sprinklers", "Portable Sprayers", "Waterproof Tape"],
    adStrategyTip: "Aqua-farming and horticulture belts (Guntur/Vijayawada/Godavari) demand sprayers and waterproof sealants.",
    seasonalityNotes: "Agricultural cycles and coastal post-cyclone weatherproofing."
  },
  "Puducherry": {
    state: "Puducherry",
    zone: "South",
    topDistricts: ["Puducherry", "Karaikal", "Mahe", "Yanam"],
    recommendedProducts: ["Hose Reels", "Sprinklers", "Garden Pruners", "Glues"],
    adStrategyTip: "Heritage French quarter villas, coastal guest houses and boutique hotels. Target aesthetic gardening tools.",
    seasonalityNotes: "Coastal tourism season (Nov–Feb)."
  },
  "Lakshadweep": {
    state: "Lakshadweep",
    zone: "South",
    topDistricts: ["Kavaratti", "Agatti", "Amini", "Andrott"],
    recommendedProducts: ["Waterproof Tape", "Heavy Duty Glues", "Hand Tools"],
    adStrategyTip: "Island maritime environment. Strong demand for heavy-duty marine waterproof tape and weather sealants.",
    seasonalityNotes: "Heavy maritime monsoon exposure."
  },

  // --- EAST ---
  "West Bengal": {
    state: "West Bengal",
    zone: "East",
    topDistricts: ["Kolkata", "Howrah", "North 24 Parganas", "Siliguri", "South 24 Parganas", "Asansol", "Durgapur", "Hooghly", "Darjeeling"],
    recommendedProducts: ["Brush Cutters", "Chainsaw", "Glues", "Velcro Tapes", "Sprinklers"],
    adStrategyTip: "Kolkata urban DIY market converts on adhesives & tapes. Tea garden belts (Siliguri/Darjeeling) convert on brush cutters and vegetation maintenance.",
    seasonalityNotes: "Post-monsoon clearing and industrial factory repairs."
  },
  "Bihar": {
    state: "Bihar",
    zone: "East",
    topDistricts: ["Patna", "Muzaffarpur", "Gaya", "Bhagalpur", "Darbhanga", "Purnia", "Begusarai", "Samastipur"],
    recommendedProducts: ["Tillers", "Portable Sprayers", "Brush Cutters", "Hand Tools"],
    adStrategyTip: "Focus on affordable power tillers and pest-spraying equipment for smallholder farmers.",
    seasonalityNotes: "Rabi & Kharif agricultural seasons."
  },
  "Odisha": {
    state: "Odisha",
    zone: "East",
    topDistricts: ["Bhubaneswar", "Cuttack", "Rourkela", "Puri", "Sambalpur", "Balasore", "Berhampur"],
    recommendedProducts: ["Waterproof Tape", "Portable Sprayers", "Brush Cutters", "Hand Tools"],
    adStrategyTip: "Coastal moisture demands waterproof adhesives. Bhubaneswar residential market is expanding rapidly.",
    seasonalityNotes: "Monsoon and cyclone weatherproofing."
  },
  "Jharkhand": {
    state: "Jharkhand",
    zone: "East",
    topDistricts: ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro", "Hazaribagh", "Deoghar"],
    recommendedProducts: ["Glues", "Velcro Tapes", "Hand Tools", "Brush Cutters"],
    adStrategyTip: "Industrial manufacturing hub in Jamshedpur/Dhanbad. Target workshops and industrial maintenance.",
    seasonalityNotes: "Year-round industrial demand."
  },
  "Andaman and Nicobar Islands": {
    state: "Andaman and Nicobar Islands",
    zone: "East",
    topDistricts: ["South Andaman (Port Blair)", "North and Middle Andaman", "Nicobar"],
    recommendedProducts: ["Waterproof Tape", "Brush Cutters", "Chainsaw", "Glues"],
    adStrategyTip: "Tropical rainforest vegetation and coastal marine humidity. High conversion on heavy waterproof sealants and wood cutting tools.",
    seasonalityNotes: "Tropical monsoon maintenance."
  },

  // --- CENTRAL ---
  "Madhya Pradesh": {
    state: "Madhya Pradesh",
    zone: "Central",
    topDistricts: ["Indore", "Bhopal", "Jabalpur", "Gwalior", "Ujjain", "Sagar", "Dewas", "Ratlam", "Satna", "Rewa"],
    recommendedProducts: ["Tillers", "Portable Sprayers", "Drip irrigation", "Brush Cutters", "Hand Tools"],
    adStrategyTip: "Indore & Bhopal lead urban sales. Focus on multi-purpose power tillers and chemical sprayers in surrounding soy and wheat farming districts.",
    seasonalityNotes: "Kharif and Rabi seasonal crop cycles."
  },
  "Chhattisgarh": {
    state: "Chhattisgarh",
    zone: "Central",
    topDistricts: ["Raipur", "Bhilai-Durg", "Bilaspur", "Korba", "Rajnandgaon", "Jagdalpur"],
    recommendedProducts: ["Hand Tools", "Portable Sprayers", "Brush Cutters", "Glues"],
    adStrategyTip: "Raipur & Bhilai steel/industrial corridors. Agricultural demand in southern paddy belts.",
    seasonalityNotes: "Paddy crop harvesting and winter maintenance."
  },

  // --- NORTH EAST ---
  "Assam": {
    state: "Assam",
    zone: "North East",
    topDistricts: ["Guwahati (Kamrup Metro)", "Dibrugarh", "Silchar", "Jorhat", "Nagaon", "Tinsukia", "Tezpur", "Bongaigaon"],
    recommendedProducts: ["Brush Cutters", "Chainsaw", "Portable Sprayers", "Waterproof Tape"],
    adStrategyTip: "High vegetation growth in tea gardens and rural homesteads. Focus on brush cutters, weed whackers, and roof waterproofing tape.",
    seasonalityNotes: "Monsoon weed surges and tea estate maintenance."
  },
  "Tripura": {
    state: "Tripura",
    zone: "North East",
    topDistricts: ["West Tripura (Agartala)", "Gomati", "South Tripura", "Dhalai"],
    recommendedProducts: ["Portable Sprayers", "Brush Cutters", "Waterproof Tape", "Hand Tools"],
    adStrategyTip: "Rubber plantations and agriculture around Agartala. Focus on spraying pumps and vegetation clearing.",
    seasonalityNotes: "Monsoon and post-monsoon farm care."
  },
  "Meghalaya": {
    state: "Meghalaya",
    zone: "North East",
    topDistricts: ["East Khasi Hills (Shillong)", "West Garo Hills (Tura)", "Ri-Bhoi"],
    recommendedProducts: ["Chainsaw", "Brush Cutters", "Waterproof Tape", "Hand Tools"],
    adStrategyTip: "World's highest rainfall region. Roof leak repair, waterproof sealants, and wood cutting chainsaws for hill terrain.",
    seasonalityNotes: "Extreme rainfall maintenance."
  },
  "Manipur": {
    state: "Manipur",
    zone: "North East",
    topDistricts: ["Imphal West", "Imphal East", "Thoubal", "Bishnupur", "Churachandpur"],
    recommendedProducts: ["Portable Sprayers", "Brush Cutters", "Hand Tools", "Glues"],
    adStrategyTip: "Horticulture and small-scale farming around Imphal valley.",
    seasonalityNotes: "Paddy and vegetable crop seasons."
  },
  "Nagaland": {
    state: "Nagaland",
    zone: "North East",
    topDistricts: ["Dimapur", "Kohima", "Mokokchung", "Chumoukedima"],
    recommendedProducts: ["Chainsaw", "Pole Pruners", "Brush Cutters", "Hand Tools"],
    adStrategyTip: "Heavy forestry, terrace farming and hillside wood cutting. High demand for durable gasoline chainsaws.",
    seasonalityNotes: "Autumn and winter wood collection."
  },
  "Mizoram": {
    state: "Mizoram",
    zone: "North East",
    topDistricts: ["Aizawl", "Lunglei", "Champhai", "Kolasib"],
    recommendedProducts: ["Chainsaw", "Brush Cutters", "Waterproof Tape"],
    adStrategyTip: "Hilly terrain forestry and bamboo craft. Focus on lightweight power tools and weatherproofing.",
    seasonalityNotes: "Jhum farming and seasonal terrace preparation."
  },
  "Arunachal Pradesh": {
    state: "Arunachal Pradesh",
    zone: "North East",
    topDistricts: ["Papum Pare (Itanagar)", "Changlang", "West Kameng", "Tawang", "East Siang"],
    recommendedProducts: ["Chainsaw", "Snow Chains", "Brush Cutters", "Waterproof Tape"],
    adStrategyTip: "High-altitude mountainous terrain and dense forest cover. Focus on heavy-duty chainsaws, winter snow chains, and emergency repair tapes.",
    seasonalityNotes: "Winter cold and forest management."
  },
  "Sikkim": {
    state: "Sikkim",
    zone: "North East",
    topDistricts: ["East Sikkim (Gangtok)", "South Sikkim (Namchi)", "West Sikkim (Gyalshing)", "North Sikkim (Mangan)"],
    recommendedProducts: ["Brush Cutters", "Hand Tools", "Sprinklers", "Chainsaw"],
    adStrategyTip: "India's 100% organic state. High demand for eco-friendly garden tools, manual sprayers, and horticulture pruners for cardamom and ginger farms.",
    seasonalityNotes: "Spring planting and winter orchard pruning."
  }
};

// Phone prefix mapping moved to @/lib/phoneState (re-exported at top of file)

export interface AggregatedGeoRow {
  state: string;
  zone: string;
  isIndianState: boolean;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  leads: number;
  whatsAppLeads: number;
  totalInboundDemand: number;
  cpl: number;
  cplRating: "Top Efficiency 🏆" | "High Volume & Efficient 🔥" | "Balanced ⚖️" | "Moderate / Selective 📊";
  cplColor: string;
  nationalSharePct: number;
  topDistricts: string[];
  recommendedProducts: string[];
  adStrategyTip: string;
  seasonalityNotes: string;
  googleSpend?: number;
  googleClicks?: number;
  googleImpressions?: number;
  googleConversions?: number;
  googleTopCities?: Array<{ city: string; spend: number; clicks: number; conversions: number; locationType: string }>;
  googleCriteriaCount?: number;
}

export interface GeoReportData {
  summary: {
    totalSpend: number;
    totalLeads: number;
    totalWhatsAppLeads: number;
    avgCpl: number;
    topStateByVolume: string;
    topStateByEfficiency: string;
    totalStatesActive: number;
    selectedTimeRange: string;
    selectedBrand: string;
    selectedPlatform: "ALL" | "META" | "GOOGLE";
    googleTotalSpend: number;
    googleTotalClicks: number;
    googleTotalConversions: number;
    from?: string;
    to?: string;
    brandCounts: {
      ALL: number;
      Gardena: number;
      BKR: number;
      Gorilla: number;
      Velcro: number;
      "Halte All": number;
      [key: string]: number;
    };
  };
  zones: {
    zone: string;
    spend: number;
    leads: number;
    cpl: number;
    sharePct: number;
  }[];
  states: AggregatedGeoRow[];
}

export const BRAND_PRODUCT_CATALOG: Record<string, {
  name: string;
  defaultProducts: string[];
  tipsPrefix: string;
}> = {
  "Gardena": {
    name: "Gardena",
    defaultProducts: ["RollUp Hose Reel", "AquaZoom Sprinklers", "Micro-Drip System", "Combisystem Tools", "PowerMax Lawn Mowers", "Water Timers"],
    tipsPrefix: "Focus on premium German watering systems, automated balcony/terrace drip kits, and villa lawn irrigation."
  },
  "BKR": {
    name: "BKR",
    defaultProducts: ["52cc Brush Cutter", "Mini Power Tiller", "2-Stroke Chainsaw", "Portable Power Sprayer", "Thermal Fogging Machine", "Earth Auger"],
    tipsPrefix: "High agricultural & farm machinery intent. Highlight BKR machine durability, spare parts availability, and fuel efficiency."
  },
  "Gorilla": {
    name: "Gorilla",
    defaultProducts: ["Gorilla Waterproof Patch & Seal", "Heavy Duty Mounting Tape", "Gorilla Super Glue Gel", "All Weather Tape", "Wood Glue"],
    tipsPrefix: "Focus on commercial, workshop and household waterproof leak repairs, industrial bonding, and anti-vibration mounting."
  },
  "Velcro": {
    name: "Velcro",
    defaultProducts: ["ONE-WRAP Cable Ties", "Heavy Duty Industrial Tape", "Sticky Back Hook & Loop", "Garden Plant Ties", "Strap Roll"],
    tipsPrefix: "Target IT hubs, office setups, and electrical contractors for cable management, alongside agricultural plant tying."
  },
  "Halte All": {
    name: "Halte All",
    defaultProducts: ["Gardena Hose Reels", "BKR Brush Cutters", "Gorilla Waterproof Tape", "Velcro ONE-WRAP", "BKR Tillers"],
    tipsPrefix: "Omnichannel brand portfolio spanning professional gardening, heavy agriculture, and commercial DIY sealants."
  }
};

function getFilteredBrandProducts(brand: string, baseProducts: string[]): string[] {
  if (brand === "ALL") return baseProducts;
  if (brand === "Gardena") {
    const matched = baseProducts.filter(p => /hose|sprinkler|drip|mower|combisystem|garden|pruner|secateur/i.test(p));
    return matched.length > 0 ? matched : BRAND_PRODUCT_CATALOG.Gardena.defaultProducts.slice(0, 4);
  }
  if (brand === "BKR") {
    const matched = baseProducts.filter(p => /cutter|tiller|sprayer|chainsaw|fog|auger|brush|machinery|tool/i.test(p));
    return matched.length > 0 ? matched : BRAND_PRODUCT_CATALOG.BKR.defaultProducts.slice(0, 4);
  }
  if (brand === "Gorilla") {
    const matched = baseProducts.filter(p => /glue|tape|seal|waterproof|patch|mount|adhesive/i.test(p));
    return matched.length > 0 ? matched : BRAND_PRODUCT_CATALOG.Gorilla.defaultProducts.slice(0, 4);
  }
  if (brand === "Velcro") {
    const matched = baseProducts.filter(p => /velcro|tie|strap|hook|loop|fastener|tape/i.test(p));
    return matched.length > 0 ? matched : BRAND_PRODUCT_CATALOG.Velcro.defaultProducts.slice(0, 4);
  }
  return baseProducts;
}

function getFilteredBrandTip(brand: string, baseTip: string): string {
  if (brand === "ALL") return baseTip;
  const brandCatalog = BRAND_PRODUCT_CATALOG[brand];
  if (!brandCatalog) return baseTip;

  if (brand === "Gardena") {
    return `${brandCatalog.tipsPrefix} Tailor ad creative with high-res video demonstrations of tap timers and retractable reels.`;
  }
  if (brand === "BKR") {
    return `${brandCatalog.tipsPrefix} Run Hindi/regional audio video ads emphasizing 2-stroke power and nationwide COD support.`;
  }
  if (brand === "Gorilla") {
    return `${brandCatalog.tipsPrefix} Showcase extreme stress test videos (underwater leak repair, heavy load holding).`;
  }
  if (brand === "Velcro") {
    return `${brandCatalog.tipsPrefix} Highlight reusable fastener strength for home organization, server rack wire routing, and agriculture.`;
  }
  return baseTip;
}

const geoReportCache = new Map<string, { data: GeoReportData; expiresAt: number }>();

export function invalidateGeoReportCache() {
  geoReportCache.clear();
}

export async function getGeographicalReport(
  timeRange: "all" | "90d" | "30d" | "7d" | "custom" = "all",
  brandFilter: string = "ALL",
  customRange?: { from?: Date; to?: Date },
  platformFilter: "ALL" | "META" | "GOOGLE" = "ALL"
): Promise<GeoReportData> {
  const rawStart = customRange?.from;
  const rawEnd = customRange?.to;
  const customStart = rawStart && !isNaN(rawStart.getTime()) ? rawStart : undefined;
  const customEnd = rawEnd && !isNaN(rawEnd.getTime()) ? rawEnd : undefined;

  const cacheKey = customStart
    ? `geo_custom_${customStart.toISOString()}_${customEnd?.toISOString()}_${brandFilter}_${platformFilter}`
    : `geo_${timeRange}_${brandFilter}_${platformFilter}`;
  const nowMs = Date.now();
  const cached = geoReportCache.get(cacheKey);
  if (cached && nowMs < cached.expiresAt) {
    return cached.data;
  }

  let targetDate = new Date("2020-01-01T00:00:00.000Z");
  if (timeRange === "90d") {
    targetDate = new Date("2026-07-01T00:00:00.000Z");
  } else if (timeRange === "30d" || timeRange === "7d") {
    targetDate = new Date("2026-10-01T00:00:00.000Z");
  } else if (timeRange === "custom" && customStart) {
    const diffDays = customEnd ? Math.round((customEnd.getTime() - customStart.getTime()) / (1000 * 60 * 60 * 24)) : 30;
    targetDate = diffDays > 60 ? new Date("2026-07-01T00:00:00.000Z") : new Date("2026-10-01T00:00:00.000Z");
  }

  const platformWhere = platformFilter !== "ALL" ? { adConnection: { platform: platformFilter } } : {};

  const liveDateFilter = customStart
    ? { gte: customStart, ...(customEnd ? { lte: customEnd } : {}) }
    : timeRange === "7d"
    ? { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    : null;

  // Run independent database queries concurrently to minimize cross-region round-trips
  const [initialMetrics, liveAgg, allLeads] = await Promise.all([
    prisma.geoMetric.findMany({
      where: { date: targetDate, ...platformWhere },
      include: { adConnection: { select: { platform: true } } }
    }),
    liveDateFilter
      ? prisma.dailyMetric.aggregate({
          where: { date: liveDateFilter },
          _sum: { spend: true }
        })
      : Promise.resolve(null),
    prisma.lead.findMany({
      where: liveDateFilter ? { createdAt: liveDateFilter } : undefined,
      select: {
        contactRef: true,
        adSet: {
          select: {
            campaign: {
              select: {
                region: true,
                brand: {
                  select: { name: true }
                }
              }
            }
          }
        }
      }
    })
  ]);

  let metrics = initialMetrics;

  // If no metrics for specific preset, fallback to all metrics
  if (metrics.length === 0) {
    metrics = await prisma.geoMetric.findMany({
      where: { date: new Date("2020-01-01T00:00:00.000Z"), ...platformWhere },
      include: { adConnection: { select: { platform: true } } }
    });
    if (metrics.length === 0) {
      metrics = await prisma.geoMetric.findMany({
        where: platformWhere,
        include: { adConnection: { select: { platform: true } } }
      });
    }
  }

  let livePeriodSpend: number | null = null;
  if (liveAgg?._sum?.spend) {
    livePeriodSpend = Number(liveAgg._sum.spend);
  }

  const brandCounts: Record<string, number> = {
    ALL: allLeads.length,
    Gardena: 0,
    BKR: 0,
    Gorilla: 0,
    Velcro: 0,
    "Halte All": 0
  };

  for (const l of allLeads) {
    const bName = l.adSet?.campaign?.brand?.name;
    if (bName === "Gardena") brandCounts.Gardena++;
    else if (bName === "BKR") brandCounts.BKR++;
    else if (bName === "Gorilla") brandCounts.Gorilla++;
    else if (bName === "Velcro") brandCounts.Velcro++;
    else brandCounts["Halte All"]++;
  }

  // Filter leads if brand specified
  const filteredLeads = brandFilter === "ALL"
    ? allLeads
    : allLeads.filter(l => {
        const bName = l.adSet?.campaign?.brand?.name;
        if (brandFilter === "Halte All") return !bName || bName === "Halte All";
        return bName === brandFilter;
      });

  const whatsAppByState: Record<string, number> = {};
  let totalWhatsAppLeads = 0;

  for (const l of filteredLeads) {
    let resolvedState: string | null = null;

    // Check phone prefix safely
    const match = typeof l.contactRef === "string" ? l.contactRef.match(/\+91([6-9]\d{3})/) : null;
    if (match && PHONE_PREFIX_TO_STATE[match[1]]) {
      resolvedState = PHONE_PREFIX_TO_STATE[match[1]];
    }

    // Fallback to campaign region if unmapped
    if (!resolvedState && l.adSet?.campaign?.region) {
      const reg = l.adSet.campaign.region.toLowerCase();
      if (reg.includes("west")) resolvedState = "Maharashtra";
      else if (reg.includes("north")) resolvedState = "Punjab";
    }

    if (resolvedState) {
      whatsAppByState[resolvedState] = (whatsAppByState[resolvedState] || 0) + 1;
      totalWhatsAppLeads++;
    }
  }

  // Ad spend weighting multiplier based on brand share
  const brandSpendMultiplier: Record<string, number> = {
    "ALL": 1.0,
    "Halte All": 0.655,
    "BKR": 0.160,
    "Gardena": 0.138,
    "Gorilla": 0.033,
    "Velcro": 0.014
  };
  const multiplier = brandSpendMultiplier[brandFilter] ?? 1.0;

  // Proportional time-scaling for custom or live periods
  const rawSnapshotSpend = metrics.reduce((acc, m) => acc + Number(m.spend), 0);
  const timeScale = (livePeriodSpend !== null && livePeriodSpend > 0 && rawSnapshotSpend > 0)
    ? (livePeriodSpend / rawSnapshotSpend)
    : 1.0;

  // Aggregate by state (combining Meta & Google cleanly)
  const stateMap: Record<string, {
    spend: number;
    impressions: number;
    clicks: number;
    leads: number;
    googleSpend: number;
    googleClicks: number;
    googleImpressions: number;
    googleConversions: number;
    googleTopCities: Array<{ city: string; spend: number; clicks: number; conversions: number; locationType: string }>;
    googleCriteriaCount: number;
  }> = {};
  let totalSpend = 0;
  let totalMetaLeads = 0;
  let googleTotalSpend = 0;
  let googleTotalClicks = 0;
  let googleTotalConversions = 0;

  for (const m of metrics) {
    const s = m.region;
    if (!stateMap[s]) {
      stateMap[s] = {
        spend: 0,
        impressions: 0,
        clicks: 0,
        leads: 0,
        googleSpend: 0,
        googleClicks: 0,
        googleImpressions: 0,
        googleConversions: 0,
        googleTopCities: [],
        googleCriteriaCount: 0
      };
    }
    const isGoogle = m.adConnection?.platform === "GOOGLE";
    const raw = (m.rawResponse as any) || {};
    const scaleFactor = multiplier * (isGoogle ? 1 : timeScale);
    const spend = Number(m.spend) * scaleFactor;
    const impressions = Math.round(m.impressions * scaleFactor);
    const clicks = Math.round(m.clicks * scaleFactor);
    const convExact = isGoogle ? Number(raw.conversionsExact ?? m.leads ?? 0) * multiplier : 0;
    const leads = isGoogle
      ? Math.round(convExact)
      : Math.round((m.firstReplies + m.leads + m.conversations) * scaleFactor);

    stateMap[s].spend += spend;
    stateMap[s].impressions += impressions;
    stateMap[s].clicks += clicks;
    stateMap[s].leads += leads;
    totalSpend += spend;
    totalMetaLeads += leads;

    if (isGoogle) {
      stateMap[s].googleSpend += spend;
      stateMap[s].googleClicks += m.clicks;
      stateMap[s].googleImpressions += m.impressions;
      stateMap[s].googleConversions += convExact;
      if (Array.isArray(raw.topCities)) {
        stateMap[s].googleTopCities.push(...raw.topCities);
      }
      if (Array.isArray(raw.locationCriteria)) {
        stateMap[s].googleCriteriaCount += raw.locationCriteria.length;
      }
      googleTotalSpend += spend;
      googleTotalClicks += m.clicks;
      googleTotalConversions += convExact;
    }
  }

  // Build state rows
  const states: AggregatedGeoRow[] = Object.entries(stateMap)
    .filter(([state, data]) => {
      // Exclude obvious foreign or test regions from primary view
      const isKnownIndian = !!INDIAN_STATE_INTELLIGENCE[state];
      return isKnownIndian || data.leads > 5;
    })
    .map(([state, data]) => {
      const isIndianState = !!INDIAN_STATE_INTELLIGENCE[state];
      const intel = INDIAN_STATE_INTELLIGENCE[state] || {
        state,
        zone: "North",
        topDistricts: ["Major District Centers"],
        recommendedProducts: ["Gardena & BKR Complete Kits"],
        adStrategyTip: "Test broad audience targeting with localized Hindi/English copy.",
        seasonalityNotes: "Standard seasonal demand."
      };

      const cpl = data.leads > 0 ? Math.round(data.spend / data.leads) : 0;
      const sharePct = totalMetaLeads > 0 ? Math.round((data.leads / totalMetaLeads) * 1000) / 10 : 0;
      const whatsAppCount = whatsAppByState[state] || 0;
      const totalInboundDemand = data.leads + whatsAppCount;

      let cplRating: AggregatedGeoRow["cplRating"] = "Balanced ⚖️";
      let cplColor = "text-sky-600 bg-sky-50 border-sky-200";

      if (cpl > 0 && cpl <= 40) {
        cplRating = "Top Efficiency 🏆";
        cplColor = "text-emerald-700 bg-emerald-50 border-emerald-200";
      } else if (cpl > 40 && cpl <= 65) {
        cplRating = "High Volume & Efficient 🔥";
        cplColor = "text-indigo-700 bg-indigo-50 border-indigo-200";
      } else if (cpl > 65 && cpl <= 85) {
        cplRating = "Balanced ⚖️";
        cplColor = "text-amber-700 bg-amber-50 border-amber-200";
      } else {
        cplRating = "Moderate / Selective 📊";
        cplColor = "text-stone-700 bg-stone-100 border-stone-200";
      }

      const ctr = data.impressions > 0 ? Math.round((data.clicks / data.impressions) * 10000) / 100 : 0;
      const cpc = data.clicks > 0 ? Math.round((data.spend / data.clicks) * 100) / 100 : 0;

      return {
        state,
        zone: intel.zone,
        isIndianState,
        spend: Math.round(data.spend),
        impressions: data.impressions,
        clicks: data.clicks,
        ctr,
        cpc,
        leads: data.leads,
        whatsAppLeads: whatsAppCount,
        totalInboundDemand,
        cpl,
        cplRating,
        cplColor,
        nationalSharePct: sharePct,
        topDistricts: intel.topDistricts,
        recommendedProducts: getFilteredBrandProducts(brandFilter, intel.recommendedProducts),
        adStrategyTip: getFilteredBrandTip(brandFilter, intel.adStrategyTip),
        seasonalityNotes: intel.seasonalityNotes,
        googleSpend: Math.round(data.googleSpend),
        googleClicks: data.googleClicks,
        googleImpressions: data.googleImpressions,
        googleConversions: Math.round(data.googleConversions * 10) / 10,
        googleTopCities: data.googleTopCities.slice(0, 6),
        googleCriteriaCount: data.googleCriteriaCount
      };
    })
    .sort((a, b) => b.leads - a.leads);

  // Group by Zone
  const zoneMap: Record<string, { spend: number; leads: number }> = {};
  for (const s of states.filter(s => s.isIndianState)) {
    if (!zoneMap[s.zone]) zoneMap[s.zone] = { spend: 0, leads: 0 };
    zoneMap[s.zone].spend += s.spend;
    zoneMap[s.zone].leads += s.leads;
  }

  const zones = Object.entries(zoneMap)
    .map(([zone, data]) => ({
      zone,
      spend: data.spend,
      leads: data.leads,
      cpl: data.leads > 0 ? Math.round(data.spend / data.leads) : 0,
      sharePct: totalMetaLeads > 0 ? Math.round((data.leads / totalMetaLeads) * 1000) / 10 : 0
    }))
    .sort((a, b) => b.leads - a.leads);

  const topStateByVolume = states[0]?.state || "Maharashtra";
  const efficientStates = states.filter(s => s.leads >= 30 && s.cpl > 0).sort((a, b) => a.cpl - b.cpl);
  const topStateByEfficiency = efficientStates[0]?.state || "Himachal Pradesh";

  const reportResult: GeoReportData = {
    summary: {
      totalSpend: Math.round(totalSpend),
      totalLeads: totalMetaLeads,
      totalWhatsAppLeads,
      avgCpl: totalMetaLeads > 0 ? Math.round(totalSpend / totalMetaLeads) : 0,
      topStateByVolume,
      topStateByEfficiency,
      totalStatesActive: states.length,
      selectedTimeRange: timeRange,
      selectedBrand: brandFilter,
      selectedPlatform: platformFilter,
      googleTotalSpend: Math.round(googleTotalSpend),
      googleTotalClicks,
      googleTotalConversions: Math.round(googleTotalConversions * 10) / 10,
      from: customStart ? customStart.toISOString().split("T")[0] : undefined,
      to: customEnd ? customEnd.toISOString().split("T")[0] : undefined,
      brandCounts: {
        ALL: brandCounts.ALL || 0,
        Gardena: brandCounts.Gardena || 0,
        BKR: brandCounts.BKR || 0,
        Gorilla: brandCounts.Gorilla || 0,
        Velcro: brandCounts.Velcro || 0,
        "Halte All": brandCounts["Halte All"] || 0
      }
    },
    zones,
    states
  };

  geoReportCache.set(cacheKey, { data: reportResult, expiresAt: Date.now() + 300000 }); // 5 min cache
  return reportResult;
}

// resolvePhoneState is imported & re-exported from @/lib/phoneState at top of file.

