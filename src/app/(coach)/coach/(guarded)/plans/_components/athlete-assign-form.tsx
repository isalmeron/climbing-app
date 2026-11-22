"use client";

import { Anchor, Button, Group, Select } from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { assignPlan } from "@/actions/athletes";

export function AthleteAssignForm({
  athleteId,
  plans,
  currentPlanId,
  mountNotifications,
}: {
  athleteId: string;
  plans: { id: string; name: string }[];
  currentPlanId: string | null;
  /** The dashboard renders one instance per athlete row; only the first may mount <Notifications />. */
  mountNotifications: boolean;
}) {
  const router = useRouter();
  const [planId, setPlanId] = useState<string | null>(currentPlanId);
  const [busy, setBusy] = useState(false);

  const hasPlans = plans.length > 0;

  async function handleAssign() {
    if (!planId) return;
    setBusy(true);
    try {
      await assignPlan(athleteId, planId);
      router.refresh();
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Group gap="xs" align="center" wrap="nowrap">
      {mountNotifications ? <Notifications /> : null}
      <Select
        flex={1}
        size="sm"
        aria-label="Plan asignado"
        placeholder="Elige un plan"
        data={plans.map((plan) => ({ value: plan.id, label: plan.name }))}
        value={hasPlans ? planId : null}
        onChange={setPlanId}
        disabled={!hasPlans || busy}
      />
      {hasPlans ? (
        <Button
          size="sm"
          loading={busy}
          disabled={!planId || planId === currentPlanId}
          onClick={() => void handleAssign()}
        >
          Asignar
        </Button>
      ) : (
        <Anchor size="sm" c="dimmed" component={Link} href="/coach/plans">
          Crea un plan primero
        </Anchor>
      )}
    </Group>
  );
}
