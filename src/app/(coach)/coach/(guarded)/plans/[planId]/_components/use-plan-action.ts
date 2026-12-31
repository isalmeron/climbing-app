"use client";

import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Runs a plan action, refreshes the server components and reports failures once. */
export function usePlanAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, onSuccess?: () => void): Promise<boolean> {
    setBusy(true);
    try {
      await action();
      onSuccess?.();
      router.refresh();
      return true;
    } catch (cause) {
      notifications.show({
        color: "red",
        title: "Error",
        message: cause instanceof Error ? cause.message : "No se pudo guardar",
      });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, run };
}
