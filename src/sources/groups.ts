/**
 * Reads resources/groups.yaml, which gives groups their display names, their
 * order on the home screen and (from step 11) their Notion databases.
 *
 * A broken groups.yaml doesn't stop the app: its errors are returned with an
 * empty list, and every folder still shows as a group named after itself.
 */
import { parse } from "yaml";
import { z } from "zod";
import type { GroupsConfig } from "./types";

const groupsSchema = z.strictObject({
  groups: z.array(
    z.strictObject({
      id: z.string().min(1),
      name: z.string().min(1),
      notion: z.string().optional(),
    }),
  ),
});

export function parseGroupsConfig(text: string | undefined): GroupsConfig {
  if (text === undefined) return { groups: [], errors: [] };
  let data: unknown;
  try {
    data = parse(text);
  } catch (error) {
    return { groups: [], errors: [`groups.yaml: ${firstLine(error)}`] };
  }
  const checked = groupsSchema.safeParse(data);
  if (!checked.success) {
    return {
      groups: [],
      errors: checked.error.issues.map(
        (issue) =>
          `groups.yaml: ${issue.path.join(".") || "file"} ${issue.message}`,
      ),
    };
  }
  return {
    groups: checked.data.groups.map(({ id, name, notion }) => ({
      id,
      name,
      ...(notion !== undefined && { notion }),
    })),
    errors: [],
  };
}

function firstLine(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split("\n")[0] ?? message;
}
