import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { foodItems, type PlateCategory } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";
import { getUserCatalog } from "@/lib/day-data";

const DEFAULT_FOOD_MACROS: Record<
  PlateCategory,
  { icon: string; unit: string; hint: string; kcal: number; p: number; f: number; c: number; fiber: number }
> = {
  vegetables_fruits: {
    icon: "🥗",
    unit: "1 кулак",
    hint: "овощи, зелень или фрукты — мера кулаком",
    kcal: 48,
    p: 2,
    f: 0.4,
    c: 8.5,
    fiber: 3.0,
  },
  proteins: {
    icon: "🍽️",
    unit: "1 ладонь",
    hint: "белковый продукт размером с ладонь",
    kcal: 165,
    p: 26,
    f: 5.5,
    c: 2,
    fiber: 0,
  },
  complex_carbs: {
    icon: "🌾",
    unit: "1 горсть",
    hint: "готовая крупа, хлеб или корнеплод",
    kcal: 160,
    p: 5,
    f: 1.5,
    c: 31,
    fiber: 3.5,
  },
  healthy_fats: {
    icon: "🫒",
    unit: "1 большой палец",
    hint: "масла, орехи, семена или сыр",
    kcal: 110,
    p: 2.5,
    f: 10.5,
    c: 2,
    fiber: 1.0,
  },
};

const createFoodSchema = z.object({
  nameRu: z.string().trim().min(2, "Введите название блюда").max(160),
  category: z.enum([
    "vegetables_fruits",
    "proteins",
    "complex_carbs",
    "healthy_fats",
  ]),
  icon: z.string().trim().max(8).optional(),
  portionUnitRu: z.string().trim().min(1).max(80).optional(),
  portionHintRu: z.string().trim().max(140).optional(),
  kcalPerPortion: z.number().int().min(5).max(1500).optional(),
  proteinG: z.number().min(0).max(150).optional(),
  fatG: z.number().min(0).max(150).optional(),
  carbsG: z.number().min(0).max(200).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    let items = await getUserCatalog(user.id);
    if (
      category === "vegetables_fruits" ||
      category === "proteins" ||
      category === "complex_carbs" ||
      category === "healthy_fats"
    ) {
      items = items.filter((i) => i.category === category);
    }
    if (q) {
      items = items.filter(
        (i) =>
          i.nameRu.toLowerCase().includes(q) ||
          i.portionUnitRu.toLowerCase().includes(q)
      );
    }

    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/foods error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить каталог продуктов" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const raw = await request.json();
    const parsed = createFoodSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Проверьте поля продукта" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const def = DEFAULT_FOOD_MACROS[d.category];

    const [created] = await db
      .insert(foodItems)
      .values({
        userId: user.id,
        slug: null,
        nameRu: d.nameRu,
        category: d.category,
        icon: d.icon || def.icon,
        portionUnitRu: d.portionUnitRu || def.unit,
        portionHintRu: d.portionHintRu || def.hint,
        plateUnits: 1,
        kcalPerPortion: d.kcalPerPortion ?? def.kcal,
        proteinG: d.proteinG ?? def.p,
        fatG: d.fatG ?? def.f,
        carbsG: d.carbsG ?? def.c,
        fiberG: def.fiber,
        mealHints: "breakfast,lunch,dinner,snack",
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/foods error:", error);
    return NextResponse.json(
      { error: "Не удалось добавить продукт" },
      { status: 500 }
    );
  }
}
