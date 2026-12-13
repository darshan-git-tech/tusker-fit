import { Link } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { Button, Input, Muted, Screen, Title } from "@/components/ui";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onLogin() {
    if (!isSupabaseConfigured) {
      Alert.alert("Not configured", "Set the Supabase keys in mobile/.env");
      return;
    }
    if (!email.trim() || !password) {
      Alert.alert("Missing details", "Enter your email and password.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (error) Alert.alert("Login failed", error.message);
  }

  return (
    <Screen>
      <Title>Tusker Fit</Title>
      <Muted>Welcome back. Log in to continue.</Muted>
      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
      />
      <Input
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
      />
      <Button title="Log in" onPress={onLogin} loading={busy} />
      <Link href="/signup" style={{ textAlign: "center" }}>
        <Text style={{ color: colors.primary }}>New here? Create an account</Text>
      </Link>
    </Screen>
  );
}
