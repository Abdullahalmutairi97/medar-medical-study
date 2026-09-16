export type Language = "en" | "ar";
export function switchLanguage(language: Language) {
  try {
    localStorage.setItem("medar-language", language);
  } catch {
    /* Storage may be disabled. */
  }
  const url = new URL(window.location.href);
  url.searchParams.set("lang", language);
  url.searchParams.delete("v");
  window.location.assign(url.toString());
}
export function preferredLanguage(): Language {
  const query = new URLSearchParams(window.location.search).get("lang");
  if (query === "en" || query === "ar") return query;
  try {
    return localStorage.getItem("medar-language") === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}
