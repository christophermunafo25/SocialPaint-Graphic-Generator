-- Joined lines on text fields (CJ, 2026-12-16). Additive; a template
-- without them reads and renders exactly as before.
--
-- entries: a text field the member fills as several entries that paint as
-- one line, [{ key, label, placeholder?, optional? }, ...]. Each entry's
-- value is stored under its key, a slug that shares the field_key
-- namespace. The field paints the entries that hold text, in order, joined
-- by joiner, as one text with one fit; an empty entry drops out with its
-- joiner. Null, or fewer than two entries, keeps the field a single value.
--
-- joiner: what joins the entries. Null is ", ".
alter table template_fields
  add column if not exists entries jsonb;

alter table template_fields
  add column if not exists joiner text;
