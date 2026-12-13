// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { fileEntries } from "../sources/files";
import { buildGroups } from "../sources/index";
import { App, Screen } from "./app";
import { formatDate, formatDistance } from "./format";
import { parseRoute, routeHash } from "./router";
import type { AppData, Route } from "./types";

function sessionFile(title: string, date: string): string {
  return `title: ${title}
session_date: "${date}"
pool: 25m
sections:
  - name: Warm Up
    sets:
      - reps: 4
        distance: 100
        description: Easy
  - name: Main Set
    sets:
      - reps: 10
        distance: 100
        description: Steady
        interval: "1:45"
`;
}

const data: AppData = {
  groups: buildGroups(
    [
      { id: "white", name: "White squad" },
      { id: "orange", name: "Orange squad" },
    ],
    fileEntries({
      "/resources/sessions/white/older.yaml": sessionFile(
        "Older",
        "2026-12-01",
      ),
      "/resources/sessions/white/newer.yaml": sessionFile(
        "Newer",
        "2026-12-08",
      ),
      "/resources/sessions/white/broken.yaml":
        'title: Broken\nsections:\n  - name: Main Set\n    sets:\n      - reps: 4\n        distance: 50\n        description: Fast\n        interval: "4:5"\n',
      "/resources/sessions/orange/only.yaml": sessionFile("Only", "2026-12-03"),
    }),
  ),
  errors: [],
};

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

function show(route: Route, appData = data): Element {
  return render(<Screen route={route} data={appData} />).container;
}

const texts = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll(selector)].map((node) => node.textContent);

describe("routes", () => {
  it.each([
    ["", { screen: "home" }],
    ["#/", { screen: "home" }],
    ["#/white", { screen: "group", groupId: "white" }],
    ["#/white/", { screen: "group", groupId: "white" }],
    [
      "#/white/2026-12-04-100-free-race-pace",
      {
        screen: "session",
        groupId: "white",
        sessionId: "2026-12-04-100-free-race-pace",
      },
    ],
  ])("%j is %j", (hash, route) => {
    expect(parseRoute(hash)).toEqual(route);
  });

  it("round-trips through the hash, including awkward characters", () => {
    const route = {
      screen: "session",
      groupId: "white squad",
      sessionId: "a/b",
    } as const;
    expect(parseRoute(routeHash(route))).toEqual(route);
  });
});

describe("home screen", () => {
  it("lists groups in groups.yaml order with their session counts", () => {
    const screen = show({ screen: "home" });
    expect(texts(screen, ".group .name")).toEqual([
      "White squad",
      "Orange squad",
    ]);
    expect(texts(screen, ".group .count")).toEqual(["3 sessions", "1 session"]);
  });

  it("links each group to its screen", () => {
    const screen = show({ screen: "home" });
    expect(
      [...screen.querySelectorAll(".group")].map((a) => a.getAttribute("href")),
    ).toEqual(["#/white", "#/orange"]);
  });

  it("shows problems with groups.yaml", () => {
    const screen = show(
      { screen: "home" },
      { ...data, errors: ["groups.yaml: groups.0.name is missing"] },
    );
    expect(texts(screen, ".errors li")).toEqual([
      "groups.yaml: groups.0.name is missing",
    ]);
  });
});

describe("group screen", () => {
  const white = () => show({ screen: "group", groupId: "white" });

  it("sorts sessions newest first, with a broken file last", () => {
    expect(texts(white(), ".session .title")).toEqual([
      "Newer",
      "Older",
      "broken.yaml",
    ]);
  });

  it("shows each session's date, distance and sections", () => {
    const screen = white();
    expect(texts(screen, ".session .meta")[0]).toBe("Tue 8 Dec 2026 · 1,400m");
    expect(texts(screen, ".session .sections")[0]).toBe("Warm Up, Main Set");
  });

  it("shows a broken file's errors and a link to fix it", () => {
    const screen = white();
    expect(texts(screen, ".broken .errors li")).toEqual([
      "Main Set, set 1: interval '4:5' is not mm:ss",
    ]);
    expect(screen.querySelector(".broken .fix")?.getAttribute("href")).toMatch(
      /\/resources\/sessions\/white\/broken\.yaml$/,
    );
  });

  it("links sessions to their screen and has a back button", () => {
    const screen = white();
    expect(screen.querySelector(".session a")?.getAttribute("href")).toBe(
      "#/white/newer",
    );
    expect(screen.querySelector(".back")?.getAttribute("href")).toBe("#/");
  });
});

describe("session screen", () => {
  it("opens the session in the runner, ready to start", () => {
    const screen = show({
      screen: "session",
      groupId: "white",
      sessionId: "newer",
    });
    expect(screen.querySelector("h1")?.textContent).toBe("Newer");
    expect(screen.querySelector(".runner .section-name")?.textContent).toBe(
      "Warm Up",
    );
    expect(screen.querySelector(".back")?.getAttribute("href")).toBe("#/white");
  });

  it("shows the group's list for a session that doesn't parse", () => {
    const screen = show({
      screen: "session",
      groupId: "white",
      sessionId: "broken",
    });
    expect(screen.querySelector("main")?.classList).toContain("group");
  });
});

describe("unknown links", () => {
  it.each([
    [{ screen: "group", groupId: "purple" }, 'no group called "purple"'],
    [
      { screen: "session", groupId: "white", sessionId: "gone" },
      'White squad has no session called "gone"',
    ],
  ] as const)("%j says it isn't there", (route, message) => {
    const screen = show(route);
    expect(screen.querySelector("h1")?.textContent).toBe("Not found");
    expect(screen.textContent).toContain(message);
  });
});

describe("App", () => {
  async function goTo(hash: string) {
    await act(async () => {
      window.location.hash = hash;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it("shows the screen in the hash when it starts, so a refresh stays put", () => {
    window.location.hash = "#/orange";
    const { container } = render(<App data={data} />);
    expect(container.querySelector("h1")?.textContent).toBe("Orange squad");
  });

  it("follows the hash as it changes", async () => {
    const { container } = render(<App data={data} />);
    const heading = () => container.querySelector("h1")?.textContent;
    await goTo("#/");
    expect(heading()).toBe("Swim Session Manager");
    await goTo("#/white");
    expect(heading()).toBe("White squad");
    await goTo("#/white/older");
    expect(heading()).toBe("Older");
  });
});

describe("formatting", () => {
  it("writes dates the same in every time zone", () => {
    expect(formatDate("2026-12-04")).toBe("Fri 4 Dec 2026");
  });

  it("uses yards for a yards pool", () => {
    expect(formatDistance(1850, "25m")).toBe("1,850m");
    expect(formatDistance(1850, "25y")).toBe("1,850yd");
    expect(formatDistance(500)).toBe("500m");
  });
});
