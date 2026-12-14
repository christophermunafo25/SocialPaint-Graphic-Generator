# Patterns and product areas

How the components come together in each part of SocialPaint: every route, the App shell layout it uses, the patterns and shared parts it is built from, what is Roadmap there, and the implementation phase that builds it (`docs/design/component-library/`). The patterns themselves, with their measures and states, are in the generated reference, [components/patterns.md](components/patterns.md).

## 1. Layouts

Every route uses one of the App shell's four layouts ([App shell](components/patterns.md#app-shell)).

| Layout | Regions | Used by |
|---|---|---|
| Sidebar | Sidebar (240, or 68 collapsed) and the main column (padded 32 top and 40 sides, content 1120 at 1440) | Home, Generate, Create templates (library, New template, template page), Insights |
| Sidebar and sub nav | Sidebar, a second-column nav, the main column | Settings (Settings nav); Brand Studio's Roadmap navigation |
| Editor | The Editor top bar (48), a left panel (264), the stage, the Inspector (300). No Sidebar | The template editor |
| Focused | The Focused top bar (48) with Close and one Primary; the content. No Sidebar | The public link page editor and other one-task flows |

Everything sits on `surface/shell`; only the editor stage and the member preview sit on `surface/stage`. Regions are separated by `border/subtle` hairlines, never by shadows or gray page backgrounds.

**Page rules that hold everywhere.** One Page header per page, with at most two actions and one Primary. Sections are `space/32` apart with no dividers, each led by a Section heading `space/16` above its content. A Page footer with Terms of Service and Privacy Policy ends every Sidebar page. Lists, grids and previews load as skeletons of their own shape; an empty list is an Empty state with one action; a failed load is an Error state with Retry.

## 2. Routes

