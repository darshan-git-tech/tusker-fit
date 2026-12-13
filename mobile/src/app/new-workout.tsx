import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { Button, Card, Chip, Input, Muted, Screen, SectionTitle, Title } from "@/components/ui";
import { parseNum, toDateStr } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { useAuth } from "@/providers/auth";

type SetInput = { reps: string; weight: string };
type Exercise = { key: number; name: string; sets: SetInput[] };

const COMMON = [
  "Bench Press",
  "Squat",
  "Deadlift",
  "Overhead Press",
  "Barbell Row",
  "Pull Up",
  "Lat Pulldown",
  "Bicep Curl",
  "Tricep Pushdown",
  "Leg Press",
  "Treadmill",
];

let nextKey = 1;
const newExercise = (name = ""): Exercise => ({
  key: nextKey++,
  name,
  sets: [{ reps: "", weight: "" }],
});

export default function NewWorkout() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("");
  const [intensity, setIntensity] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [exercises, setExercises] = useState<Exercise[]>([newExercise()]);
  const [busy, setBusy] = useState(false);

  function update(key: number, fn: (e: Exercise) => Exercise) {
    setExercises((cur) => cur.map((e) => (e.key === key ? fn(e) : e)));
  }

  function addSet(key: number) {
    update(key, (e) => {
      const last = e.sets[e.sets.length - 1];
      return { ...e, sets: [...e.sets, { ...last }] };
    });
  }

  async function save() {
    if (!userId) return;
    const valid = exercises
      .map((e) => ({
        name: e.name.trim(),
        sets: e.sets.filter((s) => parseNum(s.reps) > 0 || parseNum(s.weight) > 0),
      }))
      .filter((e) => e.name && e.sets.length > 0);

    if (valid.length === 0 && !title.trim()) {
      Alert.alert("Nothing to save", "Add an exercise with at least one set, or give the workout a title.");
      return;
    }

    setBusy(true);
    const { data: workout, error } = await supabase
      .from("workouts")
      .insert({
        member_id: userId,
        title: title.trim() || null,
        performed_on: toDateStr(),
        duration_min: parseNum(duration) > 0 ? Math.round(parseNum(duration)) : null,
        intensity,
        note: note.trim() || null,
      })
      .select("id")
      .single();

    if (error || !workout) {
      setBusy(false);
      Alert.alert("Could not save", error?.message ?? "Unknown error");
      return;
    }

    const rows = valid.flatMap((e) =>
      e.sets.map((s, i) => ({
        workout_id: workout.id,
        exercise: e.name,
        set_no: i + 1,
        reps: parseNum(s.reps) > 0 ? Math.round(parseNum(s.reps)) : null,
        weight_kg: parseNum(s.weight) > 0 ? parseNum(s.weight) : null,
      })),
    );

    if (rows.length > 0) {
      const { error: setsError } = await supabase.from("workout_sets").insert(rows);
      if (setsError) {
        // do not leave a half-saved workout behind
        await supabase.from("workouts").delete().eq("id", workout.id);
        setBusy(false);
        Alert.alert("Could not save sets", setsError.message);
        return;
      }
    }
    setBusy(false);
    router.back();
  }

  return (
    <Screen>
      <Title>Log workout</Title>
      <Input label="Title (e.g. Push day)" value={title} onChangeText={setTitle} autoCapitalize="words" />

      {exercises.map((e, idx) => {
        const q = e.name.trim().toLowerCase();
        const suggestions = COMMON.filter(
          (c) => c.toLowerCase() !== q && (!q || c.toLowerCase().includes(q)),
        ).slice(0, 5);
        return (
          <Card key={e.key}>
            <View style={styles.exHead}>
              <Text style={styles.exTitle}>Exercise {idx + 1}</Text>
              {exercises.length > 1 && (
                <Pressable
                  onPress={() => setExercises((cur) => cur.filter((x) => x.key !== e.key))}
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              )}
            </View>
            <Input
              label="Name"
              value={e.name}
              onChangeText={(v) => update(e.key, (x) => ({ ...x, name: v }))}
              autoCapitalize="words"
            />
            {suggestions.length > 0 && (
              <View style={styles.chips}>
                {suggestions.map((s) => (
                  <Chip key={s} label={s} onPress={() => update(e.key, (x) => ({ ...x, name: s }))} />
                ))}
              </View>
            )}

            {e.sets.map((s, i) => (
              <View key={i} style={styles.setRow}>
                <Text style={styles.setNo}>{i + 1}</Text>
                <TextInput
                  style={styles.setInput}
                  placeholder="Reps"
                  placeholderTextColor={colors.muted}
                  keyboardType="number-pad"
                  value={s.reps}
                  onChangeText={(v) =>
                    update(e.key, (x) => ({
                      ...x,
                      sets: x.sets.map((r, j) => (j === i ? { ...r, reps: v } : r)),
                    }))
                  }
                />
                <TextInput
                  style={styles.setInput}
                  placeholder="Weight (kg)"
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  value={s.weight}
                  onChangeText={(v) =>
                    update(e.key, (x) => ({
                      ...x,
                      sets: x.sets.map((r, j) => (j === i ? { ...r, weight: v } : r)),
                    }))
                  }
                />
                <Pressable
                  disabled={e.sets.length === 1}
                  onPress={() =>
                    update(e.key, (x) => ({ ...x, sets: x.sets.filter((_, j) => j !== i) }))
                  }
                  hitSlop={8}
                >
                  <Ionicons
                    name="close-circle"
                    size={22}
                    color={e.sets.length === 1 ? colors.border : colors.muted}
                  />
                </Pressable>
              </View>
            ))}
            <Button title="+ Add set" variant="ghost" onPress={() => addSet(e.key)} />
          </Card>
        );
      })}

      <Button
        title="+ Add exercise"
        variant="ghost"
        onPress={() => setExercises((cur) => [...cur, newExercise()])}
      />

      <SectionTitle>Session</SectionTitle>
      <Input label="Duration (minutes)" value={duration} onChangeText={setDuration} keyboardType="number-pad" />
      <Muted>Intensity (1 easy – 10 maximum)</Muted>
      <View style={styles.chips}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <Chip
            key={n}
            label={String(n)}
            selected={intensity === n}
            onPress={() => setIntensity(intensity === n ? null : n)}
          />
        ))}
      </View>
      <Input label="Note" value={note} onChangeText={setNote} multiline autoCapitalize="sentences" />

      <Button title="Save workout" onPress={save} loading={busy} />
      <Button title="Cancel" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  exHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  exTitle: { color: colors.text, fontWeight: "700", fontSize: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  setRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  setNo: { color: colors.muted, width: 18, textAlign: "center" },
  setInput: {
    flex: 1,
    backgroundColor: colors.bg,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
});
