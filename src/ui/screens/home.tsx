/** The home screen: one large button per group. */
import type { Group } from "../../sources/types";
import { routeHash } from "../router";
import type { HomeScreenProps } from "../types";
import { ErrorList } from "./shared";

export const APP_TITLE = "Swim Session Manager";

/** The groups, one large button each, with how many sessions they hold. */
export function HomeScreen({ groups, errors }: HomeScreenProps) {
  return (
    <main class="screen home">
      <h1>{APP_TITLE}</h1>
      {errors.length > 0 && <ErrorList errors={errors} />}
      {groups.length === 0 ? (
        <p class="empty">No groups yet.</p>
      ) : (
        <nav class="groups">
          {groups.map((group) => (
            <a
              key={group.id}
              class="group"
              href={routeHash({ screen: "group", groupId: group.id })}
            >
              <span class="name">{group.name}</span>
              <span class="count">{sessionCount(group)}</span>
            </a>
          ))}
        </nav>
      )}
    </main>
  );
}

function sessionCount(group: Group): string {
  const count = group.sessions.length;
  return count === 1 ? "1 session" : `${count} sessions`;
}
