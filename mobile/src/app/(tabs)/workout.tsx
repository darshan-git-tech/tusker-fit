import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, Muted, Screen, SectionTitle, Title } from "@/components/ui";
import { prettyDate, toDateStr, addDays } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { useAuth } from "@/providers/auth";

type SetRow = { exercise: string; set_no: number; reps: number | null; weight_kg: number | null };
type Workout = {
  id: string;
  title: string | null;
  performed_on: string;
  duration_min: number | null;
  intensity: number | null;
  note: string | null;
  workout_sets: SetRow[];
};

function summarize(sets: SetRow[]) {
  const byExercise = new Map<string, SetRow[]>();
  [...sets]
    .sort((a, b) => a.set_no - b.set_no)
    .forEach((s) => byExercise.set(s.exercise, [...(byExercise.get(s.exercise) ?? []), s]));
  return [...byExercise.entries()].map(([exercise, rows]) => ({
    exercise,
    detail: rows
      .map((r) => {
        const reps = r.reps ?? "–";
        return r.weight_kg ? `${reps}×${Number(r.weight_kg)}kg` : `${reps} reps`;
      })
      .join(", "),
  }));
}

export default function WorkoutTab() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [items, setItems] = useState<Workout[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from("workouts")
      .select(
        "id, title, performed_on, duration_min, intensity, note, workout_sets(exercise, set_no, reps, weight_kg)",
      )
      .eq("member_id", userId)
      .order("performed_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30);
    setItems((data as Workout[]) ?? []);
    setLoaded(true);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function confirmDelete(w: Workout) {
    Alert.alert("Delete workout?", w.title || prettyDate(w.performed_on), [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("workouts").delete().eq("id", w.id);
          if (error) Alert.alert("Could not delete", error.message);
          else setItems((cur) => cur.filter((x) => x.id !== w.id));
        },
      },
    ]);
  }

  const weekStart = addDays(toDateStr(), -6);
  const thisWeek = items.filter((w) => w.performed_on >= weekStart).length;

  return (
    <Screen>
      <Title>Workout log</Title>
      <Card>
        <Text style={styles.big}>{thisWeek}</Text>
        <Muted>workouts in the last 7 days</Muted>
      </Card>
      <Button title="Log a workout" onPress={() => router.push("/new-workout")} />

      <SectionTitle>History</SectionTitle>
      {loaded && items.length === 0 && <Muted>No workouts logged yet.</Muted>}
      {items.map((w) => (
        <Pressable key={w.id} onLongPress={() => confirmDelete(w)}>
          <Card>
            <View style={styles.head}>
              <Text style={styles.name}>{w.title || "Workout"}</Text>
              <Text style={styles.date}>{prettyDate(w.performed_on)}</Text>
            </View>
            <Muted>
              {[
                w.duration_min ? `${w.duration_min} min` : null,
                w.intensity ? `Intensity ${w.intensity}/10` : null,
              ]
                .filter(Boolean)
                .join(" · ") || " "}
            </Muted>
            {summarize(w.workout_sets).map((s) => (
              <View key={s.exercise} style={{ marginTop: 4 }}>
                <Text style={styles.exercise}>{s.exercise}</Text>
                <Muted>{s.detail}</Muted>
              </View>
            ))}
            {w.note ? <Muted>“{w.note}”</Muted> : null}
            <Pressable onPress={() => confirmDelete(w)} hitSlop={8}>
              <Text style={styles.delete}>Delete</Text>
            </Pressable>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.primary, fontSize: 34, fontWeight: "800" },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { color: colors.text, fontSize: 17, fontWeight: "700", flex: 1 },
  date: { color: colors.muted },
  exercise: { color: colors.text, fontWeight: "600" },
  delete: { color: colors.danger, marginTop: 6, fontWeight: "600" },
});
