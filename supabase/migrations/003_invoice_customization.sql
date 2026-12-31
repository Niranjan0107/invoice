-- Add default_accent_color to businesses and seed 2 more invoice templates
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS default_accent_color TEXT NOT NULL DEFAULT '#2563EB';

INSERT INTO public.invoice_templates (slug, name, description, preview_config, is_system)
VALUES
  ('compact-gst', 'Compact GST Pro', 'Structured GST tax invoice layout with boxed borders and clear tax summary.', '{"accent":"#2563EB","headerStyle":"boxed"}'::jsonb, TRUE),
  ('creative-sidebar', 'Creative Accent', 'Modern layout with bold left accent stripe and clean card-style totals.', '{"accent":"#2563EB","headerStyle":"stripe"}'::jsonb, TRUE)
ON CONFLICT (slug) DO NOTHING;
