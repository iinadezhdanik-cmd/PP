"use client";

import { useState } from "react";
import type { PlateCategory } from "@/db/schema";
import { CATEGORY_META, type SectorSummary } from "@/lib/nutrition";

interface HarvardPlateChartProps {
  sectors: Record<PlateCategory, SectorSummary>;
  balanceScore: number;
  onSelectCategory?: (category: PlateCategory) => void;
  compact?: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSectorPath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number
): string {
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, rOuter, startAngle);
  const p2 = polarToCartesian(cx, cy, rOuter, endAngle);
  const p3 = polarToCartesian(cx, cy, rInner, endAngle);
  const p4 = polarToCartesian(cx, cy, rInner, startAngle);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter.toFixed(2)} ${rOuter.toFixed(2)} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner.toFixed(2)} ${rInner.toFixed(2)} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const clamped = Math.min(endAngle, startAngle + 359.5);
  const largeArc = clamped - startAngle > 180 ? 1 : 0;
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, clamped);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const SECTOR_GEOMETRY: Array<{
  category: PlateCategory;
  startAngle: number;
  endAngle: number;
  labelX: number;
  labelY: number;
  ratioText: string;
  measureWord: string;
}> = [
    {
    category: "vegetables_fruits",
    startAngle: 181.5,
    endAngle: 358.5,
    labelX: 68,   // было 98 — сдвигает надпись левее, к краю
    labelY: 160,  // было 160 — чуть ниже центра
    ratioText: "½",
    measureWord: "овощи и зелень",
  },
  {
    category: "proteins",
    startAngle: 1.5,
    endAngle: 88.5,
    labelX: 215,
    labelY: 112,
    ratioText: "¼",
    measureWord: "белки",
  },
  {
    category: "complex_carbs",
    startAngle: 91.5,
    endAngle: 178.5,
    labelX: 215,
    labelY: 208,
    ratioText: "¼",
    measureWord: "углеводы",
  },
];

