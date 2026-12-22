-- A public link's own page (CJ, 2026-12-08): each link carries its own
-- heading and message for the people who open it, and its own look for the
-- page around the form: which logo heads it, the page's color, the color
-- behind the graphic and the color of its buttons. Additive; a link with
-- none of it opens on the page every link opened on before.
--
-- heading, message: the admin's own words, shown to whoever opens the link.
-- Plain text (the page renders them as text, never as markup), bounded here
-- as well as in template-links so a row can never hold more than the page
-- is laid out for. Null means none; template-links stores a blank as null.
--
-- page_style: one jsonb, in the single-blob pattern of templates.variants
-- (0031): { logo?: 'primary' | 'name' | 'none' | <brand_assets id of one of
-- the company's logos>, pageColor?: '#RRGGBB', stageColor?: '#RRGGBB',
-- buttonColor?: '#RRGGBB' }. template-links writes only those keys, each
-- checked, and public-template reads them through an allowlist again before
-- anything leaves. The logo id is not a foreign key: a deleted logo falls
-- back to the primary at read time rather than breaking the link. Null
-- means every default.

alter table template_links
  add column heading text
    constraint template_links_heading_length
      check (heading is null or char_length(heading) <= 80),
  add column message text
    constraint template_links_message_length
      check (message is null or char_length(message) <= 280),
  add column page_style jsonb
    constraint template_links_page_style_object
      check (page_style is null or jsonb_typeof(page_style) = 'object');

-- The 0026 grant is per-column (table-level SELECT stays revoked), so the
-- new columns need naming for the admin UI to read them back. Row access is
-- still admin_read_template_links. Nothing anonymous reads them: the public
-- page gets them only through public-template, by the link id
-- public_link_lookup resolved.
grant select (heading, message, page_style) on template_links to authenticated;
