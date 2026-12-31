import { NextResponse } from "next/server";
import { getOpenAIClient, getOpenAIModel } from "@/lib/openai";
import { checkRateLimit } from "@/lib/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AIExtractedInvoice } from "@/types/database";

const SYSTEM_PROMPT = `You are an invoice extraction assistant for Invoicely AI.
Extract structured invoice data from the user's natural language text or voice transcript.

CRITICAL RULES:
1. NEVER invent or hallucinate missing customer details (email, phone, GSTIN, address). If not mentioned, set them to null.
2. NEVER assume GST eligibility or tax treatment. Only set tax_rate_mentioned if explicitly stated (e.g., "GST 18%"). Otherwise set it to null.
3. Convert Indian number words (e.g. "twenty-five thousand", "five thousand", "1.5 lakh") into numeric values.
4. Identify missing mandatory fields (e.g., "customer_name", "items") in missing_fields.
5. Return ONLY valid JSON matching this exact schema:
{
  "customer": {
    "name": string | null,
    "email": string | null,
    "phone": string | null,
    "billing_address": string | null,
    "gstin": string | null,
    "place_of_supply": string | null
  },
  "items": [
    {
      "description": string,
      "hsn_sac_code": string | null,
      "quantity": number,
      "unit_price": number,
      "discount_percent": number,
      "gst_rate": number | null
    }
  ],
  "tax_rate_mentioned": number | null,
  "tax_type_mentioned": "cgst_sgst" | "igst" | "none" | null,
  "notes": string | null,
  "missing_fields": string[],
  "confidence_notes": string | null
}`;

function fallbackParse(text: string): AIExtractedInvoice {
  const nameMatch = text.match(/(?:for|to|client|customer)\s+([A-Z][a-zA-Z\s.&]{1,40}?)(?:\.|,|\band\b|\bfor\b|\bwith\b|$)/i);
  const gstMatch = text.match(/gst\s*(?:@|at|of)?\s*(\d{1,2})\s*%/i);
  const taxRate = gstMatch ? Number(gstMatch[1]) : null;

  const items: AIExtractedInvoice["items"] = [];
  const itemRegex = /([a-zA-Z][a-zA-Z\s/&()-]{2,45}?)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(text)) !== null) {
    const desc = match[1]
      .replace(/^(?:create an invoice for|invoice for|and|with|apply)\s+/i, "")
      .trim();
    const price = Number(match[2].replace(/,/g, ""));
    if (desc && !Number.isNaN(price) && price > 0 && !/gst/i.test(desc)) {
      items.push({
        description: desc.charAt(0).toUpperCase() + desc.slice(1),
        quantity: 1,
        unit_price: price,
        discount_percent: 0,
        gst_rate: taxRate,
      });
    }
  }

  const customerName = nameMatch ? nameMatch[1].trim() : null;
  const missing: string[] = [];
  if (!customerName) missing.push("Customer Name");
  if (items.length === 0) missing.push("At least one item with price");

  return {
    customer: {
      name: customerName,
      email: null,
      phone: null,
      billing_address: null,
      gstin: null,
      place_of_supply: null,
    },
    items,
    tax_rate_mentioned: taxRate,
    tax_type_mentioned: null,
    notes: null,
    missing_fields: missing,
    confidence_notes:
      "Parsed using local fallback (set OPENAI_API_KEY in .env.local for full natural language & voice extraction).",
  };
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") || "local";
  const supabase = await createServerSupabaseClient();
  let userId: string | null = null;

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id || null;
  }

  const rl = checkRateLimit(`parse:${userId || ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const mode = body?.mode === "voice" ? "voice_to_invoice" : "text_to_invoice";

  if (!text || text.length < 4) {
    return NextResponse.json(
      { error: "Please describe the invoice details first." },
      { status: 400 }
    );
  }

  const openai = getOpenAIClient();
  if (!openai) {
    return NextResponse.json({
      extracted: fallbackParse(text),
      provider: "fallback",
    });
  }

  try {
    const completion = await openai.chat.completions.create({
      model: getOpenAIModel(),
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: text },
      ],
    });

    const content = completion.choices[0]?.message?.content || "{}";
    const extracted = JSON.parse(content) as AIExtractedInvoice;

    if (supabase && userId) {
      await supabase.from("ai_usage_logs").insert({
        user_id: userId,
        feature: mode,
        prompt_tokens: completion.usage?.prompt_tokens || 0,
        completion_tokens: completion.usage?.completion_tokens || 0,
        status: "success",
      });
    }

    return NextResponse.json({ extracted, provider: "openai" });
  } catch (err) {
    console.error("OpenAI parse-invoice error:", err);
    return NextResponse.json({
      extracted: fallbackParse(text),
      provider: "fallback",
    });
  }
}
