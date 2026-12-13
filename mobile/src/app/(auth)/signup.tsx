import { Link } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { Button, Input, Muted, Screen, Title } from "@/components/ui";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";

export default function Signup() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSignup() {
    if (!isSupabaseConfigured) {
      Alert.alert("Not configured", "Set the Supabase keys in mobile/.env");
      return;
    }
    if (!name.trim() || !email.trim() || phone.trim().length < 10) {
      Alert.alert("Missing details", "Enter your name, a valid phone and email.");
      return;
    }
    if (password.length < 8) {
      Alert.alert("Weak password", "Use at least 8 characters.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim(), phone: phone.trim() } },
    });
    setBusy(false);
    if (error) Alert.alert("Signup failed", error.message);
  }

  return (
    <Screen>
      <Title>Join Tusker Fit</Title>
      <Muted>
        After signing up, the gym will approve your account before you can use
        the app.
      </Muted>
      <Input label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
      <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
      />
      <Input
        label="Password (min 8 characters)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <Button title="Sign up" onPress={onSignup} loading={busy} />
      <Link href="/login" style={{ textAlign: "center" }}>
        <Text style={{ color: colors.primary }}>Already a member? Log in</Text>
      </Link>
    </Screen>
  );
}
