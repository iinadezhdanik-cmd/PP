import type {
  ActivityLevel,
  FoodItemRow,
  Gender,
  GoalType,
  MealStatus,
  MealType,
  PlateCategory,
} from "@/db/schema";

export interface CategoryMeta {
  key: PlateCategory;
  label: string;
  shortLabel: string;
  targetSharePct: number; // for the 3 core Harvard plate zones (50/25/25); healthy fats is accent
  handGuide: string;
  color: string;
  bgTint: string;
  borderTint: string;
  textColor: string;
  image?: string;
}

export const CATEGORY_META: Record<PlateCategory, CategoryMeta> = {
  vegetables_fruits: {
    key: "vegetables_fruits",
    label: "Овощи, зелень и фрукты",
    shortLabel: "Овощи и зелень",
    targetSharePct: 50,
    handGuide: "½ тарелки · мера — кулак",
    color: "#3E6B48",
    bgTint: "#EAF2EC",
    borderTint: "#C8DEC9",
    textColor: "#2D5235",
    image: "/images/category-veggies.png",
  },
  proteins: {
    key: "proteins",
    label: "Полезные белки",
    shortLabel: "Белки",
    targetSharePct: 25,
    handGuide: "¼ тарелки · мера — ладонь",
    color: "#C46347",
    bgTint: "#FAEEEA",
    borderTint: "#ECCAC0",
    textColor: "#97432B",
    image: "/images/category-protein.png",
  },
  complex_carbs: {
    key: "complex_carbs",
    label: "Сложные углеводы",
    shortLabel: "Углеводы",
    targetSharePct: 25,
    handGuide: "¼ тарелки · мера — горсть",
    color: "#C9922E",
    bgTint: "#FBF4E4",
    borderTint: "#EBDCB8",
    textColor: "#8F6519",
    image: "/images/category-carbs.png",
  },
  healthy_fats: {
    key: "healthy_fats",
    label: "Полезные жиры",
    shortLabel: "Жиры и масла",
    targetSharePct: 0,
    handGuide: "акцент · мера — большой палец",
    color: "#6D7A32",
    bgTint: "#F1F3E6",
    borderTint: "#D8DEC0",
    textColor: "#4F5A20",
  },
};

export const CATEGORY_ORDER: PlateCategory[] = [
  "vegetables_fruits",
  "proteins",
  "complex_carbs",
  "healthy_fats",
];

export const MEAL_META: Record<
  MealType,
  { key: MealType; label: string; dative: string; prepositional: string; timeHint: string }
> = {
  breakfast: {
    key: "breakfast",
    label: "Завтрак",
    dative: "к завтраку",
    prepositional: "В завтраке",
    timeHint: "07:00 – 10:30",
  },
  lunch: {
    key: "lunch",
    label: "Обед",
    dative: "к обеду",
    prepositional: "В обеде",
    timeHint: "12:30 – 15:00",
  },
  dinner: {
    key: "dinner",
    label: "Ужин",
    dative: "на ужин",
    prepositional: "В ужине",
    timeHint: "18:00 – 20:30",
  },
  snack: {
    key: "snack",
    label: "Перекус",
    dative: "в перекус",
    prepositional: "В перекусе",
    timeHint: "по ощущению голода",
  },
};

export const MEAL_ORDER: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

export const ACTIVITY_META: Record<
  ActivityLevel,
  { label: string; description: string; factor: number }
> = {
  sedentary: {
    label: "Спокойный ритм",
    description: "Работа за столом, мало пеших прогулок",
    factor: 1.2,
  },
  light: {
    label: "Лёгкая активность",
    description: "Прогулки или 1–2 мягкие тренировки в неделю",
    factor: 1.375,
  },
  moderate: {
    label: "Умеренная активность",
    description: "8–10 тыс. шагов или 3–4 тренировки в неделю",
    factor: 1.55,
  },
  active: {
    label: "Высокая активность",
    description: "Интенсивные занятия 5–6 раз в неделю",
    factor: 1.725,
  },
  very_active: {
    label: "Очень высокая",
    description: "Ежедневные тренировки или физическая работа",
    factor: 1.9,
  },
};

