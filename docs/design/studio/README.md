# Studio: the program

The Figma file "SocialPaint · Studio Reimagined" (`YrOEt4BJQa1T45FBZ56TWr`) reimagines the admin side of SocialPaint: the area once called Template Builder is now **Creator**, with a library, a New template page, a template hub, the editor and a focused public link flow, and Brand Studio keeps its layout and gains roadmap work. Since 2026-12-10 the same file is the design system's source of truth. This folder carries it into the code in phases, one pull request each, the way `docs/design/elevenlabs/` did.

The rules are not in this folder. They live in `docs/design-system/`, which every phase follows, and which wins over `docs/design/elevenlabs/RULES.md` where the two disagree.

## Read in this order

1. `IMPLEMENT.md`: the prompt that runs the program from Phase S1 to S7. How a phase runs, how to read the file, and the briefs for S3 to S7.
2. `PLAN.md`: the phases with their status, the screen map with node ids and statuses, the roadmap parts inside Spec screens, and the program's own judgement calls.
3. `docs/design-system/README.md` and the files it lists: the system itself.
4. `PHASE-S1.md` and `PHASE-S2.md`: the prompts for the first two phases. From S3 on, `IMPLEMENT.md` section 5 is the brief.

## Where things are in Figma

| Page | Id | What it holds |
|---|---|---|
| Start here | `57:2583` | How the file works, the status legend, the principles, the decisions, the rules for working in the file |
| Foundations | `57:2584` | Every color token with its Light and Dark value, the 15 text styles, spacing, radius, elevation, the icons with their names, the logo on its grounds, layout measures |
| Creator | `0:1` | Screens 01 to 06 in Light, 01 and 04 again in Dark, each with a status label |
| Brand Studio · Roadmap | `1:2` | Screens 07 to 11 (07 also in Dark), each with a status label |
| Components | `1:3` | The Spec components, the Sidebar and the Icons frame, each with a description |
| Assets | `1:4` | Template artwork and photos the screens place. Content, never chrome |

## What is already done

- The kit: `docs/design-system/`, the `design-system` skill and the exporter pointed at the Studio file (`design/tokens/figma-export/code.js`).
- The Studio file was audited for this handoff on 2026-12-10: the exporter runs on it with no errors (65 primitives, 91 colors, 60 scale values, 15 text styles, 7 effect styles), every spacing value on the screens is bound to a `space/*` variable, and no text is clipped on any page.
