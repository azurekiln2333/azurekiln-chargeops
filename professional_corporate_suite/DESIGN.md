---
name: Professional Corporate Suite
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#424754'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#727785'
  outline-variant: '#c2c6d6'
  surface-tint: '#005ac2'
  primary: '#0058be'
  on-primary: '#ffffff'
  primary-container: '#2170e4'
  on-primary-container: '#fefcff'
  inverse-primary: '#adc6ff'
  secondary: '#505f76'
  on-secondary: '#ffffff'
  secondary-container: '#d0e1fb'
  on-secondary-container: '#54647a'
  tertiary: '#545c72'
  on-tertiary: '#ffffff'
  tertiary-container: '#6c748b'
  on-tertiary-container: '#fefcff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d8e2ff'
  primary-fixed-dim: '#adc6ff'
  on-primary-fixed: '#001a42'
  on-primary-fixed-variant: '#004395'
  secondary-fixed: '#d3e4fe'
  secondary-fixed-dim: '#b7c8e1'
  on-secondary-fixed: '#0b1c30'
  on-secondary-fixed-variant: '#38485d'
  tertiary-fixed: '#dae2fd'
  tertiary-fixed-dim: '#bec6e0'
  on-tertiary-fixed: '#131b2e'
  on-tertiary-fixed-variant: '#3f465c'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  headline-xl:
    fontFamily: Hanken Grotesk
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Hanken Grotesk
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Hanken Grotesk
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 20px
  margin-mobile: 16px
  margin-desktop: 32px
---

## Brand & Style

The design system is engineered for high-utility professional environments where data density and clarity are paramount. The brand personality is authoritative yet accessible, evoking a sense of precision, reliability, and modern efficiency. 

Drawing from **Corporate Modern** aesthetics, the UI prioritizes functional hierarchy and organized information architecture. It utilizes ample whitespace not just for aesthetics, but to reduce cognitive load in data-heavy workflows. The emotional response should be one of "effortless control"—users should feel that the interface is a powerful, stable tool that stays out of their way while providing deep insights.

## Colors

The palette is anchored in a professional spectrum of blues and grays to establish trust and technical sophistication.

- **Primary:** The Professional Blue (#3B82F6) is reserved for primary actions, active states, and key brand touchpoints.
- **Surface Strategy:** The design system utilizes a "layered white" approach. Base backgrounds use #FFFFFF, while secondary containers, sidebars, and grouping elements use #F8FAFC to create subtle visual separation without heavy lines.
- **Typography:** High-contrast readability is achieved using #0F172A (Deep Slate) for headings and #334155 for body text.
- **Status Indicators:** Optimized for light backgrounds, these colors use a medium-vibrancy hex to ensure they meet AA contrast ratios. For charging or active states, use the primary blue; for availability, use the emerald green; for alerts, use the amber and red tokens.
- **Dividers:** Soft Blue-Gray (#E2E8F0) provides structure without fracturing the visual flow.

## Typography

This design system uses **Hanken Grotesk** across all levels to maintain a sharp, contemporary, and technical feel. 

- **Headlines:** Use Bold (700) or SemiBold (600) weights with slight negative letter-spacing for a modern, compact look in dashboards.
- **Body:** Standardized at 16px for optimal long-form readability. For secondary information or metadata, 14px is preferred.
- **Labels:** Small labels use an uppercase transformation and increased letter-spacing to ensure legibility in tight spaces like table headers and status tags.

## Layout & Spacing

The design system follows a **Fixed-Fluid Hybrid** grid model. Main content areas adhere to a 12-column grid on desktop (max-width 1440px), while sidebars and utility panels remain fixed at specific widths (e.g., 280px).

- **Spacing Rhythm:** An 8px base unit is used for component layout, while a 4px "half-step" is reserved for tight internal component spacing (e.g., icon-to-text).
- **Density:** To accommodate data-heavy views, vertical padding in lists and tables is kept to 12px (md-sm) to maximize information visibility without feeling cramped.
- **Responsive Behavior:** On mobile, margins reduce to 16px and columns collapse to a single stack. Tablet views utilize an 8-column grid with 20px gutters.

## Elevation & Depth

This design system avoids heavy shadows in favor of **Tonal Layering** and **Low-Contrast Outlines**.

- **Depth Hierarchy:** 
    - **Level 0 (Background):** #F8FAFC.
    - **Level 1 (Cards/Main Content):** #FFFFFF with a 1px solid border (#E2E8F0).
    - **Level 2 (Popovers/Dropdowns):** #FFFFFF with a very soft, diffused shadow (Blur: 12px, Opacity: 4% Black) and a 1px border.
- **Interactions:** Hover states on interactive cards should not lift the element, but rather change the border color to the primary blue or apply a subtle background tint (#F1F5F9).

## Shapes

The shape language is **Soft**, striking a balance between the precision of sharp edges and the approachability of rounded forms.

- **Standard Radius:** 4px (0.25rem) is the default for buttons, input fields, and small components.
- **Large Radius:** 8px (0.5rem) is used for cards and main container surfaces.
- **Full Radius:** Reserved exclusively for status "pills" or chips to distinguish them from interactive button elements.

## Components

- **Buttons:** Primary buttons use a solid blue background with white text. Secondary buttons use a white background with a gray border and blue text. All buttons use 4px rounded corners and SemiBold typography.
- **Input Fields:** Default state features a 1px #E2E8F0 border. On focus, the border transitions to Primary Blue with a 2px "glow" (a subtle outer shadow in the same blue at 10% opacity).
- **Cards:** White backgrounds, 1px soft blue-gray borders, and 8px corner radius. Headlines within cards should use the `headline-md` or `headline-sm` styles.
- **Lists & Tables:** High-density alignment. Zebra striping is used for long data tables using the #F8FAFC neutral color for even rows. Header rows use a #F1F5F9 background and `label-sm` typography.
- **Chips/Status Tags:** Subtle background tints (e.g., 10% opacity of the status color) with high-contrast text of the same hue. These should be pill-shaped to denote status clearly.
- **Data Visualizations:** Charts should utilize the primary blue as the lead color, supplemented by the status palette (green/amber/red) for categorical or qualitative data.