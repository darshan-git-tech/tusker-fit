import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { Button, Card, Chip, Input, Muted, Screen, SectionTitle, Title } from "@/components/ui";
import { parseNum, round1, toDateStr } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import { useAuth } from "@/providers/auth";

type Meal = "breakfast" | "lunch" | "snack" | "dinner";
type FoodItem = {
  id: string;
  name: string;
  serving: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

const MEALS: { key: Meal; label: string }[] = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "snack", label: "Snack" },
  { key: "dinner", label: "Dinner" },
];

function defaultMeal(): Meal {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 19) return "snack";
  return "dinner";
}

export default function AddFood() {
  const params = useLocalSearchParams<{ date?: string; meal?: string }>();
  const { session } = useAuth();
  const userId = session?.user.id;
  const date = params.date || toDateStr();

  const [meal, setMeal] = useState<Meal>(
    MEALS.some((m) => m.key === params.meal) ? (params.meal as Meal) : defaultMeal(),
  );
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodItem[]>([]);
  const [selected, setSelected] = useState<FoodItem | null>(null);
  const [qty, setQty] = useState("1");
  const [busy, setBusy] = useState(false);

  const [custom, setCustom] = useState(false);
  const [cName, setCName] = useState("");
  const [cServing, setCServing] = useState("1 serving");
  const [cCal, setCCal] = useState("");
  const [cP, setCP] = useState("");
  const [cC, setCC] = useState("");
  const [cF, setCF] = useState("");

  useEffect(() => {
    const q = query.replace(/[%_,()]/g, "").trim();
    const t = setTimeout(async () => {
      let req = supabase
        .from("food_items")
        .select("id, name, serving, calories, protein_g, carbs_g, fat_g")
        .order("name")
        .limit(30);
      if (q) req = req.ilike("name", `%${q}%`);
      const { data } = await req;
      setResults(
        ((data as FoodItem[]) ?? []).map((f) => ({
          ...f,
          calories: Number(f.calories),
          protein_g: Number(f.protein_g),
          carbs_g: Number(f.carbs_g),
          fat_g: Number(f.fat_g),
        })),
      );
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const q = parseNum(qty);

  async function saveLog() {
    if (!userId || !selected) return;
    if (q <= 0) {
      Alert.alert("Invalid quantity", "Enter how many servings you had.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("food_logs").insert({
      member_id: userId,
      food_item_id: selected.id,
      name: selected.name,
      quantity: q,
      calories: round1(selected.calories * q),
      protein_g: round1(selected.protein_g * q),
      carbs_g: round1(selected.carbs_g * q),
      fat_g: round1(selected.fat_g * q),
      meal,
      logged_on: date,
    });
    setBusy(false);
    if (error) Alert.alert("Could not save", error.message);
    else router.back();
  }

  async function saveCustom() {
    if (!userId) return;
    if (!cName.trim() || parseNum(cCal) <= 0) {
      Alert.alert("Missing details", "Enter a name and calories per serving.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase
      .from("food_items")
      .insert({
        name: cName.trim(),
        serving: cServing.trim() || "1 serving",
        calories: parseNum(cCal),
        protein_g: parseNum(cP),
        carbs_g: parseNum(cC),
        fat_g: parseNum(cF),
        created_by: userId,
      })
      .select("id, name, serving, calories, protein_g, carbs_g, fat_g")
      .single();
    setBusy(false);
    if (error || !data) {
      Alert.alert("Could not save", error?.message ?? "Unknown error");
      return;
    }
    const item = data as FoodItem;
    setSelected({
      ...item,
      calories: Number(item.calories),
      protein_g: Number(item.protein_g),
      carbs_g: Number(item.carbs_g),
      fat_g: Number(item.fat_g),
    });
    setCustom(false);
  }

  const mealChips = (
    <View style={styles.chips}>
      {MEALS.map((m) => (
        <Chip key={m.key} label={m.label} selected={meal === m.key} onPress={() => setMeal(m.key)} />
      ))}
    </View>
  );

  if (selected) {
    return (
      <Screen>
        <Title>{selected.name}</Title>
        <Muted>
          Per {selected.serving}: {round1(selected.calories)} kcal · P {round1(selected.protein_g)} · C{" "}
          {round1(selected.carbs_g)} · F {round1(selected.fat_g)}
        </Muted>
        <Input
          label="Servings"
          value={qty}
          onChangeText={setQty}
          keyboardType="decimal-pad"
        />
        {mealChips}
        <Card>
          <Text style={styles.total}>{Math.round(selected.calories * q)} kcal</Text>
          <Muted>
            P {round1(selected.protein_g * q)} g · C {round1(selected.carbs_g * q)} g · F{" "}
            {round1(selected.fat_g * q)} g
          </Muted>
        </Card>
        <Button title="Add to log" onPress={saveLog} loading={busy} />
        <Button title="Back" variant="ghost" onPress={() => setSelected(null)} />
      </Screen>
    );
  }

  if (custom) {
    return (
      <Screen>
        <Title>Custom food</Title>
        <Muted>Enter the values for one serving.</Muted>
        <Input label="Name" value={cName} onChangeText={setCName} autoCapitalize="words" />
        <Input label="Serving (e.g. 1 bowl)" value={cServing} onChangeText={setCServing} />
        <Input label="Calories (kcal)" value={cCal} onChangeText={setCCal} keyboardType="decimal-pad" />
        <Input label="Protein (g)" value={cP} onChangeText={setCP} keyboardType="decimal-pad" />
        <Input label="Carbs (g)" value={cC} onChangeText={setCC} keyboardType="decimal-pad" />
        <Input label="Fat (g)" value={cF} onChangeText={setCF} keyboardType="decimal-pad" />
        <Button title="Save food" onPress={saveCustom} loading={busy} />
        <Button title="Back" variant="ghost" onPress={() => setCustom(false)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Add food</Title>
      {mealChips}
      <Input
        label="Search"
        value={query}
        onChangeText={setQuery}
        placeholder="idli, dosa, chicken..."
        autoCorrect={false}
      />
      <SectionTitle>{query.trim() ? "Results" : "Foods"}</SectionTitle>
      {results.length === 0 ? (
        <Muted>No match. Add it as a custom food below.</Muted>
      ) : (
        <Card>
          {results.map((f) => (
            <Pressable
              key={f.id}
              onPress={() => {
                setQty("1");
                setSelected(f);
              }}
              style={styles.row}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{f.name}</Text>
                <Muted>{f.serving}</Muted>
              </View>
              <Text style={styles.kcal}>{Math.round(f.calories)} kcal</Text>
            </Pressable>
          ))}
        </Card>
      )}
      <Button
        title="Add a custom food"
        variant="ghost"
        onPress={() => {
          setCName(query.trim());
          setCustom(true);
        }}
      />
      <Button title="Cancel" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  name: { color: colors.text, fontSize: 16, fontWeight: "600" },
  kcal: { color: colors.primary, fontWeight: "700" },
  total: { color: colors.primary, fontSize: 28, fontWeight: "800" },
});
