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

export type WeekItem = {
  id: string;
  position: number;
  name: string | null;
  sessions: SessionItem[];
};

export type ExerciseOption = {
  id: string;
  name: string;
};
