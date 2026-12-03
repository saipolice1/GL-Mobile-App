import React from "react";
import { View, ActivityIndicator, Text, StyleSheet } from "react-native";
import { useWixSession } from "../../../authentication/session";
import { LoginForm } from "../../../components/Form/LoginForm";
import { theme } from "../../../styles/theme";
import { OTA_VERSION } from "../../../constants/otaVersion";

export const SignInView = ({ navigation }) => {
  const { sessionLoading } = useWixSession();

  // Keep the form mounted while signing in and show the spinner on top of it.
  // (Swapping the form out for a spinner unmounted it, so a failed login came
  // back to an empty form with no error message — App Review: "nothing happened".)
  return (
    <View style={styles.container}>
      <LoginForm
        navigation={navigation}
        loading={sessionLoading}
        disabled={sessionLoading}
      />
      <Text style={styles.version}>v{OTA_VERSION}</Text>
      {sessionLoading && (
        <View style={[StyleSheet.absoluteFill, styles.loadingContainer]}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
          <Text style={styles.loadingText}>Signing you in...</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background,
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: theme.colors.textSecondary,
    fontWeight: "500",
  },
  version: {
    textAlign: 'center',
    color: theme.colors.textMuted,
    fontSize: 11,
    paddingBottom: 16,
  },
});
