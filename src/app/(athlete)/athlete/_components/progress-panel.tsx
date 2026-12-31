import { Card, Group, Stack, Text, Title } from "@mantine/core";
import type { WeekBucket } from "@/lib/progress";

export type ProgressPanelProps = {
  /** False renders the empty state; a plan with zero logs is not zero progress. */
  hasLogs: boolean;
  totalSessions: number;
  completedSessions: number;
  last7: number;
  last30: number;
  streak: number;
  buckets: WeekBucket[];
};

/** Gray when empty, deeper teal as the week fills up. */
function squareColor(count: number): string {
  return count === 0 ? "var(--mantine-color-gray-3)" : `var(--mantine-color-teal-${Math.min(2 + count * 2, 8)})`;
}

/** WeekBucket.start is that Monday at 00:00 UTC; label from it, end = start + 6 days. */
const rangeFormat = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", timeZone: "UTC" });

function bucketTooltip(bucket: WeekBucket): string {
  const end = new Date(bucket.start.getTime() + 6 * 24 * 60 * 60 * 1000);
  const range = `${rangeFormat.format(bucket.start)} – ${rangeFormat.format(end)}`;
  return bucket.count === 0
    ? `${range}: sin sesiones`
    : `${range}: ${bucket.count} ${bucket.count === 1 ? "sesión" : "sesiones"}`;
}

export function ProgressPanel({
  hasLogs,
  totalSessions,
  completedSessions,
  last7,
  last30,
  streak,
  buckets,
}: ProgressPanelProps) {
  return (
    <Card withBorder radius="md" padding="md">
      <Stack gap="xs">
        <Title order={2} size="h3">
          Progreso
        </Title>
        {hasLogs ? (
          <>
            <Text size="sm">
              {completedSessions} de {totalSessions} sesiones del plan
            </Text>
            <Text size="sm" c="dimmed">
              Últimos 7 días: {last7} · Últimos 30 días: {last30}
            </Text>
            <Text size="sm" c="dimmed">
              {streak > 0 ? `Racha: ${streak} ${streak === 1 ? "semana" : "semanas"}` : "Sin racha activa"}
            </Text>
            <Group gap={4}>
              {buckets.map((bucket) => (
                <div
                  key={bucket.start.toISOString()}
                  title={bucketTooltip(bucket)}
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 3,
                    backgroundColor: squareColor(bucket.count),
                  }}
                />
              ))}
            </Group>
          </>
        ) : (
          <Text size="sm" c="dimmed">
            Aún no hay sesiones registradas
          </Text>
        )}
      </Stack>
    </Card>
  );
}
