/** The not-found screen. */
import { el } from "../dom";
import { backLink } from "./shared";

/** Shown for a link to a group or session that doesn't exist. */
export function notFoundScreen(message: string): HTMLElement {
  return el(
    "main",
    { class: "screen not-found" },
    backLink("#/", "Groups"),
    el("h1", {}, "Not found"),
    el("p", {}, message),
  );
}
