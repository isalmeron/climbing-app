"use client";

import { Button, Group, Modal, ModalBody, ModalTitle, Stack, Text } from "@mantine/core";

export function ArchiveConfirmModal({
  title,
  opened,
  loading,
  onClose,
  onConfirm,
}: {
  title: string;
  opened: boolean;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal opened={opened} onClose={onClose} centered withCloseButton>
      <ModalBody>
        <Stack gap="sm">
          <ModalTitle fw={600}>{title}</ModalTitle>
          <Text size="sm">
            El bloque o la sesión se archivará. Las sesiones que los deportistas ya han registrado se conservan.
          </Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="subtle" size="compact-sm" color="gray" disabled={loading} onClick={onClose}>
              Cancelar
            </Button>
            <Button color="red" size="compact-sm" loading={loading} onClick={onConfirm}>
              Archivar
            </Button>
          </Group>
        </Stack>
      </ModalBody>
    </Modal>
  );
}
