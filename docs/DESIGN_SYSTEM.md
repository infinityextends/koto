# Koto Design System

Koto follows a **Claude-inspired editorial aesthetic**: warm parchment surfaces, crisp hairline borders, literary serif headings, tabular monospace metadata, and terracotta accents. Pure `#000000` black and neon gradients are strictly forbidden.

## Color Tokens (`src/app/globals.css`)

| Role | Token / Value | Usage |
|---|---|---|
| Primary Canvas | `#FAF9F5` | Main parchment background |
| Sidebar Rail | `#F4F2EC` | Left navigation & trip rail |
| Elevated Card | `#FFFFFF` | Place cards, modals, timeline blocks |
| Nested Subcard / Vault | `#F7F5EF` | Collapsible details & Place Vault surface |
| Hover Surface | `#EFECE3` | Interactive row and button hover |
| Hairline Subtle | `#E8E4DA` | Dividers, timeline threads |
| Hairline Default | `#DDD8CC` | Card borders, inputs |
| Hairline Strong | `#C9C3B5` | Active borders, drag handles |
| Ink Primary | `#1F1E1C` | Headings, primary copy (never `#000000`) |
| Ink Secondary | `#5C5952` | Subtitles, metadata labels |
| Ink Muted | `#8C887E` | Placeholders, timestamps |
| Accent Primary | `#C96442` | Warm terracotta CTAs, active indicators |
| Accent Hover | `#B55434` | Terracotta button hover |
| Accent Soft Clay | `#F9EAE4` | Active badges, keyboard focus rings |

## Typography

Loaded via `next/font/google` in `src/app/layout.tsx`:

- **Display / Editorial Headings**: `Newsreader` (`--font-serif`) — Trip titles, Destination headers, Day titles.
- **UI Body**: `Plus Jakarta Sans` (`--font-sans`) — Controls, descriptions, forms, navigation.
- **Tabular Metadata**: `JetBrains Mono` (`--font-mono`, `tabular-nums`) — Start times, durations, transit minutes, coordinates, and currency amounts.

## Motion & Micro-Details

- **Spring Accordions & Drawers**: `framer-motion` gentle springs for 4-tier collapsible cards and slide-over panels.
- **Iconography**: `lucide-react` with `1.5px` stroke width for consistent light editorial weight.
- **Drag & Drop**: `@dnd-kit/core` + `@dnd-kit/sortable` with warm terracotta drop indicators (`#C96442`) and subtle elevation shadows.

## Accessibility & Print

- **Keyboard Navigation**: `Cmd/Ctrl+K` opens Quick Ingest; `Cmd/Ctrl+Z` / `Cmd/Ctrl+Shift+Z` triggers Undo/Redo; `Escape` closes modals and drawers.
- **Focus Rings**: Visible `#C96442` / `#F9EAE4` focus rings on all interactive controls.
- **Responsive Viewports**: Tested at desktop (`1440x900`) and mobile (`390x844`) with zero horizontal overflow.
- **Print Styles**: `@media print` rules in `src/app/globals.css` format itineraries cleanly on light paper.