export const GOAL_META: Record<
  GoalType,
  { label: string; subtitle: string; multiplier: number; proteinPerKg: number; fatPerKg: number }
> = {
  lose: {
    label: "Мягкое снижение",
    subtitle: "Комфортный дефицит ~15% без стресса и взвешивания",
    multiplier: 0.85,
    proteinPerKg: 1.7,
    fatPerKg: 0.85,
  },
  maintain: {
    label: "Поддержание баланса",
    subtitle: "Стабильная энергия, лёгкость и привычка тарелки",
    multiplier: 1.0,
    proteinPerKg: 1.5,
    fatPerKg: 0.9,
  },
  gain: {
    label: "Укрепление и набор",
    subtitle: "Мягкий профицит ~12% с акцентом на белок и крупы",
    multiplier: 1.12,
    proteinPerKg: 1.8,
    fatPerKg: 0.95,
  },
};

export const PORTION_OPTIONS = [
  { value: 0.5, label: "½", hint: "половина порции" },
  { value: 1, label: "1", hint: "стандартная" },
  { value: 1.5, label: "1.5", hint: "щедрая" },
  { value: 2, label: "2", hint: "двойная" },
];

export interface ProfileStatsInput {
  gender: Gender;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
}

export interface DailyTargets {
  bmr: number;
  tdee: number;
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
  portionTargets: Record<PlateCategory, number>;
}

export function calculateDailyTargets(profile: ProfileStatsInput): DailyTargets {
  const weight = Math.max(35, Math.min(250, Number(profile.currentWeightKg) || 65));
  const height = Math.max(120, Math.min(230, Number(profile.heightCm) || 168));
  const age = Math.max(14, Math.min(100, Number(profile.age) || 30));
  const genderOffset = profile.gender === "male" ? 5 : -161;

  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + genderOffset);
  const activityFactor = ACTIVITY_META[profile.activityLevel]?.factor ?? 1.55;
  const tdee = Math.round(bmr * activityFactor);
  const goalCfg = GOAL_META[profile.goal] ?? GOAL_META.maintain;

  const minKcal = profile.gender === "male" ? 1500 : 1250;
  const kcal = Math.max(minKcal, Math.round((tdee * goalCfg.multiplier) / 10) * 10);

  const proteinG = Math.round(Math.max(weight * goalCfg.proteinPerKg, (kcal * 0.22) / 4));
  const fatG = Math.round(Math.max(weight * goalCfg.fatPerKg, (kcal * 0.24) / 9));
  const remainingForCarbs = Math.max(kcal - proteinG * 4 - fatG * 9, kcal * 0.3);
  const carbsG = Math.round(remainingForCarbs / 4);
  const fiberG = Math.round(Math.max(24, Math.min(40, (kcal / 1000) * 15)));

  // Hand-portion targets scaled cleanly to daily energy requirement (preserving 50/25/25 visual Harvard ratio)
  const scale = kcal / 1750;
  const baseQuarter = Math.max(2.5, Math.min(5, Math.round(scale * 3.0 * 2) / 2));

  return {
    bmr,
    tdee,
    kcal,
    proteinG,
    fatG,
    carbsG,
    fiberG,
    portionTargets: {
      vegetables_fruits: baseQuarter * 2, // 50% (e.g. 6 fists/day)
      proteins: baseQuarter, // 25% (e.g. 3 palms/day)
      complex_carbs: baseQuarter, // 25% (e.g. 3 handfuls/day)
      healthy_fats: Math.max(2, Math.min(4.5, Math.round(scale * 2.5 * 2) / 2)),
    },
  };
}

export interface MealEntryWithFood {
  id: number;
  entryDate: string;
  mealType: MealType;
  foodItemId: number;
  portionMultiplier: number;
  status: MealStatus;
  note: string | null;
  food: FoodItemRow;
}

export interface MacroTotals {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
}

export interface SectorSummary {
  category: PlateCategory;
  units: number;
  targetUnits: number;
  fillPct: number; // % of daily target for that category (0..120 capped in UI)
  sharePct: number; // % of the 3-part Harvard plate filled so far
  targetSharePct: number; // 50, 25, 25, or 0 for fats
  kcal: number;
  itemsCount: number;
}

