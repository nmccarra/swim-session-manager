import "./style.css";
import { loadGroups } from "./sources";
import { startApp } from "./ui/app";

const root = document.querySelector<HTMLElement>("#app");
if (root) startApp(root, loadGroups());
