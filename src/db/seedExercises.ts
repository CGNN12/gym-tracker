import type { Equipment, Exercise, MuscleGroup, Tracking } from './types'

type Seed = Omit<Exercise, 'id' | 'isCustom'>

const COMPOUND_REST = 150
const ISOLATION_REST = 90
const ABS_REST = 60

function group(
  muscleGroup: MuscleGroup,
  restSec: number,
  items: [name: string, equipment: Equipment, tracking?: Tracking][],
): Seed[] {
  return items.map(([name, equipment, tracking]) => ({
    name,
    equipment,
    muscleGroup,
    defaultRestSec: restSec,
    ...(tracking === 'time' ? { tracking } : {}),
  }))
}

export const SEED_EXERCISES: Seed[] = [
  ...group('Chest', COMPOUND_REST, [
    ['Bench Press', 'Barbell'],
    ['Incline Bench Press', 'Barbell'],
    ['Decline Bench Press', 'Barbell'],
    ['Dumbbell Bench Press', 'Dumbbell'],
    ['Incline Dumbbell Press', 'Dumbbell'],
    ['Smith Machine Incline Press', 'Smith Machine'],
    ['Chest Press Machine', 'Machine'],
    ['Dips (Chest)', 'Bodyweight'],
    ['Push-Up', 'Bodyweight'],
  ]),
  ...group('Chest', ISOLATION_REST, [
    ['Dumbbell Fly', 'Dumbbell'],
    ['Incline Dumbbell Fly', 'Dumbbell'],
    ['Cable Crossover', 'Cable'],
    ['Low-to-High Cable Fly', 'Cable'],
    ['Pec Deck', 'Machine'],
  ]),
  ...group('Back', COMPOUND_REST, [
    ['Deadlift', 'Barbell'],
    ['Barbell Row', 'Barbell'],
    ['Pendlay Row', 'Barbell'],
    ['T-Bar Row', 'Barbell'],
    ['One-Arm Dumbbell Row', 'Dumbbell'],
    ['Chest-Supported Row', 'Machine'],
    ['Seated Cable Row', 'Cable'],
    ['Lat Pulldown', 'Cable'],
    ['Close-Grip Lat Pulldown', 'Cable'],
    ['Pull-Up', 'Bodyweight'],
    ['Chin-Up', 'Bodyweight'],
    ['Rack Pull', 'Barbell'],
  ]),
  ...group('Back', ISOLATION_REST, [
    ['Straight-Arm Pulldown', 'Cable'],
    ['Dumbbell Pullover', 'Dumbbell'],
    ['Back Extension', 'Bodyweight'],
    ['Barbell Shrug', 'Barbell'],
    ['Dumbbell Shrug', 'Dumbbell'],
  ]),
  ...group('Shoulders', COMPOUND_REST, [
    ['Overhead Press', 'Barbell'],
    ['Seated Dumbbell Shoulder Press', 'Dumbbell'],
    ['Arnold Press', 'Dumbbell'],
    ['Shoulder Press Machine', 'Machine'],
    ['Smith Machine Shoulder Press', 'Smith Machine'],
  ]),
  ...group('Shoulders', ISOLATION_REST, [
    ['Dumbbell Lateral Raise', 'Dumbbell'],
    ['Cable Lateral Raise', 'Cable'],
    ['Lateral Raise Machine', 'Machine'],
    ['Dumbbell Front Raise', 'Dumbbell'],
    ['Rear Delt Fly', 'Dumbbell'],
    ['Reverse Pec Deck', 'Machine'],
    ['Face Pull', 'Cable'],
    ['Upright Row', 'Barbell'],
  ]),
  ...group('Biceps', ISOLATION_REST, [
    ['Barbell Curl', 'Barbell'],
    ['EZ Bar Curl', 'EZ Bar'],
    ['Dumbbell Curl', 'Dumbbell'],
    ['Hammer Curl', 'Dumbbell'],
    ['Incline Dumbbell Curl', 'Dumbbell'],
    ['Preacher Curl', 'EZ Bar'],
    ['Concentration Curl', 'Dumbbell'],
    ['Cable Curl', 'Cable'],
    ['Bayesian Cable Curl', 'Cable'],
    ['Spider Curl', 'Dumbbell'],
  ]),
  ...group('Triceps', ISOLATION_REST, [
    ['Close-Grip Bench Press', 'Barbell'],
    ['Skull Crusher', 'EZ Bar'],
    ['Triceps Pushdown (Rope)', 'Cable'],
    ['Triceps Pushdown (Bar)', 'Cable'],
    ['Overhead Cable Triceps Extension', 'Cable'],
    ['Overhead Dumbbell Triceps Extension', 'Dumbbell'],
    ['Dips (Triceps)', 'Bodyweight'],
    ['Dumbbell Kickback', 'Dumbbell'],
  ]),
  ...group('Forearms', ABS_REST, [
    ['Wrist Curl', 'Barbell'],
    ['Reverse Wrist Curl', 'Barbell'],
    ['Reverse Curl', 'EZ Bar'],
    ["Farmer's Walk", 'Dumbbell'],
  ]),
  ...group('Quads', COMPOUND_REST, [
    ['Back Squat', 'Barbell'],
    ['Front Squat', 'Barbell'],
    ['Hack Squat', 'Machine'],
    ['Leg Press', 'Machine'],
    ['Bulgarian Split Squat', 'Dumbbell'],
    ['Walking Lunge', 'Dumbbell'],
    ['Goblet Squat', 'Dumbbell'],
    ['Smith Machine Squat', 'Smith Machine'],
    ['Pendulum Squat', 'Machine'],
  ]),
  ...group('Quads', ISOLATION_REST, [['Leg Extension', 'Machine']]),
  ...group('Hamstrings', COMPOUND_REST, [
    ['Romanian Deadlift', 'Barbell'],
    ['Dumbbell Romanian Deadlift', 'Dumbbell'],
    ['Stiff-Leg Deadlift', 'Barbell'],
    ['Good Morning', 'Barbell'],
  ]),
  ...group('Hamstrings', ISOLATION_REST, [
    ['Lying Leg Curl', 'Machine'],
    ['Seated Leg Curl', 'Machine'],
    ['Nordic Curl', 'Bodyweight'],
  ]),
  ...group('Glutes', COMPOUND_REST, [
    ['Hip Thrust', 'Barbell'],
    ['Glute Bridge', 'Barbell'],
  ]),
  ...group('Glutes', ISOLATION_REST, [
    ['Cable Kickback', 'Cable'],
    ['Hip Abduction Machine', 'Machine'],
    ['Hip Adduction Machine', 'Machine'],
  ]),
  ...group('Calves', ISOLATION_REST, [
    ['Standing Calf Raise', 'Machine'],
    ['Seated Calf Raise', 'Machine'],
    ['Leg Press Calf Raise', 'Machine'],
    ['Smith Machine Calf Raise', 'Smith Machine'],
  ]),
  ...group('Abs', ABS_REST, [
    ['Crunch', 'Bodyweight'],
    ['Cable Crunch', 'Cable'],
    ['Hanging Leg Raise', 'Bodyweight'],
    ['Lying Leg Raise', 'Bodyweight'],
    ['Plank', 'Bodyweight', 'time'],
    ['Ab Wheel Rollout', 'Bodyweight'],
    ['Russian Twist', 'Bodyweight'],
    ['Decline Sit-Up', 'Bodyweight'],
    ['Pallof Press', 'Cable'],
  ]),
  ...group('Full Body', COMPOUND_REST, [
    ['Power Clean', 'Barbell'],
    ['Kettlebell Swing', 'Kettlebell'],
    ['Thruster', 'Barbell'],
    ['Sled Push', 'Machine'],
  ]),
]
