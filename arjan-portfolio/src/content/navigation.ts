export const nav = [["Work", "/work"], ["Research", "/research"], ["Notes", "/notes"], ["Playground", "/playground"], ["About", "/about"], ["CV", "/cv"], ["Contact", "/contact"]] as const;

export function currentSection(path: string | null, href: string) {
  if (path === href) return "page";
  return path?.startsWith(href + "/") ? "location" : undefined;
}
