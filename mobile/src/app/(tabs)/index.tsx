import { useCallback, useState } from "react";
import { Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";

import { Card, Muted, Title } from "@/components/ui";
import { fromDateStr, toDateStr } from "@/lib/dates";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";
import { useAuth } from "@/providers/auth";

type Membership = { plan_name: string; start_date: string; end_date: string };
type Banner = { id: string; title: string; image_url: string | null; link_url: string | null };
type Announcement = { id: string; title: string; body: string; created_at: string };

// end_date is inclusive: on the last day there is still 1 day left
function daysLeft(endDate: string) {
  const diff = Math.round((fromDateStr(endDate).getTime() - fromDateStr(toDateStr()).getTime()) / 86400000);
  return diff + 1;
}

function membershipState(m: Membership | null) {
  if (!m) return { label: "No plan", color: colors.muted, detail: "Visit the front desk to start a plan." };
  const left = daysLeft(m.end_date);
  if (left <= 0) return { label: "Expired", color: colors.danger, detail: `Expired on ${m.end_date}. Renew at the front desk.` };
  if (left <= 7) return { label: "Expiring soon", color: colors.warning, detail: `${left} day(s) left · ends ${m.end_date}` };
  return { label: "Active", color: colors.success, detail: `${left} days left · ends ${m.end_date}` };
}

export default function Home() {
  const { profile } = useAuth();
  const [membership, setMembership] = useState<Membership | null>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [news, setNews] = useState<Announcement[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [m, b, a] = await Promise.all([
      supabase
        .from("memberships")
        .select("plan_name, start_date, end_date")
        .order("end_date", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("banners")
        .select("id, title, image_url, link_url")
        .order("sort_order")
        .limit(5),
      supabase
        .from("announcements")
        .select("id, title, body, created_at")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);
    setMembership((m.data as Membership | null) ?? null);
    setBanners((b.data as Banner[]) ?? []);
    setNews((a.data as Announcement[]) ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const state = membershipState(membership);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Muted>Welcome back</Muted>
        <Title>{profile?.full_name || "Member"}</Title>

        <Card>
          <Text style={styles.cardLabel}>Membership</Text>
          <Text style={styles.plan}>{membership?.plan_name ?? "—"}</Text>
          <View style={[styles.badge, { borderColor: state.color }]}>
            <Text style={{ color: state.color, fontWeight: "700" }}>{state.label}</Text>
          </View>
          <Muted>{state.detail}</Muted>
        </Card>

        {banners.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {banners.map((b) => (
              <Pressable
                key={b.id}
                disabled={!b.link_url}
                onPress={() => b.link_url && Linking.openURL(b.link_url)}
                style={styles.banner}
              >
                {b.image_url ? (
                  <Image source={{ uri: b.image_url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                ) : null}
                <Text style={styles.bannerTitle}>{b.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <Text style={styles.section}>Announcements</Text>
        {news.length === 0 ? (
          <Muted>Nothing new right now.</Muted>
        ) : (
          news.map((n) => (
            <Card key={n.id}>
              <Text style={styles.newsTitle}>{n.title}</Text>
              <Muted>{n.body}</Muted>
            </Card>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 16 },
  cardLabel: { color: colors.muted, fontSize: 13 },
  plan: { color: colors.text, fontSize: 22, fontWeight: "800" },
  badge: { alignSelf: "flex-start", borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  banner: {
    width: 280,
    height: 140,
    borderRadius: radius,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    overflow: "hidden",
    justifyContent: "flex-end",
    padding: 12,
  },
  bannerTitle: { color: colors.text, fontWeight: "800", fontSize: 16, textShadowColor: "#000", textShadowRadius: 6 },
  section: { color: colors.text, fontSize: 18, fontWeight: "700", marginTop: 8 },
  newsTitle: { color: colors.text, fontWeight: "700", fontSize: 16 },
});
