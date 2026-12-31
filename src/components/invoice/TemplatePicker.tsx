"use client";

import React from "react";
import { Check } from "lucide-react";
import type { TemplateSlug } from "@/types/database";
import { cn } from "@/lib/utils";

export const INVOICE_TEMPLATES: Array<{
  id: TemplateSlug;
  name: string;
  desc: string;
}> = [
  { id: "classic-blue", name: "Classic Split", desc: "Accent top border" },
  { id: "modern-minimal", name: "Modern Minimal", desc: "Clean & airy" },
  { id: "executive-navy", name: "Executive Banner", desc: "Bold header band" },
  { id: "compact-gst", name: "Compact GST Pro", desc: "Boxed GST grid" },
  { id: "creative-sidebar", name: "Creative Accent", desc: "Left color stripe" },
];

interface TemplatePickerProps {
  value: TemplateSlug;
  accentColor?: string | null;
  onChange: (slug: TemplateSlug) => void;
}

export function TemplatePicker({
  value,
  accentColor,
  onChange,
}: TemplatePickerProps) {
  const accent = accentColor || "#2563EB";

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {INVOICE_TEMPLATES.map((tpl) => {
        const active = value === tpl.id;
        return (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onChange(tpl.id)}
            className={cn(
              "group relative text-left rounded-2xl border p-2.5 transition-all cursor-pointer bg-white",
              active
                ? "border-[#2563EB] ring-2 ring-[#2563EB]/20 bg-blue-50/30"
                : "border-slate-200 hover:border-slate-300"
            )}
          >
            {active && (
              <span className="absolute top-2 right-2 z-10 h-5 w-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center shadow-xs">
                <Check className="h-3 w-3" />
              </span>
            )}

            {/* Mini A4 Visual Layout Preview */}
            <div
              className={cn(
                "w-full aspect-[3/4] rounded-lg bg-white border overflow-hidden flex flex-col justify-between p-2 mb-2.5 shadow-2xs",
                tpl.id === "compact-gst"
                  ? "border-2 border-slate-800"
                  : "border-slate-200"
              )}
              style={
                tpl.id === "creative-sidebar"
                  ? { borderLeftWidth: "5px", borderLeftColor: accent }
                  : undefined
              }
            >
              {/* Mini Header */}
              <div
                className={cn(
                  "rounded-xs p-1.5 flex items-center justify-between",
                  tpl.id === "executive-navy"
                    ? "text-white"
                    : tpl.id === "modern-minimal"
                    ? "border-b border-slate-200"
                    : tpl.id === "compact-gst"
                    ? "border-b border-slate-800 bg-slate-50"
                    : tpl.id === "creative-sidebar"
                    ? "border-b border-slate-200"
                    : "border-b-2 bg-slate-50"
                )}
                style={
                  tpl.id === "executive-navy"
                    ? { backgroundColor: accent }
                    : tpl.id === "classic-blue"
                    ? { borderBottomColor: accent }
                    : undefined
                }
              >
                <div className="space-y-1">
                  <div
                    className={cn(
                      "h-1.5 w-8 rounded-full",
                      tpl.id === "executive-navy" ? "bg-white" : "bg-slate-800"
                    )}
                  />
                  <div
                    className={cn(
                      "h-1 w-5 rounded-full",
                      tpl.id === "executive-navy" ? "bg-white/70" : "bg-slate-400"
                    )}
                  />
                </div>
                <div
                  className="h-2 w-5 rounded-xs"
                  style={{
                    backgroundColor:
                      tpl.id === "executive-navy" ? "#FFFFFF40" : `${accent}30`,
                  }}
                />
              </div>

              {/* Mini Bill To + Table */}
              <div className="space-y-1.5 my-1">
                <div
                  className={cn(
                    "space-y-1",
                    tpl.id === "compact-gst" &&
                      "border border-slate-300 p-1 rounded-2xs"
                  )}
                >
                  <div className="h-1 w-6 rounded-full bg-slate-300" />
                  <div className="h-1.5 w-10 rounded-full bg-slate-700" />
                </div>

                {/* Mini Table Header */}
                <div
                  className="h-2 w-full rounded-2xs"
                  style={{
                    backgroundColor:
                      tpl.id === "modern-minimal"
                        ? "#F1F5F9"
                        : tpl.id === "compact-gst"
                        ? "#E2E8F0"
                        : `${accent}22`,
                  }}
                />
                <div className="space-y-1">
                  <div className="h-1 w-full rounded-full bg-slate-200" />
                  <div className="h-1 w-5/6 rounded-full bg-slate-200" />
                  <div className="h-1 w-4/6 rounded-full bg-slate-200" />
                </div>
              </div>

              {/* Mini Total */}
              <div className="flex justify-end pt-1 border-t border-slate-100">
                <div
                  className="h-2 w-8 rounded-full"
                  style={{ backgroundColor: accent }}
                />
              </div>
            </div>

            <div className="text-xs font-semibold text-[#0F172A] truncate">
              {tpl.name}
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {tpl.desc}
            </div>
          </button>
        );
      })}
    </div>
  );
}
