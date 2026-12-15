-- Blend modes and constraints on template fields (component library J44,
-- CJ, 2026-12-13). Additive; a template without them reads and renders
-- exactly as before.
--
-- blend_mode: how the element mixes with what is under it, one of
-- 'darken', 'multiply', 'lighten', 'screen' or 'overlay', painted as CSS
-- mix-blend-mode. Null is Normal. A variation's own mode rides in the
-- templates.variants blob (VariantFieldOverride.blendMode) and needs no
-- column.
--
-- constraints: how the element holds its place when the canvas changes
-- aspect, { horizontal?, vertical? }, Figma's full set: horizontal one of
-- 'left', 'right', 'leftRight', 'center' or 'scale', vertical one of 'top',
-- 'bottom', 'topBottom', 'center' or 'scale'. Read by the reflow behind
-- "Create a version for another platform". Null, or an absent axis, keeps
-- the guess from where the element sits.
alter table template_fields
  add column if not exists blend_mode text
    check (blend_mode is null or blend_mode in ('darken', 'multiply', 'lighten', 'screen', 'overlay'));

alter table template_fields
  add column if not exists constraints jsonb;
