/** A small helper for building elements without a UI framework. */

type Child = Node | string | null | undefined | false;

/**
 * el("a", { class: "button", href: "#/" }, "Back") builds <a class="button" href="#/">Back</a>.
 * Children that are null, undefined or false are skipped, so a child can be
 * written as `condition && el(...)`.
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    element.append(child);
  }
  return element;
}
