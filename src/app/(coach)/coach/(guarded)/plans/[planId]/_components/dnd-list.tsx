"use client";

import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { useSortable } from "@dnd-kit/sortable";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { CSSProperties, ReactNode } from "react";

type DndListProps = {
  /** Item ids in their current order; each child must register itself with `useSortable` using its id. */
  ids: string[];
  itemLabel: (id: string) => string;
  onReorder: (orderedIds: string[]) => void;
  children: ReactNode;
};

/** A vertical sortable list; reports the full new order so the caller can persist it. */
export function DndList({ ids, itemLabel, onReorder, children }: DndListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(ids, from, to));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      accessibility={spanishAccessibility(itemLabel)}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** Dnd-kit's transform and transition for a sortable item; the dragged one is lifted above its siblings. */
export function sortableStyle({
  transform,
  transition,
  isDragging,
}: Pick<ReturnType<typeof useSortable>, "transform" | "transition" | "isDragging">): CSSProperties {
  return {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
    position: "relative",
    zIndex: isDragging ? 1 : undefined,
  };
}

function spanishAccessibility(itemLabel: (id: string) => string) {
  const name = (id: number | string) => itemLabel(String(id));
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Reordenando ${name(active.id)}`,
    onDragOver: ({ over }) => (over ? `Sobre ${name(over.id)}` : undefined),
    onDragEnd: ({ active, over }) => (over && active.id !== over.id ? `${name(active.id)} movido` : undefined),
    onDragCancel: ({ active }) => `Reordenación de ${name(active.id)} cancelada`,
  };
  const screenReaderInstructions = {
    draggable:
      "Pulsa Intro o Espacio para coger un elemento, muévelo con las flechas y vuelve a pulsar Intro o Espacio para soltarlo. Esc cancela.",
  };
  return { announcements, screenReaderInstructions };
}