export interface MealSlotSummary {
  mealType: MealType;
  entries: MealEntryWithFood[];
  totals: MacroTotals;
  unitsByCategory: Record<PlateCategory, number>;
  shares: {
    vegetables_fruits: number;
    proteins: number;
    complex_carbs: number;
  };
  missingCategories: PlateCategory[];
  balanceLabel: string;
}

export interface DaySummary {
  totals: MacroTotals;
  remaining: MacroTotals;
  overBy: MacroTotals;
  sectors: Record<PlateCategory, SectorSummary>;
  balanceScore: number; // 0..100 Harvard plate alignment + completion
  totalCoreUnits: number;
  mealSlots: MealSlotSummary[];
  plannedCount: number;
  eatenCount: number;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function formatPortionMultiplier(m: number): string {
  if (m === 0.5) return "½";
  if (m === 1.5) return "1,5";
  return String(m);
}

export function formatEntryPortionText(multiplier: number, unitRu: string): string {
  if (multiplier === 1) return unitRu;
  if (multiplier === 0.5) {
    if (unitRu.startsWith("1 ")) return `½ ${unitRu.slice(2)}`;
    return `½ × (${unitRu})`;
  }
  return `${formatPortionMultiplier(multiplier)} × ${unitRu}`;
}

export function summarizeMeals(
  entries: MealEntryWithFood[],
  targets: DailyTargets,
  mode: "all" | "eaten" = "all"
): DaySummary {
  const activeEntries = mode === "eaten" ? entries.filter((e) => e.status === "eaten") : entries;

  const totals: MacroTotals = { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 };
  const units: Record<PlateCategory, number> = {
    vegetables_fruits: 0,
    proteins: 0,
    complex_carbs: 0,
    healthy_fats: 0,
  };
  const catKcal: Record<PlateCategory, number> = {
    vegetables_fruits: 0,
    proteins: 0,
    complex_carbs: 0,
    healthy_fats: 0,
  };
  const catCount: Record<PlateCategory, number> = {
    vegetables_fruits: 0,
    proteins: 0,
    complex_carbs: 0,
    healthy_fats: 0,
  };

  for (const entry of activeEntries) {
    const m = entry.portionMultiplier;
    const f = entry.food;
    const itemKcal = f.kcalPerPortion * m;
    totals.kcal += itemKcal;
    totals.proteinG += f.proteinG * m;
    totals.fatG += f.fatG * m;
    totals.carbsG += f.carbsG * m;
    totals.fiberG += f.fiberG * m;

    units[f.category] += f.plateUnits * m;
    catKcal[f.category] += itemKcal;
    catCount[f.category] += 1;
  }

  totals.kcal = Math.round(totals.kcal);
  totals.proteinG = Math.round(totals.proteinG);
  totals.fatG = Math.round(totals.fatG);
  totals.carbsG = Math.round(totals.carbsG);
  totals.fiberG = Math.round(totals.fiberG);

  const remaining: MacroTotals = {
    kcal: Math.max(0, targets.kcal - totals.kcal),
    proteinG: Math.max(0, targets.proteinG - totals.proteinG),
    fatG: Math.max(0, targets.fatG - totals.fatG),
    carbsG: Math.max(0, targets.carbsG - totals.carbsG),
    fiberG: Math.max(0, targets.fiberG - totals.fiberG),
  };

  const overBy: MacroTotals = {
    kcal: Math.max(0, totals.kcal - targets.kcal),
    proteinG: Math.max(0, totals.proteinG - targets.proteinG),
    fatG: Math.max(0, totals.fatG - targets.fatG),
    carbsG: Math.max(0, totals.carbsG - targets.carbsG),
    fiberG: Math.max(0, totals.fiberG - targets.fiberG),
  };

  const totalCoreUnits =
    units.vegetables_fruits + units.proteins + units.complex_carbs;

  const vegShare = totalCoreUnits > 0 ? Math.round((units.vegetables_fruits / totalCoreUnits) * 100) : 0;
  const protShare = totalCoreUnits > 0 ? Math.round((units.proteins / totalCoreUnits) * 100) : 0;
  const carbShare = totalCoreUnits > 0 ? Math.max(0, 100 - vegShare - protShare) : 0;

  const sharesMap: Record<PlateCategory, number> = {
    vegetables_fruits: vegShare,
    proteins: protShare,
    complex_carbs: carbShare,
    healthy_fats: 0,
  };

  const sectors = {} as Record<PlateCategory, SectorSummary>;
  for (const cat of CATEGORY_ORDER) {
    const targetUnits = targets.portionTargets[cat];
    sectors[cat] = {
      category: cat,
      units: round1(units[cat]),
      targetUnits,
      fillPct: targetUnits > 0 ? Math.round((units[cat] / targetUnits) * 100) : 0,
      sharePct: sharesMap[cat],
      targetSharePct: CATEGORY_META[cat].targetSharePct,
      kcal: Math.round(catKcal[cat]),
      itemsCount: catCount[cat],
    };
  }

  let balanceScore = 0;
  if (totalCoreUnits > 0) {
    // 60% ratio precision toward 50/25/25, 40% completion toward daily portions
    const ratioDeviation =
      Math.abs(vegShare - 50) + Math.abs(protShare - 25) + Math.abs(carbShare - 25);
    const ratioScore = Math.max(0, 100 - ratioDeviation * 0.95);
    const completionAvg =
      (Math.min(1, units.vegetables_fruits / targets.portionTargets.vegetables_fruits) +
        Math.min(1, units.proteins / targets.portionTargets.proteins) +
        Math.min(1, units.complex_carbs / targets.portionTargets.complex_carbs) +
        Math.min(1, units.healthy_fats / targets.portionTargets.healthy_fats)) /
      4;
    balanceScore = Math.round(ratioScore * 0.55 + completionAvg * 100 * 0.45);
  }

  const mealSlots: MealSlotSummary[] = MEAL_ORDER.map((mealType) => {
    const slotEntries = entries.filter((e) => e.mealType === mealType);
    const slotTotals: MacroTotals = { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, fiberG: 0 };
    const slotUnits: Record<PlateCategory, number> = {
      vegetables_fruits: 0,
      proteins: 0,
      complex_carbs: 0,
      healthy_fats: 0,
    };

    for (const e of slotEntries) {
      const m = e.portionMultiplier;
      slotTotals.kcal += e.food.kcalPerPortion * m;
      slotTotals.proteinG += e.food.proteinG * m;
      slotTotals.fatG += e.food.fatG * m;
      slotTotals.carbsG += e.food.carbsG * m;
      slotTotals.fiberG += e.food.fiberG * m;
      slotUnits[e.food.category] += e.food.plateUnits * m;
    }

    const core =
      slotUnits.vegetables_fruits + slotUnits.proteins + slotUnits.complex_carbs;
    const sVeg = core > 0 ? Math.round((slotUnits.vegetables_fruits / core) * 100) : 0;
    const sProt = core > 0 ? Math.round((slotUnits.proteins / core) * 100) : 0;
    const sCarb = core > 0 ? Math.max(0, 100 - sVeg - sProt) : 0;

    const missingCategories: PlateCategory[] = [];
    if (slotEntries.length > 0 && mealType !== "snack") {
      if (slotUnits.vegetables_fruits < 0.75) missingCategories.push("vegetables_fruits");
      if (slotUnits.proteins < 0.5) missingCategories.push("proteins");
      if (slotUnits.complex_carbs < 0.5) missingCategories.push("complex_carbs");
    }

    let balanceLabel = "Ещё не запланировано";
    if (slotEntries.length > 0) {
      if (mealType === "snack") {
        balanceLabel = "Лёгкое дополнение";
      } else if (missingCategories.length === 0) {
        balanceLabel = sVeg >= 40 ? "Сбалансированная тарелка" : "Хорошо, можно чуть больше овощей";
      } else if (missingCategories.length === 1) {
        const single = CATEGORY_META[missingCategories[0]].shortLabel.toLowerCase();
        balanceLabel = `Не хватает: ${single}`;
      } else {
        balanceLabel = "Добавьте недостающие сектора";
      }
    }

    return {
      mealType,
      entries: slotEntries,
      totals: {
        kcal: Math.round(slotTotals.kcal),
        proteinG: Math.round(slotTotals.proteinG),
        fatG: Math.round(slotTotals.fatG),
        carbsG: Math.round(slotTotals.carbsG),
        fiberG: Math.round(slotTotals.fiberG),
      },
      unitsByCategory: slotUnits,
      shares: {
        vegetables_fruits: sVeg,
        proteins: sProt,
        complex_carbs: sCarb,
      },
      missingCategories,
      balanceLabel,
    };
  });

  return {
    totals,
    remaining,
    overBy,
    sectors,
    balanceScore,
    totalCoreUnits: round1(totalCoreUnits),
    mealSlots,
    plannedCount: entries.filter((e) => e.status === "planned").length,
    eatenCount: entries.filter((e) => e.status === "eaten").length,
  };
}

export interface SmartSuggestion {
  id: string;
  category: PlateCategory;
  targetMealType: MealType;
  portionMultiplier: number;
  reason: string;
  priority: number;
  food: FoodItemRow;
  estimatedKcal: number;
  estimatedProteinG: number;
  estimatedFatG: number;
  estimatedCarbsG: number;
}

export interface MealTip {
  mealType: MealType;
  message: string;
  missingCategories: PlateCategory[];
}

export interface SmartRecommendationPayload {
  headline: string;
  subline: string;
  isBalanced: boolean;
  priorityCategories: PlateCategory[];
  mealTips: MealTip[];
  suggestions: SmartSuggestion[];
}

export function generateSmartRecommendations(
  entries: MealEntryWithFood[],
  targets: DailyTargets,
  catalog: FoodItemRow[]
): SmartRecommendationPayload {
  const summary = summarizeMeals(entries, targets, "all");
  const usedFoodIds = new Set(entries.map((e) => e.foodItemId));

  // Rank deficits by normalized remaining units & macro urgency
  const deficits: Array<{
    category: PlateCategory;
    remainingUnits: number;
    urgency: number;
    labelText: string;
  }> = [];

  const vegMissing = Math.max(
    0,
    targets.portionTargets.vegetables_fruits - summary.sectors.vegetables_fruits.units
  );
  if (vegMissing >= 0.5) {
    deficits.push({
      category: "vegetables_fruits",
      remainingUnits: round1(vegMissing),
      urgency: (vegMissing / targets.portionTargets.vegetables_fruits) * 1.15,
      labelText: `${String(round1(vegMissing)).replace(".", ",")} порц. овощей и зелени`,
    });
  }

  const protMissing = Math.max(
    0,
    targets.portionTargets.proteins - summary.sectors.proteins.units
  );
  if (protMissing >= 0.4 || summary.remaining.proteinG >= 18) {
    const macroBoost = summary.remaining.proteinG / Math.max(1, targets.proteinG);
    deficits.push({
      category: "proteins",
      remainingUnits: round1(Math.max(protMissing, summary.remaining.proteinG / 26)),
      urgency: Math.max(protMissing / targets.portionTargets.proteins, macroBoost) * 1.25,
      labelText: `~${Math.max(15, summary.remaining.proteinG)} г белка`,
    });
  }

  const carbMissing = Math.max(
    0,
    targets.portionTargets.complex_carbs - summary.sectors.complex_carbs.units
  );
  if (carbMissing >= 0.5 && summary.remaining.kcal >= 120) {
    const macroBoost = summary.remaining.carbsG / Math.max(1, targets.carbsG);
    deficits.push({
      category: "complex_carbs",
      remainingUnits: round1(carbMissing),
      urgency: Math.max(carbMissing / targets.portionTargets.complex_carbs, macroBoost) * 1.0,
      labelText: `~${Math.max(20, summary.remaining.carbsG)} г сложных углеводов`,
    });
  }

  const fatMissing = Math.max(
    0,
    targets.portionTargets.healthy_fats - summary.sectors.healthy_fats.units
  );
  if ((fatMissing >= 0.5 || summary.remaining.fatG >= 14) && summary.remaining.kcal >= 95) {
    const macroBoost = summary.remaining.fatG / Math.max(1, targets.fatG);
    deficits.push({
      category: "healthy_fats",
      remainingUnits: round1(Math.max(fatMissing, 0.5)),
      urgency: Math.min(0.95, Math.max(fatMissing / targets.portionTargets.healthy_fats, macroBoost) * 0.85),
      labelText: `~${Math.max(10, summary.remaining.fatG)} г полезных жиров`,
    });
  }

  deficits.sort((a, b) => b.urgency - a.urgency);

  // Determine natural target meal slot for each category
  const pickTargetMeal = (category: PlateCategory): MealType => {
    // 1. Prefer a planned or partial main meal missing this category
    for (const mt of ["lunch", "dinner", "breakfast"] as MealType[]) {
      const slot = summary.mealSlots.find((s) => s.mealType === mt);
      if (
        slot &&
        slot.entries.length > 0 &&
        slot.entries.some((e) => e.status === "planned") &&
        slot.unitsByCategory[category] < (category === "vegetables_fruits" ? 1.5 : 0.75)
      ) {
        return mt;
      }
    }
    // 2. Otherwise pick the first empty main meal (dinner -> lunch -> breakfast)
    const emptyLunch = summary.mealSlots.find((s) => s.mealType === "lunch" && s.entries.length === 0);
    const emptyDinner = summary.mealSlots.find((s) => s.mealType === "dinner" && s.entries.length === 0);
    const emptyBreakfast = summary.mealSlots.find((s) => s.mealType === "breakfast" && s.entries.length === 0);
    if (emptyBreakfast && entries.length === 0) return "breakfast";
    if (emptyLunch) return "lunch";
    if (emptyDinner) return "dinner";
    if (emptyBreakfast) return "breakfast";
    return "snack";
  };

  // Build per-meal coaching tips
  const mealTips: MealTip[] = [];
  for (const slot of summary.mealSlots) {
    if (slot.mealType === "snack") continue;
    if (slot.entries.length > 0 && slot.missingCategories.length > 0) {
      const names = slot.missingCategories
        .map((c) => CATEGORY_META[c].shortLabel.toLowerCase())
        .join(" и ");
      mealTips.push({
        mealType: slot.mealType,
        missingCategories: slot.missingCategories,
        message: `${MEAL_META[slot.mealType].prepositional} не хватает: ${names}.`,
      });
    } else if (slot.entries.length === 0 && (slot.mealType === "dinner" || slot.mealType === "lunch")) {
      if (entries.length > 0 && summary.remaining.kcal > 240) {
        mealTips.push({
          mealType: slot.mealType,
          missingCategories: deficits.slice(0, 2).map((d) => d.category),
          message: `${MEAL_META[slot.mealType].label} ещё не заполнен — удобно собрать оставшийся баланс именно туда.`,
        });
      }
    }
  }

  // Pick concrete dishes for top deficits (2 for top deficit if large, 1 for others, up to 4 cards)
  const suggestions: SmartSuggestion[] = [];
  const pickedFoodIds = new Set<number>();

  const selectFoodFor = (
    category: PlateCategory,
    mealType: MealType,
    preferLean: boolean
  ): FoodItemRow | undefined => {
    const candidates = catalog.filter(
      (f) => f.category === category && !pickedFoodIds.has(f.id)
    );
    if (candidates.length === 0) return undefined;

    const scored = candidates.map((f) => {
      let score = 0;
      const hints = f.mealHints.split(",");
      if (hints.includes(mealType)) score += 3;
      if (!usedFoodIds.has(f.id)) score += 2.5; // variety bonus
      if (category === "proteins" && preferLean && f.fatG <= 5) score += 2;
      if (category === "proteins" && !preferLean && f.proteinG >= 22) score += 1.5;
      if (category === "vegetables_fruits" && f.fiberG >= 2.8) score += 1.2;
      if (category === "complex_carbs" && f.fiberG >= 3.8) score += 1.2;
      if (summary.remaining.kcal > 0 && f.kcalPerPortion <= summary.remaining.kcal + 60) {
        score += 1.2;
      }
      return { f, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.f;
  };

  const preferLeanProtein = summary.remaining.fatG < 12;

  for (const deficit of deficits) {
    if (suggestions.length >= 4) break;
    const targetMeal = pickTargetMeal(deficit.category);
    const food = selectFoodFor(deficit.category, targetMeal, preferLeanProtein);
    if (!food) continue;
    pickedFoodIds.add(food.id);

    const portionMultiplier =
      deficit.remainingUnits >= 1.5 && deficit.category === "vegetables_fruits"
        ? 1.5
        : deficit.remainingUnits <= 0.65
          ? 0.5
          : 1;

    const reasonByCat: Record<PlateCategory, string> = {
      vegetables_fruits: `Добавит свежесть и клетчатку ${MEAL_META[targetMeal].dative} (до половины тарелки)`,
      proteins: `Поможет мягко добрать ${deficit.labelText} ${MEAL_META[targetMeal].dative}`,
      complex_carbs: `Даст спокойную сытость и закроет ¼ тарелки ${MEAL_META[targetMeal].dative}`,
      healthy_fats: `Дополнит витамины из овощей полезными жирами ${MEAL_META[targetMeal].dative}`,
    };

    suggestions.push({
      id: `${deficit.category}-${food.id}-${targetMeal}`,
      category: deficit.category,
      targetMealType: targetMeal,
      portionMultiplier,
      reason: reasonByCat[deficit.category],
      priority: deficit.urgency,
      food,
      estimatedKcal: Math.round(food.kcalPerPortion * portionMultiplier),
      estimatedProteinG: round1(food.proteinG * portionMultiplier),
      estimatedFatG: round1(food.fatG * portionMultiplier),
      estimatedCarbsG: round1(food.carbsG * portionMultiplier),
    });
  }

  // If we have fewer than 3 suggestions and still missing calories/veggies, add a second distinct option
  if (suggestions.length < 3 && deficits.length > 0 && summary.remaining.kcal > 110) {
    const primary = deficits[0];
    const altMeal: MealType =
      primary.category === "vegetables_fruits" ? "dinner" : "snack";
    const food = selectFoodFor(primary.category, altMeal, preferLeanProtein);
    if (food) {
      pickedFoodIds.add(food.id);
      suggestions.push({
        id: `alt-${primary.category}-${food.id}-${altMeal}`,
        category: primary.category,
        targetMealType: altMeal,
        portionMultiplier: 1,
        reason: `Альтернативный вариант ${MEAL_META[altMeal].dative} без весов`,
        priority: primary.urgency * 0.8,
        food,
        estimatedKcal: food.kcalPerPortion,
        estimatedProteinG: food.proteinG,
        estimatedFatG: food.fatG,
        estimatedCarbsG: food.carbsG,
      });
    }
  }

  const isBalanced = deficits.length === 0 || (summary.balanceScore >= 85 && summary.remaining.kcal <= 180);

  let headline = "Тарелка на сегодня гармонично собрана";
  let subline = "Пропорции 50 / 25 / 25 и ориентир по КБЖУ близки к вашей норме — слушайте чувство сытости.";

  if (entries.length === 0) {
    headline = "Соберите первую тарелку дня без весов";
    subline =
      "Начните с одного-двух блюд на завтрак или обед — мы сразу подскажем, чем гармонично дополнить рацион.";
  } else if (!isBalanced) {
    const topPhrases = deficits.slice(0, 2).map((d) => d.labelText);
    headline = `До баланса осталось добавить ${topPhrases.join(" и ")}`;
    subline =
      summary.remaining.kcal > 0
        ? `Ориентир на остаток дня: около ${summary.remaining.kcal} ккал. Нажмите «+ В план», чтобы сразу вписать продукт в меню.`
        : "Калорийность уже близка к цели — при голоде отдайте предпочтение свежим овощам, зелени или лёгкому белку.";
  }

  return {
    headline,
    subline,
    isBalanced,
    priorityCategories: deficits.map((d) => d.category),
    mealTips: mealTips.slice(0, 3),
    suggestions,
  };
}
