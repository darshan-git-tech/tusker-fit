import { useState } from "react";
import { Image, Linking, Pressable, StyleSheet, Text } from "react-native";

import { colors, radius } from "@/lib/theme";

export type BannerData = {
  id: string;
  title: string;
  image_url: string | null;
  link_url: string | null;
};

// Show the whole image at its own proportions. Extreme shapes are capped so a
// very tall poster can't push the rest of the Home screen out of view.
const MIN_RATIO = 0.75; // 3:4 portrait
const MAX_RATIO = 2.5;

export function BannerCard({ banner, width }: { banner: BannerData; width: number }) {
  const [ratio, setRatio] = useState(16 / 9);
  const shown = Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));

  return (
    <Pressable
      accessibilityLabel={banner.title}
      disabled={!banner.link_url}
      onPress={() => banner.link_url && Linking.openURL(banner.link_url)}
      style={[styles.card, { width, height: banner.image_url ? width / shown : 140 }]}
    >
      {banner.image_url ? (
        <Image
          source={{ uri: banner.image_url }}
          style={StyleSheet.absoluteFill}
          resizeMode="contain"
          onLoad={(e) => {
            const { width: w, height: h } = e.nativeEvent.source;
            if (w && h) setRatio(w / h);
          }}
        />
      ) : (
        <Text style={styles.title}>{banner.title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    overflow: "hidden",
    justifyContent: "flex-end",
    padding: 12,
  },
  title: { color: colors.text, fontWeight: "800", fontSize: 16 },
});
