alter table public.study_sessions
  add column if not exists live_custom_slide jsonb;

comment on column public.study_sessions.live_custom_slide is
  'Facilitator-created slide currently shown in the live room; cleared when returning to a prepared slide.';
