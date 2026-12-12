import { Icon } from "@/components/icons/icon";
import { PILL_HOVER } from "@/components/ui/button";
import type { IconKey } from "@/components/icons/keys";

import { Card } from "@/components/ui/card";
import { useTheme } from "@/hooks/use-theme";
import type { Theme } from "@/hooks/use-theme";
import { useLocale } from "@/hooks/use-locale";
import { FORK_THEMES_ON } from "@/lib/fork-shape";
import { t, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Appearance lives in ONE place: a labelled three-way in Settings. An earlier revision also put a
// cycling icon in every header; it was removed because a control you meet three times per screen
// implies you are meant to keep reaching for it, and this is a set-once preference — System already
// follows the phone, which is the situational flip (outdoors, in bed) happening on its own.

const OPTIONS: ReadonlyArray<{ value: Theme; labelKey: MessageKey; icon: IconKey }> = [
  { value: "system", labelKey: "settings.theme.option.system", icon: "theme-system" },
  { value: "light", labelKey: "settings.theme.option.light", icon: "theme-light" },
  { value: "dark", labelKey: "settings.theme.option.dark", icon: "theme-dark" },
];

/** The icon names the CURRENT mode, not the next one — so the button reads as a status display you
 *  can also press. Tapping advances System → Light → Dark → System. */
function themeIcon(theme: Theme): IconKey {
  return OPTIONS.find((o) => o.value === theme)?.icon ?? "theme-system";
}

/** Settings card. Mirrors the icon/title/description shape of the other rows. */
export function ThemeControl() {
  useLocale();
  const { theme, setTheme } = useTheme();
  const icon = themeIcon(theme);
  // FORK: upstream 1.22 renamed this card "Appearance" when its theme picker took the word "Theme". With
  // the picker off (FORK_THEMES_ON) the card keeps its own name. Tests run with upstream's word.
  const title = FORK_THEMES_ON ? t("settings.lightDark.title") : t("fork.theme.title");

  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center justify-between gap-4 p-4">
        <div className="flex min-w-0 items-start gap-3">
          <Icon name={icon} className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <div className="font-medium">{title}</div>
            <p className="text-sm text-muted-foreground">{t("settings.theme.description")}</p>
          </div>
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label={title}
        className="flex gap-1 border-t border-border p-2"
      >
        {OPTIONS.map((option) => {
          const selected = option.value === theme;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(option.value)}
              className={cn(
                // min-h-11 = 44px, the iOS/Android comfort target rather than the 24px AA floor.
                // px-1.5 and not px-3: three icon-and-word segments must fit the card at 360 px in a language
                // with long words (Russian "Системная" is 101 px of text). Equal widths still hold whenever the
                // words are short, so the English row does not move.
                "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-1.5 py-2 text-sm font-medium transition-colors",
                // Selected is a filled pill, not a tint: `bg-secondary` on a white card is 1.09:1,
                // so the fill has to carry the selection on its own. `font-medium` is therefore
                // unconditional: bold glyphs are wider, so putting the weight on at selection made
                // the label grow inside its own button and the icon beside it slide.
                //
                // FORK: the fill is `--control-on`, not `--primary`. This is a segmented control —
                // one of three mutually exclusive states, none of which is an action — and solid
                // primary on a Settings card made the theme row shout louder than every actual
                // button on the page. --control-on is the token written for exactly this ("a row of
                // grey controls where one is on", index.css), and its foreground clears 7.3:1 light
                // / 9.2:1 dark, so nothing is lost but the volume.
                selected
                  ? "bg-control-on text-control-on-foreground"
                  : `text-muted-foreground active:bg-muted ${PILL_HOVER}`,
              )}
            >
              <Icon name={option.icon} className="size-4 shrink-0" />
              {t(option.labelKey)}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
