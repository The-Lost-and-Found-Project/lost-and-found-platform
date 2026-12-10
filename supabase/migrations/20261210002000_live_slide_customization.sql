-- Preserve the extra facilitator controls offered by reusable and live custom slides.
begin;
set local lock_timeout = '5s';

alter table public.live_slide_templates
  add column if not exists text_align text not null default 'left',
  add column if not exists text_scale text not null default 'standard';

alter table public.live_slide_templates
  drop constraint if exists live_slide_templates_text_align_check,
  drop constraint if exists live_slide_templates_text_scale_check;

alter table public.live_slide_templates
  add constraint live_slide_templates_text_align_check
    check (text_align in ('left', 'center')),
  add constraint live_slide_templates_text_scale_check
    check (text_scale in ('standard', 'large'));

comment on column public.live_slide_templates.text_align is 'Text alignment selected for this reusable L&F Live slide.';
comment on column public.live_slide_templates.text_scale is 'Text scale selected for this reusable L&F Live slide.';
commit;