export function HarvardPlateChart({
  sectors,
  balanceScore,
  onSelectCategory,
  compact = false,
}: HarvardPlateChartProps) {
  const [hovered, setHovered] = useState<PlateCategory | null>(null);
  const cx = 160;
  const cy = 160;
  const innerR = 52;
  const maxR = 124;

  const fatSector = sectors.healthy_fats;
  const fatRatio = Math.min(1, Math.max(0, fatSector.fillPct / 100));

  const activeSector = hovered ? sectors[hovered] : null;
  const activeMeta = hovered ? CATEGORY_META[hovered] : null;

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative select-none ${compact ? "h-[248px] w-[248px]" : "h-[296px] w-[296px] sm:h-[324px] sm:w-[324px]"}`}
      >
        <svg
          viewBox="0 0 320 320"
          className="h-full w-full overflow-visible drop-shadow-[0_18px_35px_rgba(35,32,28,0.08)]"
          role="img"
          aria-label="Интерактивная диаграмма Гарвардской тарелки"
        >
          <defs>
            <radialGradient id="ceramicRim" cx="35%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="68%" stopColor="#FBF9F5" />
              <stop offset="100%" stopColor="#EFEAE0" />
            </radialGradient>
            <radialGradient id="centerMedallion" cx="35%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#F8F5EE" />
            </radialGradient>
          </defs>

          {/* Outer stoneware rim */}
          <circle
            cx={cx}
            cy={cy}
            r={151}
            fill="url(#ceramicRim)"
            stroke="#E5DEC9"
            strokeWidth="1.4"
          />
          <circle
            cx={cx}
            cy={cy}
            r={136}
            fill="none"
            stroke="#EAE4D8"
            strokeWidth="1"
          />

          {/* Subtle olive oil track & progress ring along rim */}
          <circle
            cx={cx}
            cy={cy}
            r={131}
            fill="none"
            stroke="#F1F3E6"
            strokeWidth="4.5"
          />
          {fatRatio > 0 && (
            <path
              d={describeArc(cx, cy, 131, -90 + 90, 360 * fatRatio)}
              fill="none"
              stroke="#6D7A32"
              strokeWidth="4.5"
              strokeLinecap="round"
              className="cursor-pointer transition-all duration-500"
              onMouseEnter={() => setHovered("healthy_fats")}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectCategory?.("healthy_fats")}
            />
          )}

          {/* Three core Harvard Plate sectors */}
          {SECTOR_GEOMETRY.map((geo) => {
            const meta = CATEGORY_META[geo.category];
            const data = sectors[geo.category];
            const progress = Math.min(1, Math.max(0, data.fillPct / 100));
            const filledR = progress > 0 ? innerR + (maxR - innerR) * Math.max(0.18, Math.sqrt(progress)) : innerR;
            const isHovered = hovered === geo.category;

            const basePath = describeSectorPath(
              cx,
              cy,
              maxR,
              innerR,
              geo.startAngle,
              geo.endAngle
            );
            const fillPath =
              progress > 0
                ? describeSectorPath(
                    cx,
                    cy,
                    filledR,
                    innerR,
                    geo.startAngle,
                    geo.endAngle
                  )
                : null;

            // Ideal soft text tint when deeply filled
            const useLightText = progress >= 0.56;

            return (
              <g
                key={geo.category}
                className="cursor-pointer transition-transform duration-300"
                style={{
                  transform: isHovered ? "scale(1.018)" : "scale(1)",
                  transformOrigin: `${cx}px ${cy}px`,
                }}
                onMouseEnter={() => setHovered(geo.category)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectCategory?.(geo.category)}
                role="button"
                tabIndex={0}
                aria-label={`${meta.label}: ${data.units} из ${data.targetUnits} порций. Нажмите, чтобы добавить продукт.`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectCategory?.(geo.category);
                  }
                }}
              >
                {/* Unfilled ceramic tint */}
                <path
                  d={basePath}
                  fill={meta.bgTint}
                  stroke={isHovered ? meta.color : meta.borderTint}
                  strokeWidth={isHovered ? 1.8 : 1}
                  className="transition-colors duration-200"
                />
                {/* Radial filled portion */}
                {fillPath && (
                  <path
                    d={fillPath}
                    fill={meta.color}
                    fillOpacity={isHovered ? 0.96 : 0.88}
                    className="transition-all duration-500 ease-out"
                  />
                )}

                {/* Refined target ratio label */}
                <text
                  x={geo.labelX}
                  y={geo.labelY - 7}
                  textAnchor="middle"
                  className="pointer-events-none font-display text-[25px] font-medium transition-colors duration-300"
                >
                  {geo.ratioText}
                </text>
                <text
                  x={geo.labelX}
                  y={geo.labelY + 14}
                  textAnchor="middle"
                  className="pointer-events-none text-[12px] font-semibold tracking-[0.01em] transition-colors duration-300"
                  fill={useLightText ? "#FAF8F4" : meta.textColor}
                  fillOpacity={useLightText ? 0.94 : 0.88}
                >
                  {geo.measureWord}
                </text>
                <text
                  x={geo.labelX}
                  y={geo.labelY + 31}
                  textAnchor="middle"
                  className="pointer-events-none tabular-nums text-[11.5px] font-medium transition-colors duration-300"
                  fill={useLightText ? "#FAF8F4" : meta.textColor}
                  fillOpacity={useLightText ? 0.84 : 0.72}
                >
                  {data.units} / {data.targetUnits} порц.
                </text>
              </g>
            );
          })}

          {/* Crisp central ceramic medallion */}
          <circle
            cx={cx}
            cy={cy}
            r={47}
            fill="url(#centerMedallion)"
            stroke="#E7E0D4"
            strokeWidth="1.2"
          />

          {activeSector && activeMeta ? (
            <g className="pointer-events-none">
              <text
                x={cx}
                y={cy - 10}
                textAnchor="middle"
                className="text-[9.5px] font-semibold uppercase tracking-[0.08em]"
                fill={activeMeta.color}
              >
                {activeSector.category === "healthy_fats"
                  ? "жиры"
                  : activeMeta.shortLabel.split(" ")[0]}
              </text>
              <text
                x={cx}
                y={cy + 12}
                textAnchor="middle"
                className="font-display tabular-nums text-[24px] font-semibold"
                fill="#23201C"
              >
                {activeSector.fillPct}%
              </text>
              <text
                x={cx}
                y={cy + 27}
                textAnchor="middle"
                className="text-[9.5px] font-medium"
                fill="#6B655B"
              >
                + добавить
              </text>
            </g>
          ) : (
            <g className="pointer-events-none">
              <text
                x={cx}
                y={cy - 11}
                textAnchor="middle"
                className="text-[9px] font-semibold uppercase tracking-[0.12em]"
                fill="#9A9285"
              >
                баланс
              </text>
              <text
                x={cx}
                y={cy + 14}
                textAnchor="middle"
                className="font-display tabular-nums text-[28px] font-semibold"
                fill="#23201C"
              >
                {balanceScore}
                <tspan className="text-[14px] font-normal" fill="#6B655B">
                  %
                </tspan>
              </text>
              <text
                x={cx}
                y={cy + 29}
                textAnchor="middle"
                className="text-[9.5px] font-medium"
                fill="#6B655B"
              >
                50 · 25 · 25
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Healthy fats subtle interactive pill under the ceramic plate */}
      <button
        type="button"
        onClick={() => onSelectCategory?.("healthy_fats")}
        onMouseEnter={() => setHovered("healthy_fats")}
        onMouseLeave={() => setHovered(null)}
        className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#D8DEC0] bg-[#F1F3E6]/80 px-3.5 py-1.5 text-xs font-medium text-[#4F5A20] transition hover:bg-[#E7EBD6]"
      >
        <span className="h-2 w-2 rounded-full bg-[#6D7A32]" />
        <span>
          Полезные жиры: <strong className="tabular-nums">{fatSector.units}</strong> из{" "}
          <span className="tabular-nums">{fatSector.targetUnits}</span> порц. (оливковое масло, авокадо, орехи)
        </span>
      </button>

      {onSelectCategory && !compact && (
        <p className="mt-2 text-center text-[11.5px] text-[#9A9285]">
          Нажмите на любой сектор тарелки, чтобы добавить блюдо без весов
        </p>
      )}
    </div>
  );
}

interface MiniPlateRingProps {
  hasVeggies: boolean;
  hasProteins: boolean;
  hasCarbs: boolean;
  size?: number;
}

export function MiniPlateRing({
  hasVeggies,
  hasProteins,
  hasCarbs,
  size = 34,
}: MiniPlateRingProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      className="shrink-0"
      aria-hidden="true"
    >
      <circle cx="18" cy="18" r="16.5" fill="#FAF8F4" stroke="#E2DBCE" strokeWidth="1.2" />
      {/* Left half: veggies */}
      <path
        d={describeSectorPath(18, 18, 13.5, 4.5, 183, 357)}
        fill={hasVeggies ? "#3E6B48" : "#E8ECE8"}
      />
      {/* Top right: protein */}
      <path
        d={describeSectorPath(18, 18, 13.5, 4.5, 3, 87)}
        fill={hasProteins ? "#C46347" : "#EFE6E2"}
      />
      {/* Bottom right: complex carbs */}
      <path
        d={describeSectorPath(18, 18, 13.5, 4.5, 93, 177)}
        fill={hasCarbs ? "#C9922E" : "#EFEADC"}
      />
      <circle cx="18" cy="18" r="4" fill="#FFFFFF" />
    </svg>
  );
}
