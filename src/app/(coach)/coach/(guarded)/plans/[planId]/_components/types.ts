export type SessionExerciseItem = {
  id: string;
  exerciseName: string;
  reps: number | null;
  sets: number | null;
  notes: string | null;
};

export type SessionItem = {
  id: string;
  position: number;
  name: string | null;
  exercises: SessionExerciseItem[];
};

export type BlockItem = {
  id: string;
  position: number;
  name: string | null;
  repetitionCount: number;
  /** 1-based global week range of the block within the plan. */
  weekStart: number;
  weekEnd: number;
  sessions: SessionItem[];
};

export type ExerciseOption = {
  id: string;
  name: string;
};
