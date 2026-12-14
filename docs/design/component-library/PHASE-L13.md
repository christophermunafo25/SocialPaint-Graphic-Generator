# Phase L13: Phones and tablets

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Below 1024, SocialPaint works like a phone app: a Tab bar instead of the Sidebar, Touch controls a thumb can hit, the member screens laid out for one hand, and quick edits in the editor (D37). Read `foundations.md` section 12 and `patterns.md` section 5 before you start.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| Touch density on [Input](../../design-system/components/atoms.md#input), [Select](../../design-system/components/atoms.md#select), [Text area](../../design-system/components/atoms.md#text-area), [Stepper](../../design-system/components/atoms.md#stepper) and [Field](../../design-system/components/molecules.md#field); [Button](../../design-system/components/atoms.md#button) Size L | Atom, molecule | Spec | `6:474`, `6:515`, `6:526`, `32:252`, `8:62`, `6:202` | `Field.tsx`, `Select.tsx`, `IconButton.tsx`, `Button.tsx` |
| [Preview well](../../design-system/components/atoms.md#preview-well) Size=Phone, [Template card](../../design-system/components/patterns.md#template-card) Size=Phone, [Composer](../../design-system/components/patterns.md#composer) Size=Phone | Atom, pattern | Spec | `16:205`, `21:45`, `21:199` | `TemplateThumbnail`, `TemplateCard`, `ChatComposer` |
| [Touch row](../../design-system/components/molecules.md#touch-row) | Molecule | Spec | `2051:1838` | New: `mobile/TouchRow` |
| [Tab bar item](../../design-system/components/molecules.md#tab-bar-item), [Tab bar](../../design-system/components/organisms.md#tab-bar) | Molecule, organism | Spec | `2051:1855`, `2051:1964` | New: `mobile/TabBar` |
| [Phone header](../../design-system/components/molecules.md#phone-header) | Molecule | Spec | `2052:155` | New: `mobile/PhoneHeader` |
| [Action bar](../../design-system/components/molecules.md#action-bar) | Molecule | Spec | `2052:194` | New: `mobile/ActionBar` |
| [Sheet](../../design-system/components/organisms.md#sheet) | Organism | Spec | `2053:197` | New: `mobile/Sheet` |
| [Phone/Home](../../design-system/components/patterns.md#phone-home), [Phone/Fill](../../design-system/components/patterns.md#phone-fill), [Phone/Generate](../../design-system/components/patterns.md#phone-generate), [Phone/Generate thread](../../design-system/components/patterns.md#phone-generate-thread), [Phone/Profile](../../design-system/components/patterns.md#phone-profile), [Phone/Studio](../../design-system/components/patterns.md#phone-studio), [Phone/Quick edit](../../design-system/components/patterns.md#phone-quick-edit) | Pattern | Spec | `2054:161`, `2054:544`, `2055:382`, `2055:550`, `2056:527`, `2056:910` | The routes in `patterns.md` section 5 |
| [Phone shell](../../design-system/components/patterns.md#phone-shell) | Pattern | Spec | `2127:3301` | `AppShell` |

1. **Tokens and the shell.** `--size-touch` and `.t-touch-value` already come from the library (L1). Add one breakpoint helper for the three ranges (under 768, 768 to 1023, 1024 and up) and use it instead of the mixed 1023, 767, 599 and 479 queries the stylesheets carry today. `viewport-fit=cover` in `index.html`. Below 1024, `AppShell.tsx` renders the Phone header and the Tab bar instead of today's mobile bar and menu drawer, and the page pads its top and bottom by the safe areas and the fixed bars. Remove the Terms and Privacy footer from app screens below 1024; they move to More. The Tab bar and Action bar float as glass (D39, `foundations.md` section 5), both at 65% of the surface beneath (J48).
2. **Touch controls.** Fields, Selects, Text areas and the Stepper take Touch density, and Button takes L, when the pointer is coarse or the viewport is under 1024. Field values are 16 so iOS never zooms. Touch controls and Button L hug a 16 content line with `--space-control-y-touch` (14) above and below, so a button and the field beside it both land on 44 (J55). Icon buttons, Chips and Color dots keep their size with a 44 hit area (a padded `::before`), spaced so no two overlap.
3. **Sheets.** Below 768 with a coarse pointer, Menu and Select render as a Sheet: focus moves in, the Sheet is glass over `surface/backdrop` (J48), and tapping the backdrop or a drag down closes it, focus returns to the trigger.
4. **Member screens.** Build the four member patterns: the library grid two across (three from 768), the fill page and public link with the fixed Action bar, Generate home with the docked composer, and the thread. Everything renders through `SchemaRenderer`; no new render path.
5. **Profile and Studio.** The tabs are Home, Generate and Profile for members, with Studio before Profile for admins (J58). Profile: the signed-in person, the workspace (its Sheet switches workspaces the way the Sidebar's switcher does), Settings, Appearance (the theme toggle's three choices) and the legal links. Studio, admins only: Create templates, Brand Studio and Insights.
6. **Quick edit.** Replace "The builder needs a bigger screen" on `/template-builder/:id` with Phone/Quick edit: the elements a member can fill and the text and image elements, each a Touch row with its current value; a Field sheet to edit text, the image picker to swap an image, Color dots for the variation, and Publish in the Action bar. Saving goes through the editor's existing store calls. Layout, sizes, layers and the inspector stay desktop only, and New template is hidden below 1024. Back asks before discarding unpublished changes.
7. **Admin areas reached from Studio and Profile.** No phone pattern yet: make Creator, Brand Studio, Insights and Settings one column of Touch components with no clipped text and nothing wider than the screen, as the Screens page draws them (Create templates, Brand Studio, Insights and Settings on a phone). Settings shows its sections as a list of Touch rows, then the section.
8. **Tablets.** From 768 to 1023 the member routes match their tablet screens on the Screens page: grids three across, the fill graphic at most 480 wide (J33).

## Done when

Every route at 390 and 768 in both themes has no horizontal scroll, no text under a fixed bar, no clipped text (`fit --widths 390,768 --themes light,dark`), and no target under 44 except the drawn sizes the hit-area rule covers (`shots.mjs a11y --width 390`). The four member routes, More and quick edit match their Phone patterns. `npm run verify` is green, and the fidelity checker passes because quick edit saves templates.

## Gate

Stop and show CJ the 390 captures of the member routes, Profile, Studio and quick edit before the pull request opens.
