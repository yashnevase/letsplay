/** Normalize labels before enforcing slug uniqueness in persistence. */
/** Convert a label to lowercase ASCII kebab case. */
export function toSlug(label: string): string {
  return label
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
