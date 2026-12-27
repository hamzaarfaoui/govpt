import { useI18n, type Locale } from "../../i18n";

interface LanguageSwitcherProps {
  className?: string;
}

export function LanguageSwitcher({ className = "" }: LanguageSwitcherProps) {
  const { locale, setLocale } = useI18n();

  const handleSelect = (next: Locale) => {
    if (next !== locale) {
      setLocale(next);
    }
  };

  return (
    <div
      className={`lang-switcher ${className}`.trim()}
      role="group"
      aria-label="Language switcher"
      style={{
        display: "inline-flex",
        alignItems: "center",
        border: "1px solid #cbd5e1",
        borderRadius: "0.5rem",
        overflow: "hidden",
        backgroundColor: "#f8fafc",
      }}
    >
      {(["en", "fr"] as const).map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => handleSelect(code)}
            aria-pressed={active}
            style={{
              padding: "0.3rem 0.6rem",
              fontSize: "0.75rem",
              fontWeight: active ? 700 : 500,
              textTransform: "uppercase",
              border: "none",
              cursor: "pointer",
              backgroundColor: active ? "#0f172a" : "transparent",
              color: active ? "#ffffff" : "#334155",
              transition: "background-color 0.15s ease, color 0.15s ease",
            }}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}