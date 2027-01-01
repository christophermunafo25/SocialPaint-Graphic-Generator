# Content

How the interface speaks: the voice, the product's words, and the rules every string follows. Copy is part of the system like a token: a string the library or the code does not already have is proposed copy, listed in the pull request for CJ. The library's Writing page draws sections 1 to 4.

## 1. Voice

- **Plain and calm.** Short sentences in everyday words. The interface states what is, what happened and what to do next; it does not sell, joke or cheer. SocialPaint's marketing voice (fun and casual) lives on the marketing site, not in the product.
- **Second person, present tense.** "Your templates", "You can't change your own role". The product never says "I" or "we" except in legal text.
- **Built right, so nothing needs explaining** (principle 5). No helper lines, hints or explainer sublines under titles, fields or settings. If a label needs a sentence, change the control.
- **Honest.** Copy never presents sample data as real, never promises what the product does not do, and never claims a result the data does not show.

## 2. Mechanics

| Rule | Do | Don't |
|---|---|---|
| Sentence case everywhere, including buttons, tabs, badges, table headers and nav | Publish changes, Library, Create templates | Publish Changes, LIBRARY |
| Buttons are a verb and an object | Create link, Copy caption, Download all, Add variation | OK, Submit, Click here, Yes |
| A confirm button repeats the verb of the question | Delete template? … Delete | Delete template? … OK |
| No exclamation points | Link copied | Link copied! |
| No em dashes; use a comma, a period or parentheses | Ends Dec 20 (3 days) | Ends Dec 20 — 3 days |
| No colon in the middle of a sentence | Size and variation | Choose: size and variation |
| No "it's not X, it's Y" and no "From X to Y" | Templates for every size | From one size to every size |
| Never "ship" or "shipped" | Published, Live | Shipped |
| Numbers carry their unit and use numerals | 1080 × 1350 px, 3 sizes, 12 exports | three sizes |
| A card's meta joins facts with a middle dot. A page's own facts stand apart (J78) | 1080 × 1350 · 2 variations | 1080 × 1350, 2 variations |
| Dates are short and relative when recent | Edited 2 days ago, Ends Dec 20 | Last edited on 12/09/2026 at 14:02 |
| Truncate with an ellipsis and keep the full text in a Tooltip | Holiday open house for… | Holiday open house fo |

## 3. Glossary

The product's words. Use these and only these.

| Word | Means | Not |
|---|---|---|
| Library | The member library of published templates: its nav item, page name and tab (`/templates`), and where an unknown address lands (D55) | Home, Brand Templates, Gallery, Portal |
| Generate | The chat where a member describes a post and gets finished graphics (`/generate`) | Chat, AI |
| Create templates | The admin library, New template, the template page and the editor; the nav item and page title (`/template-builder`, D26) | Creator, Template Builder, Builder |
| Brand Studio | Where admins keep colors, logos, fonts, type styles and images (`/brand-studio`) | Brand, Brand kit |
| Insights | Exports, opens, posts and active members over time (`/insights`) | Analytics, Dashboard |
| Settings | Workspace, People, Sharing, Integrations, Plan and usage, Account, Advanced | Admin, Options |
| template | A locked design with fields members fill | design, graphic (a graphic is what a template exports) |
| variation | One colorway of a template, numbered Variation 1, Variation 2 (D27) | look, theme, named variations |
| size | One format of a template: Portrait, Square, Story, Landscape or Custom size, with its ratio as meta | format, artboard |
| field | Something a member fills: text, paragraph, dropdown or image | input, question |
| Members fill this in | The switch that makes an element a field | Editable, Unlocked |
| Required, Optional | Whether a field must be filled | Mandatory |
| Field name | What members see above a field; the element name in the Inspector header | Label (in the editor) |
| Answer type | The kind of field on the Form tab | Field type |
| Placeholder | The sample value a field shows before a member types; the same whether or not Members fill this in is on | Hint, Example |
| Logo | An image field named Logo; never its own question | Logo upload |
| Design, Form | The editor's two tabs for a member-editable element | Style, Settings |
| element | Anything on the canvas: text, paragraph, dropdown, image, logo, pill, rectangle, ellipse, line, triangle, star, icon | layer (a layer is its row in the Layers panel) |
| type style | A brand text style from Brand Studio, applied to text | font preset |
| caption | The post text that goes with a graphic, with `{Field}` tokens | description, copy |
| public link | A shareable fill page for one template (`/l/…`) | share link, form |
| Bulk fill | One graphic per row of a CSV | Batch |
| export | A downloaded graphic; also the count in Insights | render |
| Publish changes | Making the editor's changes live for members | Save, Deploy |
| member, admin | The two roles: members fill templates, admins build them | user, editor |
| workspace | One company's space; people can belong to several | org, team, tenant (tenant is an engineering word) |

## 4. Patterns of copy

- **Page facts.** Built from real counts and dates, in the first line of the page and not in its top bar (J78): "Edited 2 days ago by CJ Munafo", "12 exports". Never a description of the page.
- **Empty states.** An icon, a short title that names what is missing ("No templates yet"), and one Primary action. No sentence explaining the feature. When a filter empties a grid, the action clears the filter.
- **Errors.** The Error state's title says what failed ("Couldn't load public links"); its detail says what to do ("Check your connection and try again"); its action is Retry. Field errors sit under the field in Caption/M and say what to fix ("Enter an email address").
- **Confirmations.** A finished action out of view confirms in a Toast that names the result in two or three words ("Link copied", "Template duplicated") with at most one action (Undo). A finished action in view confirms in place (an icon swaps to a check for 2 seconds).
- **Destructive dialogs.** The title asks the question ("Delete this template?"), the body states the consequence in one sentence ("Members lose access to it and its 3 public links stop working."), the confirm button repeats the verb.
- **Tooltips** name an icon-only control in two or three words ("Duplicate", "Hide layer"). They never explain how something works.
- **Status words** are Badges of one to three words: Published, Draft, Active, Invited, Expiring, Revoked, Current, Ends in 3 days.
- **Placeholders** come from the template the admin built. The product adds no placeholder copy of its own to member fields.
- **The public link page** speaks to any visitor about any graphic (D50). Its own words are few: "Drag or upload image" in an empty drop zone ("Upload image" under 1024), "Post caption", "Edit details". Nothing on it says who fills it in or what it announces. What is particular to a link comes from its heading and its template (a photo field named "Product image"), and only Post to LinkedIn names a network, because it opens LinkedIn. The browser tab repeats the page's heading; every other tab, and a pasted link's preview, says SocialPaint (D51).
- **Keep the strings an area already has.** When a phase restyles a screen, its existing strings stay unless the library shows a different one or they break a rule above. A rule break is fixed and listed in the pull request.

## 5. Proposed copy

Any string that neither the library nor the code already has is proposed copy. The pull request lists each one with where it appears, so CJ can change it before merge. The library's sample content (Dana Reyes, nina@wellspace.com, "Ends in 3 days", "Imported Dec 9", the Insights summary sentences, counts and dates) shows layout only and never ships as real data.
