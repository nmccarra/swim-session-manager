import { appTitle } from "./app";

const root = document.querySelector<HTMLDivElement>("#app");
if (root) {
  const heading = document.createElement("h1");
  heading.textContent = appTitle;
  root.append(heading);
}
