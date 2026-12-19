import { useEffect, useState } from "react";
import { ExternalLink, Pause, Play } from "lucide-react";

const BASE_IMG = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";

const EXERCISE_MEDIA: { match: RegExp; folder: string; cue: string; muscle: string }[] = [
  { match: /incline.*push/i, folder: "Incline_Push-Up", cue: "Hands elevated on bench/wall, body straight", muscle: "Upper Chest" },
  { match: /decline.*push/i, folder: "Decline_Push-Up", cue: "Feet elevated, lower chest toward floor", muscle: "Upper Chest & Shoulders" },
  { match: /wide.*push/i, folder: "Push-Up_Wide", cue: "Hands wider than shoulders, flare elbows slightly", muscle: "Outer Chest" },
  { match: /diamond|close.?grip.*push/i, folder: "Close-Grip_Push-Up_off_of_a_Dumbbell", cue: "Hands close under chest, elbows tucked", muscle: "Triceps & Inner Chest" },
  { match: /archer.*push/i, folder: "Clock_Push-Up", cue: "Shift weight to one arm, keep other arm straight", muscle: "Chest & Triceps" },
  { match: /pike.*push/i, folder: "Decline_Push-Up", cue: "Hips high in an inverted V, lower head toward hands", muscle: "Shoulders" },
  { match: /push.?up/i, folder: "Pushups", cue: "Core tight, chest near floor, press up smoothly", muscle: "Chest · Shoulders · Triceps" },
  { match: /dip/i, folder: "Bench_Dips", cue: "Lower hips along bench edge, press through palms", muscle: "Triceps" },
  { match: /shoulder tap/i, folder: "Push_Up_to_Side_Plank", cue: "Keep hips square, tap opposite shoulder slowly", muscle: "Core & Shoulders" },
  { match: /negative pull|band.*pull/i, folder: "Band_Assisted_Pull-Up", cue: "Control the 4-second descent, full arm extension", muscle: "Lats & Biceps" },
  { match: /pull.?up|chin.?up/i, folder: "Pullups", cue: "Full hang at bottom, pull chin over bar", muscle: "Back & Biceps" },
  { match: /inverted row|doorframe row|table row/i, folder: "Inverted_Row", cue: "Body rigid, pull chest to bar/edge, squeeze back", muscle: "Mid Back" },
  { match: /superman/i, folder: "Superman", cue: "Lift chest and thighs together, pause 2s at top", muscle: "Lower Back & Glutes" },
  { match: /face pull/i, folder: "Cable_Incline_Pushdown", cue: "Pull toward eye level, elbows high and wide", muscle: "Rear Delts" },
  { match: /curl/i, folder: "Alternate_Hammer_Curl", cue: "Pin elbows at sides, curl without swinging", muscle: "Biceps" },
  { match: /bulgarian|split squat/i, folder: "Barbell_Lunge", cue: "Rear foot elevated, drop back knee straight down", muscle: "Quads & Glutes" },
  { match: /lunge/i, folder: "Barbell_Walking_Lunge", cue: "Front knee at 90°, torso upright, drive through heel", muscle: "Quads & Glutes" },
  { match: /squat/i, folder: "Barbell_Full_Squat", cue: "Chest tall, knees track over toes, sit deep", muscle: "Quads & Glutes" },
  { match: /bridge|hip thrust/i, folder: "Butt_Lift_Bridge", cue: "Drive through heels, squeeze glutes at top", muscle: "Glutes & Hamstrings" },
  { match: /calf/i, folder: "Calf_Raise_On_A_Dumbbell", cue: "Pause 1s at peak contraction, lower slowly", muscle: "Calves" },
  { match: /plank/i, folder: "Plank", cue: "Straight line head-to-heels, brace abs tight", muscle: "Core" },
  { match: /mountain climber/i, folder: "Mountain_Climbers", cue: "Hips level, drive knees rapidly toward chest", muscle: "Core & Cardio" },
  { match: /russian twist/i, folder: "Russian_Twist", cue: "Rotate torso side to side with controlled core", muscle: "Obliques" },
  { match: /leg raise/i, folder: "Flat_Bench_Lying_Leg_Raise", cue: "Press lower back into floor, lower legs slowly", muscle: "Lower Abs" },
  { match: /crunch|v-up|sit.?up/i, folder: "Ab_Crunch_Machine", cue: "Exhale as you curl ribs toward pelvis", muscle: "Abs" },
  { match: /bench press/i, folder: "Barbell_Bench_Press_-_Medium_Grip", cue: "Retract shoulder blades, lower to mid-chest", muscle: "Chest" },
  { match: /deadlift/i, folder: "Barbell_Deadlift", cue: "Flat back, bar close to shins, lock hips at top", muscle: "Back · Glutes · Hamstrings" },
];

export function ExerciseAnimation({ name, height = 88 }: { name: string; height?: number }) {
  const [frame, setFrame] = useState<0 | 1>(0);
  const [playing, setPlaying] = useState(true);
  const [imgErr, setImgErr] = useState(false);

  const match = EXERCISE_MEDIA.find((m) => m.match.test(name));

  useEffect(() => {
    setImgErr(false);
    setFrame(0);
  }, [name]);

  useEffect(() => {
    if (!playing || !match || imgErr) return;
    const id = setInterval(() => setFrame((f) => (f === 0 ? 1 : 0)), 1100);
    return () => clearInterval(id);
  }, [playing, match, imgErr]);

  const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${name} proper form`)}`;

  return (
    <div
      style={{
        background: "var(--fb-card-soft)",
        border: "1px solid var(--fb-border)",
        borderRadius: 12,
        padding: 10,
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      {match && !imgErr ? (
        <div style={{ position: "relative", width: Math.round(height * 1.35), height, borderRadius: 10, overflow: "hidden", background: "#fff", flexShrink: 0, border: "1px solid var(--fb-border)" }}>
          <img
            src={`${BASE_IMG}${match.folder}/${frame}.jpg`}
            alt={`${name} step ${frame + 1}`}
            onError={() => setImgErr(true)}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 4,
              left: 4,
              background: "rgba(0,0,0,0.68)",
              color: "#fff",
              fontSize: 9.5,
              fontWeight: 700,
              padding: "2px 6px",
              borderRadius: 6,
            }}
          >
            {frame === 0 ? "Start" : "End"}
          </div>
          <button
            type="button"
            aria-label={playing ? "Pause form" : "Play form"}
            onClick={() => setPlaying((p) => !p)}
            style={{
              position: "absolute",
              bottom: 4,
              right: 4,
              width: 22,
              height: 22,
              borderRadius: 99,
              border: "none",
              background: "rgba(0,0,0,0.68)",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            {playing ? <Pause size={10} /> : <Play size={10} />}
          </button>
        </div>
      ) : null}

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10.5, fontWeight: 800, color: "var(--fb-primary)", letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 2 }}>
          {match ? match.muscle : "Form Guide"}
        </div>
        <div style={{ fontSize: 12, fontWeight: 600, color: "var(--fb-text-2)", lineHeight: 1.4, marginBottom: 6 }}>
          {match ? match.cue : "Keep movement controlled with full range of motion."}
        </div>
        <a
          href={ytUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            fontSize: 11.5,
            fontWeight: 700,
            color: "var(--fb-secondary)",
            textDecoration: "none",
          }}
        >
          Watch video tutorial <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );
}
