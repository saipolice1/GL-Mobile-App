import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../../styles/theme";

// NZ address suggestions from OpenStreetMap (Nominatim). Results are free-text
// strings ("12, Queen Street, Auckland Central, Auckland, 1010, New Zealand"),
// the same format as the member's saved addresses (see utils/checkoutPrefill.js).
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

async function fetchNzAddresses(query) {
  const res = await fetch(
    `${NOMINATIM_URL}?q=${encodeURIComponent(query)}&format=json&addressdetails=1&countrycodes=nz&limit=5`,
    { headers: { "Accept-Language": "en", "User-Agent": "GraftonLiquorApp/1.0" } }
  );
  const data = await res.json();
  return Array.isArray(data) ? data.map((item) => item.display_name).filter(Boolean) : [];
}

/** Debounced NZ address suggestions: call search(text) on every change. */
export function useNzAddressSuggestions({ minLength = 3, debounceMs = 400 } = {}) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);
  const latestRef = useRef(0);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const clear = React.useCallback(() => {
    clearTimeout(timerRef.current);
    latestRef.current += 1; // ignore responses still in flight
    setSuggestions([]);
    setLoading(false);
  }, []);

  const search = React.useCallback((text) => {
    clear();
    if ((text ?? "").trim().length < minLength) return;
    setLoading(true);
    const requestId = latestRef.current;
    timerRef.current = setTimeout(async () => {
      let results = [];
      try {
        results = await fetchNzAddresses(text.trim());
      } catch (_) {}
      if (requestId !== latestRef.current) return;
      setSuggestions(results);
      setLoading(false);
    }, debounceMs);
  }, [clear, minLength, debounceMs]);

  return { suggestions, loading, search, clear };
}

/**
 * Text input with NZ address suggestions shown inline below it (not floating,
 * so it works inside scroll views). Picking a suggestion calls onChangeText
 * with it and then onSelect.
 */
export const AddressAutocompleteInput = React.forwardRef(function AddressAutocompleteInput(
  { value, onChangeText, onSelect, placeholder = "e.g. 123 Main St, Auckland", inputStyle, ...inputProps },
  ref
) {
  const { suggestions, loading, search, clear } = useNzAddressSuggestions();

  const handleChange = (text) => {
    onChangeText?.(text);
    search(text);
  };

  const pick = (suggestion) => {
    clear();
    onChangeText?.(suggestion);
    onSelect?.(suggestion);
  };

  return (
    <View>
      <View>
        <TextInput
          ref={ref}
          style={[styles.input, inputStyle]}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.textMuted}
          value={value}
          onChangeText={handleChange}
          autoCorrect={false}
          autoComplete="street-address"
          textContentType="fullStreetAddress"
          {...inputProps}
        />
        {loading && (
          <View style={styles.spinner} pointerEvents="none">
            <ActivityIndicator size="small" color={theme.colors.accent} />
          </View>
        )}
      </View>
      {suggestions.length > 0 && (
        <View style={styles.list}>
          {suggestions.map((suggestion, idx) => (
            <TouchableOpacity
              key={`${idx}-${suggestion}`}
              onPress={() => pick(suggestion)}
              style={[styles.row, idx < suggestions.length - 1 && styles.rowDivider]}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Use address ${suggestion}`}
            >
              <Ionicons name="location-outline" size={14} color={theme.colors.accent} />
              <Text style={styles.rowText} numberOfLines={2}>{suggestion}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    padding: 10,
    paddingRight: 36,
    fontSize: 14,
    color: theme.colors.text,
  },
  spinner: {
    position: "absolute",
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  list: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 8,
    marginTop: 4,
    backgroundColor: theme.colors.surface,
    overflow: "hidden",
  },
  row: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  rowText: {
    fontSize: 13,
    color: theme.colors.text,
    flex: 1,
  },
});
