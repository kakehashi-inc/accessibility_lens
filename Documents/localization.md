# Localization

## Supported locales

Japanese (`ja`) and English (`en`) ship from the first release. On first launch, Electron maps the OS locale to one of these;
subsequent launches use the persisted choice. An icon-only menu in the Settings top bar exposes System Default, Japanese,
and English; its tooltip and accessible name are localized.

## Ownership

- Language-neutral IDs, numeric values, native error codes, and prevalence metadata stay outside locale resources.
- User-visible labels, tooltips, status, permission guidance, validation, updater messages, and window actions live in
  `src/renderer/i18n/locales/ja.ts` and `src/renderer/i18n/locales/en.ts`.
- The native process returns error codes and diagnostic details, never localized sentences.
- Locale resources share a compile-time shape and an automated key-parity test.

## Terminology

Japanese uses concise labels such as `1型2色覚`, `2型2色覚`, `3型2色覚`, and `青錐体1色覚`.
Unexplained transliterations and model qualifiers are not appended in parentheses to Japanese option labels.
Language-neutral internal IDs retain the model families and implementation status. English uses Protanopia,
Deuteranopia, Tritanopia, and the relevant monochromacy terms.

The permanent simulation surface contains no status or disclaimer copy. Error and permission guidance appears only in Settings
when action is required.

Occurrence-reference wording is localized separately from language-neutral percentages, scopes, evidence notes, and sources.
Numeric entries use percentages in both locales. Qualitative wording is used only when the source supports it; related-condition
rates are explicitly labeled as related. The ASCII hyphen is a final display-only fallback and is never reference data.

Disease-oriented low-vision labels never state that a fixed preset reproduces a diagnosis or disease stage. They remain
choices inside the existing low-vision selector rather than forming another simulation category. Disease occurrence values
are direct only when the referenced population is the named disease; the visual parameters remain an accessibility-review
approximation.
