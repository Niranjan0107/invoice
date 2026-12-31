import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { businessSchema } from "@/lib/validation";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: business, error } = await supabase
    .from("businesses")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ business });
}

export async function PUT(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = businessSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid business data" },
      { status: 400 }
    );
  }

  const payload = {
    ...parsed.data,
    user_id: user.id,
    logo_url: parsed.data.logo_url || null,
    email: parsed.data.email || null,
  };

  let { data: business, error } = await supabase
    .from("businesses")
    .upsert(payload, { onConflict: "user_id" })
    .select()
    .single();

  if (error && error.message.includes("default_accent_color")) {
    const { default_accent_color: _omit, ...fallbackPayload } = payload;
    void _omit;
    const retry = await supabase
      .from("businesses")
      .upsert(fallbackPayload, { onConflict: "user_id" })
      .select()
      .single();
    business = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ business });
}
