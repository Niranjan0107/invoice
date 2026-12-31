import { NextResponse } from "next/server";
import { getOpenAIClient, getOpenAIModel } from "@/lib/openai";
import { checkRateLimit } from "@/lib/rate-limit";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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

  const rl = checkRateLimit(`describe:${userId || ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";

  if (!title) {
    return NextResponse.json(
      { error: "Enter a short product or service title first." },
      { status: 400 }
    );
  }

  const openai = getOpenAIClient();
  if (!openai) {
    const fallback = `${title} — Professional delivery including planning, implementation, quality assurance, and standard support as agreed.`;
    return NextResponse.json({ description: fallback, provider: "fallback" });
  }

  try {
    const completion = await openai.chat.completions.create({
      model: getOpenAIModel(),
      temperature: 0.5,
      max_tokens: 140,
      messages: [
        {
          role: "system",
          content:
            "Write a clear, concise, professional 1-2 sentence invoice line-item description for the given service or product. Do not include pricing or dates.",
        },
        { role: "user", content: title },
      ],
    });

    const description =
      completion.choices[0]?.message?.content?.trim() || title;

    if (supabase && userId) {
      await supabase.from("ai_usage_logs").insert({
        user_id: userId,
        feature: "description_generator",
        prompt_tokens: completion.usage?.prompt_tokens || 0,
        completion_tokens: completion.usage?.completion_tokens || 0,
        status: "success",
      });
    }

    return NextResponse.json({ description, provider: "openai" });
  } catch (err) {
    console.error("OpenAI describe-item error:", err);
    return NextResponse.json({
      description: `${title} — End-to-end professional service delivery and implementation.`,
      provider: "fallback",
    });
  }
}
