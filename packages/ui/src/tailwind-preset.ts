import tokens from "../../../docs/tokens.json" with { type: "json" };

export const nataRaksaTailwindPreset = {
  theme: {
    extend: {
      colors: {
        brand: {
          "obsidian-pine": tokens.color.brand.obsidianPine,
          "deep-pine": tokens.color.brand.deepPine,
          "terracotta-cta": tokens.color.brand.terracottaCta,
          "terracotta-accent": tokens.color.brand.terracottaAccent,
        },
        surface: {
          alabaster: tokens.color.surface.alabaster,
          white: tokens.color.surface.white,
          subtle: tokens.color.surface.subtle,
        },
        border: {
          hairline: tokens.color.border.hairline,
        },
        ink: {
          primary: tokens.color.text.primary,
          secondary: tokens.color.text.secondary,
          muted: tokens.color.text.muted,
          inverse: tokens.color.text.inverse,
          "inverse-muted": tokens.color.text.inverseMuted,
        },
        status: {
          "safe-text": tokens.color.status.safeText,
          "safe-bg": tokens.color.status.safeBg,
          "warn-text": tokens.color.status.warnText,
          "warn-bg": tokens.color.status.warnBg,
          "critical-text": tokens.color.status.criticalText,
          "critical-bg": tokens.color.status.criticalBg,
        },
      },
      fontFamily: {
        sans: tokens.typography.fontFamily.sans,
        mono: tokens.typography.fontFamily.mono,
      },
      borderRadius: {
        card: tokens.radius.card,
        control: tokens.radius.control,
        badge: tokens.radius.badge,
      },
      spacing: {
        "touch-min": tokens.spacing.touchMin,
        "touch-field": tokens.spacing.touchFieldPrimary,
      },
    },
  },
};

export default nataRaksaTailwindPreset;
