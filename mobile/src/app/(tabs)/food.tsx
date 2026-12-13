import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, Muted, Screen, SectionTitle, Title } from "@/components/ui";
import { addDays, prettyDate, round1, toDateStr } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { useAuth } from "@/providers/auth";

type FoodLog = {
  id: string;
  name: string;
  quantity: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  meal: "breakfast" | "lunch" | "snack" | "dinner";
};

const MEALS: { key: FoodLog["meal"]; label: string }[] = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "snack", label: "Snacks" },
  { key: "dinner", label: "Dinner" },
];

const WATER_TARGET = 8;

export default function Food() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [date, setDate] = useState(toDateStr());
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [glasses, setGlasses] = useState(0);

  const load = useCallback(async () => {
    if (!userId) return;
    const [f, w] = await Promise.all([
      supabase
        .from("food_logs")
        .select("id, name, quantity, calories, protein_g, carbs_g, fat_g, meal")
        .eq("member_id", userId)
        .eq("logged_on", date)
        .order("created_at"),
      supabase
        .from("water_logs")
        .select("glasses")
        .eq("member_id", userId)
        .eq("logged_on", date)
        .maybeSingle(),
    ]);
    setLogs(
      ((f.data as FoodLog[]) ?? []).map((l) => ({
        ...l,
        calories: Number(l.calories),
        protein_g: Number(l.protein_g),
        carbs_g: Number(l.carbs_g),
        fat_g: Number(l.fat_g),
        quantity: Number(l.quantity),
      })),
    );
    setGlasses(w.data?.glasses ?? 0);
  }, [userId, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function setWater(next: number) {
    if (!userId || next < 0) return;
    const prev = glasses;
    setGlasses(next);
    const { error } = await supabase
      .from("water_logs")
      .upsert({ member_id: userId, logged_on: date, glasses: next });
    if (error) {
      setGlasses(prev);
      Alert.alert("Could not save", error.message);
    }
  }

  function confirmDelete(log: FoodLog) {
    Alert.alert("Remove entry?", log.name, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("food_logs").delete().eq("id", log.id);
          if (error) Alert.alert("Could not remove", error.message);
          else setLogs((cur) => cur.filter((l) => l.id !== log.id));
        },
      },
    ]);
  }

  const total = logs.reduce(
    (t, l) => ({
      cal: t.cal + l.calories,
      p: t.p + l.protein_g,
      c: t.c + l.carbs_g,
      f: t.f + l.fat_g,
    }),
    { cal: 0, p: 0, c: 0, f: 0 },
  );
  const isToday = date === toDateStr();

  return (
    <Screen>
      <Title>Calorie tracker</Title>

      <View style={styles.dateRow}>
        <Pressable onPress={() => setDate(addDays(date, -1))} hitSlop={12}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.dateText}>{prettyDate(date)}</Text>
        <Pressable
          onPress={() => setDate(addDays(date, 1))}
          disabled={isToday}
          hitSlop={12}
        >
          <Ionicons
            name="chevron-forward"
            size={24}
            color={isToday ? colors.border : colors.text}
          />
        </Pressable>
      </View>

      <Card>
        <Text style={styles.bigNumber}>{Math.round(total.cal)} kcal</Text>
        <View style={styles.macros}>
          <Macro label="Protein" value={total.p} />
          <Macro label="Carbs" value={total.c} />
          <Macro label="Fat" value={total.f} />
        </View>
      </Card>

      <Card>
        <View style={styles.waterRow}>
          <View>
            <Text style={styles.mealTitle}>Water</Text>
            <Muted>
              {glasses} / {WATER_TARGET} glasses
            </Muted>
          </View>
          <View style={styles.stepper}>
            <Pressable style={styles.stepBtn} onPress={() => setWater(glasses - 1)}>
              <Ionicons name="remove" size={22} color={colors.text} />
            </Pressable>
            <Pressable style={styles.stepBtn} onPress={() => setWater(glasses + 1)}>
              <Ionicons name="add" size={22} color={colors.text} />
            </Pressable>
          </View>
        </View>
      </Card>

      {MEALS.map((meal) => {
        const items = logs.filter((l) => l.meal === meal.key);
        const kcal = items.reduce((s, l) => s + l.calories, 0);
        return (
          <View key={meal.key} style={{ gap: 8 }}>
            <View style={styles.mealHeader}>
              <SectionTitle>{meal.label}</SectionTitle>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/add-food",
                    params: { date, meal: meal.key },
                  })
                }
                hitSlop={8}
              >
                <Text style={styles.addLink}>+ Add</Text>
              </Pressable>
            </View>
            {items.length === 0 ? (
              <Muted>Nothing logged.</Muted>
            ) : (
              <Card>
                {items.map((l) => (
                  <Pressable
                    key={l.id}
                    onLongPress={() => confirmDelete(l)}
                    style={styles.itemRow}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{l.name}</Text>
                      <Muted>
                        {round1(l.quantity)} serving · P {round1(l.protein_g)} C{" "}
                        {round1(l.carbs_g)} F {round1(l.fat_g)}
                      </Muted>
                    </View>
                    <Text style={styles.itemKcal}>{Math.round(l.calories)}</Text>
                    <Pressable onPress={() => confirmDelete(l)} hitSlop={10}>
                      <Ionicons name="close-circle" size={20} color={colors.muted} />
                    </Pressable>
                  </Pressable>
                ))}
                <Muted>{Math.round(kcal)} kcal</Muted>
              </Card>
            )}
          </View>
        );
      })}

      <Button
        title="Add food"
        onPress={() => router.push({ pathname: "/add-food", params: { date } })}
      />
    </Screen>
  );
}

function Macro({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ alignItems: "center" }}>
      <Text style={styles.macroValue}>{round1(value)} g</Text>
      <Muted>{label}</Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  dateRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dateText: { color: colors.text, fontSize: 18, fontWeight: "700" },
  bigNumber: { color: colors.primary, fontSize: 34, fontWeight: "800" },
  macros: { flexDirection: "row", justifyContent: "space-around", marginTop: 8 },
  macroValue: { color: colors.text, fontSize: 18, fontWeight: "700" },
  waterRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepper: { flexDirection: "row", gap: 10 },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  mealTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  mealHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  addLink: { color: colors.primary, fontWeight: "700", marginTop: 8 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  itemName: { color: colors.text, fontSize: 15, fontWeight: "600" },
  itemKcal: { color: colors.text, fontWeight: "700" },
});
