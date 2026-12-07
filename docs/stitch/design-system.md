---
name: "Amt für Mittelabfluss"
description: "Pixel-art German bureaucracy satire UI combining tactile paper-and-stamp Amtsstube forms with retro 90s AmtOS 95 desktop windows."
---

## Overview

**Amt für Mittelabfluss** is a biting political satire browser idle/incremental game where the player runs a German municipal office whose sole purpose is to spend—literally burn—its entire annual tax budget before December 31st. The visual language pairs two distinct tactile worlds in crisp pixel-art aesthetics:

1. **Amtsstube (Paper Bureaucracy):** Used for active decisions—purchasing spending channels, approving applications, handling audits, year-end reports, and promotions. Built from cream paper forms, beige file folders, green circulation binders, typewriter text, blue ballpoint notes, and slightly rotated rubber-stamp buttons.
2. **AmtOS 95 (Retro Government PC):** Used for data, budgets, statistics, settings, and system alerts. Built from Windows-95-style grey beveled windows, office-blue title bars, segmented block progress bars, and green-on-black terminal readouts.

**Core Rules & Do's and Don'ts:**
- **DO** keep all corners strictly square (`0px` radius everywhere).
- **DO** use crisp `2px` solid borders (`3px` double borders on rubber stamps) and hard `4px 4px 0 rgba(0, 0, 0, 0.35)` offset shadows with zero blur.
- **DO** align every spacing, gap, and padding value to multiples of `4px`.
- **DO** use inline pixel-art `<svg shape-rendering="crispEdges">` icons and a fictional coat of arms (a burning banknote on a file binder).
- **DO** write all visible UI text in German with dry, biting bureaucratic humor.
- **DON'T** use any `border-radius`, gradients, soft/blurred shadows, or `backdrop-blur`.
- **DON'T** use real state eagles or generic rounded icon fonts.

## Colors

The palette preserves every exact hex token from the Amtsstube, AmtOS 95, and game-accent specifications, paired with high-contrast foregrounds for WCAG AA legibility.

```yaml
colors:
  paper: "#F3EBD8"
  paper-line: "#CDBF9F"
  folder-beige: "#D9C49A"
  folder-green: "#3F6B4F"
  folder-green-dark: "#2A4A36"
  on-folder-green: "#F3EBD8"
  ink: "#2B2420"
  ink-blue: "#24408E"
  stamp-red: "#B8322A"
  on-stamp-red: "#FFFFFF"
  stamp-green: "#2F7A44"
  on-stamp-green: "#FFFFFF"
  desk-wood: "#6B4A2F"
  on-desk-wood: "#F3EBD8"
  pc-face: "#C3C3C3"
  on-pc-face: "#2B2420"
  pc-highlight: "#FFFFFF"
  pc-shadow: "#808080"
  pc-dark: "#3A3A3A"
  pc-title: "#1E3A6E"
  on-pc-title: "#FFFFFF"
  pc-title-inactive: "#7A8599"
  term-bg: "#0E140F"
  term-green: "#46E06A"
  fire: "#F07A22"
  on-fire: "#2B2420"
  ember: "#FFCF3F"
  money: "#7FAF5A"
  scandal: "#D7263D"
  files: "#C9A227"
  night: "#23262B"
  on-night: "#F3EBD8"
  primary: "#1E3A6E"
  on-primary: "#FFFFFF"
  surface: "#F3EBD8"
  on-surface: "#2B2420"
  outline: "#2A4A36"
```

## Typography

Three Google Fonts separate the three visual voices: **Pixelify Sans** for headings, numbers, and stamp buttons; **Courier Prime** for bureaucratic form copy; and **VT323** for AmtOS 95 windows, terminals, and the news ticker.

Icons: inline-svg

```yaml
typography:
  display-lg:
    fontFamily: "Pixelify Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Pixelify Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Pixelify Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.5px
  body-md:
    fontFamily: "Courier Prime"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Courier Prime"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  pc-lg:
    fontFamily: "VT323"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  pc-md:
    fontFamily: "VT323"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Pixelify Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.5px
  label-sm:
    fontFamily: "Pixelify Sans"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.5px
```

## Layout & Spacing

Desktop screens target a `1440x900` viewport structured into a full-width AmtOS 95 top status bar, a 3-column workspace (left circulation folder ~24%, center isometric scene ~52%, right paper forms + scandal meter ~24%), and a bottom news ticker. All spacing values are strict multiples of `4px`.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  base: 16px
  lg: 24px
  xl: 32px
```

## Elevation & Depth

Depth is communicated strictly without blur:
- **Amtsstube Surfaces:** Paper cards, folders, and modals use `2px` solid borders (`#2A4A36` or `#2B2420`) and a hard `4px 4px 0 rgba(0, 0, 0, 0.35)` drop shadow.
- **AmtOS 95 Surfaces:** Windows and bevel buttons use classic 2px stepped bevels—top/left `#FFFFFF` highlight, bottom/right `#808080` shadow, and `#3A3A3A` outer frame. Pressed states invert the bevel.

## Shapes

Every element in the system is strictly rectangular with `0px` corner radius. Rubber stamps are rotated slightly (`-3deg` to `+3deg`) with a `3px` double border.

```yaml
rounded:
  none: 0px
  DEFAULT: 0px
  sm: 0px
  md: 0px
  lg: 0px
```

## Motion & Micro-interaction

Interactions snap immediately like mechanical stamps and 90s UI switches. No smooth easing curves or layout-shifting animations.

```yaml
motion:
  stamp-press:
    duration: 80ms
    delay: 0ms
    timingFunction: steps(2, end)
  bevel-click:
    duration: 50ms
    delay: 0ms
    timingFunction: steps(1, end)
```

## Voice & Content Strategy

- **Tone:** Dry, official German administrative language (*Beamtendeutsch*) laced with deadpan satire.
- **Labels:** Stamp buttons are always uppercase imperative verbs or bureaucratic verdicts (`KAUFEN`, `GENEHMIGEN`, `GELDSCHEIN VERBRENNEN`, `ABGELEHNT`).
- **Numbers & Currency:** German formatting with period thousands separator, comma decimal separator, and space before `€` (e.g., `18.420 €`, `26,3 %`, `312 €/s`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **List** → `@components/list.html` — `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
