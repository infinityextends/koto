import type {
  IngestResponse,
  PlaceCategory,
  SourceLink,
} from "@/types/domain";

export interface StrategyResult {
  handled: boolean;
  response?: IngestResponse;
  rawTextForAi?: string;
  primarySourceLink?: SourceLink;
}

export interface IngestionStrategy {
  readonly name: string;
  canHandle(input: string, parsedUrl: URL | null): boolean;
  execute(
    input: string,
    parsedUrl: URL | null,
    manualCaption?: string
  ): Promise<StrategyResult>;
}

const CATEGORY_KEYWORDS: Array<{ category: PlaceCategory; pattern: RegExp }> = [
  {
    category: "cafe",
    pattern: /\b(cafe|coffee|koffee|espresso|matcha|roastery|tea house|bakery|kissaten)\b/i,
  },
  {
    category: "food",
    pattern: /\b(ramen|sushi|izakaya|restaurant|bistro|dinner|lunch|breakfast|market|street food|taco|pizza|noodle|omakase|yakitori|udon|soba)\b/i,
  },
  {
    category: "sightseeing",
    pattern: /\b(shrine|temple|museum|palace|castle|tower|observatory|deck|landmark|monument|cathedral|gallery)\b/i,
  },
  {
    category: "nature",
    pattern: /\b(park|garden|forest|mountain|beach|lake|trail|waterfall|botanical|island|river)\b/i,
  },
  {
    category: "stay",
    pattern: /\b(hotel|ryokan|hostel|airbnb|resort|inn|stay|guesthouse)\b/i,
  },
  {
    category: "shopping",
    pattern: /\b(shop|store|mall|boutique|vintage|bookstore|department|alley|arcade)\b/i,
  },
  {
    category: "nightlife",
    pattern: /\b(bar|pub|club|cocktail|speakeasy|jazz|rooftop|karaoke|yokocho)\b/i,
  },
  {
    category: "activity",
    pattern: /\b(onsen|spa|teamlab|workshop|tour|cruise|aquarium|zoo|theme park)\b/i,
  },
  {
    category: "transit",
    pattern: /\b(station|airport|terminal|ferry port|shinkansen)\b/i,
  },
];

export function inferCategoryFromText(text: string): PlaceCategory {
  for (const { category, pattern } of CATEGORY_KEYWORDS) {
    if (pattern.test(text)) {
      return category;
    }
  }
  return "other";
}

export function estimateDurationByCategory(category: PlaceCategory): number {
  switch (category) {
    case "cafe":
      return 45;
    case "food":
      return 60;
    case "sightseeing":
    case "nature":
      return 90;
    case "activity":
      return 120;
    case "stay":
      return 30;
    case "transit":
      return 20;
    default:
      return 60;
  }
}