| Route | Area | Layout | Built from | Roadmap here | Phase |
|---|---|---|---|---|---|
| `/templates` | Home library | Sidebar | Page header, [Library filter bar](components/patterns.md#library-filter-bar) (search and Platform chips), [Template shelf](components/patterns.md#template-shelf)s of [Template card](components/patterns.md#template-card)s (member details), one shelf per platform and shape | Community starters | L5 |
| `/templates/:id` | Template page (member fill) | Sidebar | Page header with Bulk fill and Public link as Secondary, [Fill layout](components/patterns.md#fill-layout) with the [Fill panel](components/patterns.md#fill-panel) (Field, Upload field, Select, Caption box) | | L5 |
| `/templates/:id/bulk` | Bulk fill | Sidebar | Page header, [Bulk fill drop zone](components/patterns.md#bulk-fill-drop-zone), Table row, Progress bar | | L5 |
| `/templates/:id/chat` and `/chat/:threadId` | Template chat | Sidebar | [Composer](components/patterns.md#composer), [Variation tile](components/patterns.md#variation-tile)s, [Result card](components/patterns.md#result-card) | | L6 |
| `/generate` | Generate home | Sidebar | [Generate home](components/patterns.md#generate-home): Title/Display question, Composer with [Composer menu](components/patterns.md#composer-menu), Recent [Chat card](components/molecules.md#chat-card)s | | L6 |
| `/generate/c/:id` | Generate chat | Sidebar | Messages, Detail tags, [Result card](components/patterns.md#result-card), Composer | | L6 |
| `/generate/history` | History | Sidebar | Page header, Search field, Platform chips, Chat card grid | | L6 |
| `/template-builder` | Create templates library | Sidebar | Page header with New template as Primary, [Filter bar](components/patterns.md#filter-bar), Template card grid (admin details) or [Template list row](components/molecules.md#template-list-row)s | [Draft card](components/patterns.md#draft-card)s in an In progress section | L7 |
| `/template-builder/start` | New template | Sidebar | Title/Display question, Composer (Kind=New template), [Sources row](components/patterns.md#sources-row), [Size tile](components/patterns.md#size-tile)s | Describe-to-create, Canva links, the size Select | L7 |
| `/template-builder/:id/overview` | Template page (admin) | Sidebar | Page header, [Hub card/Sizes and variations](components/patterns.md#hub-card-sizes-and-variations), [Hub card/What members fill](components/patterns.md#hub-card-what-members-fill), [Hub card/Public links](components/patterns.md#hub-card-public-links) | [Hub card/Checks](components/patterns.md#hub-card-checks), [Hub card/Activity](components/patterns.md#hub-card-activity) | L7 |
| `/template-builder/:id/links/:linkId` | Public link page editor | Focused | [Focused top bar](components/patterns.md#focused-top-bar), [Settings section](components/patterns.md#settings-section)s, [Device preview](components/patterns.md#device-preview) | | L7 |
| `/template-builder/:id`, `/template-builder/new` | The editor | Editor | [Editor top bar](components/patterns.md#editor-top-bar), [Add panel](components/patterns.md#add-panel) and [Layers panel](components/organisms.md#layers-panel) (Design) or [Form panel](components/patterns.md#form-panel) (Form), the stage with [Tool strip](components/patterns.md#tool-strip), [Variation switcher](components/patterns.md#variation-switcher), [Size switcher](components/patterns.md#size-switcher), [Zoom control](components/patterns.md#zoom-control) and [Selection toolbar](components/patterns.md#selection-toolbar), the [Inspector](components/organisms.md#inspector) with its sections and [Pop-up](components/organisms.md#pop-up)s | Test mode ([Test samples panel](components/patterns.md#test-samples-panel), [Test issue panel](components/patterns.md#test-issue-panel)), [Brand elements panel](components/patterns.md#brand-elements-panel) | L8 |
| `/brand-studio` | Brand Studio overview | Sidebar | Page header, [Setup banner](components/patterns.md#setup-banner), [Studio section tile](components/patterns.md#studio-section-tile)s | [Brand Studio nav](components/patterns.md#brand-studio-nav), element rules, proposed rules, References | L9 |
| `/brand-studio/:category` (colors, logos, images, typography, type-styles, import) | Brand Studio managers | Sidebar | [Manager header](components/patterns.md#manager-header) with Save status, [Asset grid](components/patterns.md#asset-grid) (colors, logos, images), [Style list](components/patterns.md#style-list) (typography, type-styles), [Import source card](components/patterns.md#import-source-card)s (import) | Palette families, color roles, pairings, schemes, type roles | L9 |
| `/insights` | Insights | Sidebar | Page header, [Insights filters](components/patterns.md#insights-filters), [Stat row](components/patterns.md#stat-row), [Chart card](components/patterns.md#chart-card), [Ranked list card](components/patterns.md#ranked-list-card)s, [Public links card](components/patterns.md#public-links-card) | | L10 |
| `/settings/:section` (workspace, people, sharing, integrations, usage, account, advanced) | Settings | Sidebar and sub nav | [Settings nav](components/patterns.md#settings-nav), [Settings card](components/patterns.md#settings-card)s with Setting rows, Workspace rows, Member rows, Invite bar, Link table rows | | L11 |
| `/onboarding`, sign in | Onboarding and sign in | Focused | Field, Button and Select at `size/control-lg` (40), the logo at 24 | | L11 |
| `/l/:token` | Public fill page | Its own frame | Field, Upload field, Button, the graphic through `SchemaRenderer`. The library has no pattern for it (Q10) | | L5 |

The `/dev/*` routes are internal tools and follow the system without a pattern of their own.

## 3. Area rules

**Home.** Members see pixel size and variation count on a card; admins see use case, sizes, variation dots and exports. The template page leads with size and variation, then fields in Form order, then the caption with Copy, with Download pinned to the bottom. Switching size or variation keeps everything typed. The graphic is tenant content and renders at its true aspect.

**Generate.** One question in Title/Display, the Composer about a third down the viewport, then Recent (hidden when empty). Enter sends, Shift Enter adds a line. The Stepper sets 1 to 4 variations (default 2). Details added from the plus menu show as Detail tags in the Composer and as Default Tags once sent.

**Create templates.** The library filters by status, size and sort, in the URL. New template starts from a Figma frame, an upload or a blank size. The template page shows real renders of every size and variation. In the editor, member-editable elements get Design and Form tabs (D29): Design holds position, layout, typography, fill, stroke and effects; Form holds Members fill this in, Required, Field name, Answer type, Placeholder and the type settings. Shape type is chosen at insertion, never from the rail; pop-ups never repeat a rail control; Fit and Fill (images) and Shrink, Wrap and Grow (text) are Design controls; the placeholder does not change when Members fill this in flips; a member's logo is an Image field named Logo. The rails use Compact density, nothing else does (D28). Color in the editor is free (D14).

**Brand Studio.** Keeps today's layout and function (D10): an overview of section tiles and a manager page per section that saves as you go with Save status and a live Undo. Asset cards lead with their thumbnail; logos preview on `plate/light` or `plate/dark`. Its Roadmap parts wait for their phase.

**Insights.** Filters change every card at once and live in the URL. The summary is three sentences built only from the numbers on the page. Charts use the brand families as data marks; the hovered day is `accent/green`.

**Settings.** One card per topic, a header with at most one action, Setting rows with no description lines. Danger zone sits last with its destructive buttons on the right. Members reach Account only.

## 4. Not in the library

These parts of the product have no library pattern yet. Until CJ adds one, a phase builds them from library atoms and molecules, keeps today's layout, and lists the result in its pull request for review.

| Part | Where | Default |
|---|---|---|
| The public fill page | `/l/:token` | Today's layout with library components; CJ's reimagined exploration lives in a separate file and waits for his call (Q10) |
| Sign in and onboarding screens | Auth, `/onboarding` | Today's layouts with library components at `size/control-lg` (Q12) |
| Admin areas on phones (Creator library, Brand Studio, Insights, Settings) | Below 1024, reached from Studio (admins) and Profile (Settings) | One column of Touch components; Settings as a list of sections, then the section; no phone pattern yet (D37) |
| Bulk fill and Generate history on phones | Below 1024 | Bulk fill as one column with the Upload drop zone and a Touch Select per column; history as Phone/Generate's grid under a Pushed Phone header |
| Generate chat messages | `/generate/c/:id` | Today's message layout with library text styles, Tags and Avatar |
| Image cropper, icon picker, gradient editor internals | The editor | Today's behavior inside the Pop-up shell |

## 5. Phones and tablets

Below 1024 the Sidebar gives way to the Tab bar and Phone header (`foundations.md` section 12). Each member route has a phone pattern on the library's Mobile page.

| Route | Phone pattern | Shell |
|---|---|---|
| `/templates` | [Phone/Home](components/patterns.md#phone-home) | Tab bar, Home active |
| `/templates/:id` | [Phone/Fill](components/patterns.md#phone-fill) Member | Focused: Back, Action bar |
| `/l/:token` | [Phone/Fill](components/patterns.md#phone-fill) Public link | Focused: the workspace, Action bar |
| `/generate` | [Phone/Generate](components/patterns.md#phone-generate) | Tab bar, Generate active |
| `/generate/c/:id` | [Phone/Generate thread](components/patterns.md#phone-generate-thread) | Focused: Back, docked composer |
| Profile (a tab, no route of its own) | [Phone/Profile](components/patterns.md#phone-profile) | Tab bar, Profile active |
| Studio (a tab for admins, no route of its own) | [Phone/Studio](components/patterns.md#phone-studio) | Tab bar, Studio active |
| `/template-builder/:id` | [Phone/Quick edit](components/patterns.md#phone-quick-edit) | Focused: Back, Action bar |

Screens pushed from a tab keep the Tab bar with their tab active (Generate history, a Settings section). Every Menu and Select becomes a [Sheet](components/organisms.md#sheet). New template is hidden below 1024.

