import { describe, expect, it } from "vitest";
import groupsText from "../../resources/groups.yaml?raw";
import { fileEntries, REPOSITORY_URL } from "./files";
import { parseGroupsConfig } from "./groups";
import { buildGroups, loadGroups } from "./index";
import type { SessionEntry } from "./types";

function sessionFile(title: string, date?: string): string {
  return `title: ${title}
${date ? `session_date: "${date}"` : ""}
sections:
  - name: Main Set
    sets:
      - reps: 1
        distance: 100
        description: Easy
`;
}

const today = new Date(2026, 11, 12);

describe("groups.yaml", () => {
  it("the repository's copy parses", () => {
    expect(parseGroupsConfig(groupsText).errors).toEqual([]);
  });

  it("reads ids, names and Notion databases", () => {
    expect(
      parseGroupsConfig(`groups:
  - id: white
    name: White squad
    notion: 5d4c3b2a1f0e49d8c7b6a5f4e3d2c1b0
  - id: orange
    name: Orange squad`).groups,
    ).toEqual([
      {
        id: "white",
        name: "White squad",
        notion: "5d4c3b2a1f0e49d8c7b6a5f4e3d2c1b0",
      },
      { id: "orange", name: "Orange squad" },
    ]);
  });

  it("is optional", () => {
    expect(parseGroupsConfig(undefined)).toEqual({ groups: [], errors: [] });
  });

  it("reports a mistake instead of stopping the app", () => {
    const config = parseGroupsConfig("groups:\n  - id: white\n");
    expect(config.groups).toEqual([]);
    expect(config.errors).toHaveLength(1);
    expect(config.errors[0]).toMatch(/^groups\.yaml: groups\.0\.name/);
    expect(parseGroupsConfig("groups: [").errors[0]).toMatch(/^groups\.yaml:/);
  });
});

describe("fileEntries", () => {
  it("takes the group and id from the path, and links to GitHub", () => {
    const [entry] = fileEntries({
      "/resources/sessions/white/2026-12-04-race-pace.yaml": sessionFile(
        "Race pace",
        "2026-12-04",
      ),
    });
    expect(entry).toMatchObject({
      group: "white",
      id: "2026-12-04-race-pace",
      title: "Race pace",
      sessionDate: "2026-12-04",
      source: "file",
      link: `${REPOSITORY_URL}/resources/sessions/white/2026-12-04-race-pace.yaml`,
      result: { ok: true },
    });
  });

  it("keeps a file that doesn't parse, with its errors and its file name as the title", () => {
    const [entry] = fileEntries({
      "/resources/sessions/white/broken.yaml": "title: Broken\n",
    });
    expect(entry?.title).toBe("broken.yaml");
    expect(entry).not.toHaveProperty("sessionDate");
    expect(entry?.result.ok).toBe(false);
  });

  it("gives an undated session today's date", () => {
    const [entry] = fileEntries(
      { "/resources/sessions/white/easy.yaml": sessionFile("Easy") },
      today,
    );
    expect(entry?.sessionDate).toBe("2026-12-12");
  });
});

describe("buildGroups", () => {
  const entries = fileEntries({
    "/resources/sessions/white/a.yaml": sessionFile("Older", "2026-12-01"),
    "/resources/sessions/white/b.yaml": sessionFile("Newer", "2026-12-08"),
    "/resources/sessions/white/c.yaml": sessionFile("Also newer", "2026-12-08"),
    "/resources/sessions/white/d.yaml": "not: a session\n",
    "/resources/sessions/silver/e.yaml": sessionFile("Silver", "2026-12-02"),
    "/resources/sessions/blue/f.yaml": sessionFile("Blue", "2026-12-02"),
  });
  const config = [
    { id: "orange", name: "Orange squad" },
    { id: "white", name: "White squad" },
  ];
  const groups = buildGroups(config, entries);
  const titles = (id: string) =>
    groups
      .find((group) => group.id === id)
      ?.sessions.map((s: SessionEntry) => s.title);

  it("lists groups.yaml's groups in its order, then other folders alphabetically", () => {
    expect(groups.map((group) => [group.id, group.name])).toEqual([
      ["orange", "Orange squad"],
      ["white", "White squad"],
      ["blue", "blue"],
      ["silver", "silver"],
    ]);
  });

  it("shows a listed group with no sessions yet", () => {
    expect(titles("orange")).toEqual([]);
  });

  it("sorts sessions newest first, ties by title, broken files last", () => {
    expect(titles("white")).toEqual(["Also newer", "Newer", "Older", "d.yaml"]);
  });
});

describe("loadGroups", () => {
  it("finds the repository's sessions", () => {
    const { groups, errors } = loadGroups();
    expect(errors).toEqual([]);
    expect(groups[0]?.id).toBe("white");
    expect(groups[0]?.sessions.map((s) => s.id)).toContain(
      "2026-12-04-100-free-race-pace",
    );
  });
});
