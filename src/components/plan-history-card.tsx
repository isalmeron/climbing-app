import { Badge, Card, Divider, Group, Progress, Stack, Text } from "@mantine/core";
import type { PlanBlock } from "@/db/schema";
import { adherenceRate, expectedSessions, isWeekComplete, logKey, type PlanWeek, planWeeks } from "@/lib/assignment";
import { completionDateLabel } from "@/lib/progress";

const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" });

type HistorySession = {
  id: string;
  blockId: string;
  position: number;
  name: string | null;
  archivedAt: Date | null;
};

/**
 * One archived assignment of an athlete's history: plan name, date range,
 * per-week sessions and adherence. `blocks`, `sessions`, `loggedWeeks` and
 * `doneAt` are shared batches covering several plans; the card filters to
 * `planId` and only renders that plan's weeks.
 */
export function PlanHistoryCard({
  planId,
  planName,
  startedAt,
  archivedAt,
  blocks,
  sessions,
  loggedWeeks,
  doneAt,
}: {
  planId: string;
  planName: string;
  startedAt: Date;
  archivedAt: Date | null;
  blocks: PlanBlock[];
  sessions: HistorySession[];
  loggedWeeks: Record<string, number[]>;
  doneAt: Map<string, Date>;
}) {
  const planBlocks = blocks.filter((block) => block.planId === planId);
  const planBlockIds = new Set(planBlocks.map((block) => block.id));
  const planSessions = sessions.filter((session) => planBlockIds.has(session.blockId));
  const weeks = planWeeks(planBlocks, loggedWeeks);
  const isLogged = (session: HistorySession, week: PlanWeek<PlanBlock>) =>
    doneAt.has(logKey(session.id, week.block.id, week.weekNumber));
  const totals = weeks.reduce(
    (acc, week) => {
      const expected = expectedSessions(week, planSessions);
      acc.total += expected.length;
      acc.completed += expected.filter((session) => isLogged(session, week)).length;
      return acc;
    },
    { total: 0, completed: 0 },
  );
  const overallRate = adherenceRate(totals.total, totals.completed);

  return (
    <Card withBorder radius="md" padding="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Text fw={600}>{planName}</Text>
          <Badge variant="light" color={isWeekComplete(totals.total, totals.completed) ? "green" : "orange"}>
            {overallRate}% de adherencia
          </Badge>
        </Group>
        <Text size="sm" c="dimmed">
          del {dateFormat.format(startedAt)} al {dateFormat.format(archivedAt ?? startedAt)}
        </Text>
        <Progress value={overallRate} size="sm" />

        {weeks.length === 0 ? (
          <Text size="sm" c="dimmed">
            Sin semanas.
          </Text>
        ) : (
          weeks.map((week, index) => {
            const weekSessions = planSessions.filter((session) => session.blockId === week.block.id);
            const expected = expectedSessions(week, weekSessions);
            const completedInWeek = expected.filter((session) => isLogged(session, week)).length;
            const rate = adherenceRate(expected.length, completedInWeek);
            const complete = isWeekComplete(expected.length, completedInWeek);

            return (
              <Stack
                key={`${week.block.id}:${week.weekNumber}`}
                gap="xs"
                opacity={week.block.archivedAt || week.hidden ? 0.6 : 1}
              >
                {index > 0 ? <Divider /> : null}
                <Group justify="space-between">
                  <Stack gap={0}>
                    <Text fw={500} size="sm">
                      Semana {week.globalWeek ?? week.weekNumber}
                    </Text>
                    {week.block.name ? (
                      <Text size="xs" c="dimmed">
                        {week.block.name}
                      </Text>
                    ) : null}
                  </Stack>
                  <Group gap="xs">
                    {week.block.archivedAt || week.hidden ? (
                      <Badge variant="light" color="gray">
                        Archivado
                      </Badge>
                    ) : null}
                    {complete ? (
                      <Badge variant="light" color="green">
                        Semana completa
                      </Badge>
                    ) : null}
                    <Badge variant="light" color={complete ? "green" : "orange"}>
                      {rate}% de adherencia
                    </Badge>
                  </Group>
                </Group>
                {weekSessions.length === 0 ? (
                  <Text size="sm" c="dimmed">
                    Sin sesiones.
                  </Text>
                ) : (
                  <Stack gap="xs">
                    {weekSessions.map((session) => {
                      const completedAt = doneAt.get(logKey(session.id, week.block.id, week.weekNumber));
                      return (
                        <Group key={session.id} justify="space-between">
                          <Text size="sm" c={session.archivedAt ? "dimmed" : undefined}>
                            {session.name ?? `Sesión ${session.position}`}
                          </Text>
                          <Badge variant="light" color={completedAt ? "teal" : "gray"}>
                            {completedAt
                              ? `Completada · ${completionDateLabel(completedAt)}`
                              : session.archivedAt
                                ? "Archivada"
                                : "Pendiente"}
                          </Badge>
                        </Group>
                      );
                    })}
                  </Stack>
                )}
              </Stack>
            );
          })
        )}
      </Stack>
    </Card>
  );
}
