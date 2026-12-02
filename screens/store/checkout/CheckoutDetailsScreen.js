import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { WixMediaImage } from "../../../WixMediaImage";
import Routes from "../../../routes/routes";
import { theme } from "../../../styles/theme";
import { useMemberHandler } from "../../../authentication/MemberHandler";
import { AddressAutocompleteInput } from "../../../components/AddressAutocomplete/AddressAutocomplete";
import { validateContact } from "../../../utils/checkoutValidation";
import {
  getCheckoutSummary,
  applyCoupon,
  removeCoupon,
  prepareCheckoutAndGetRedirect,
  COUPON_ERROR,
} from "../../../services/cart";
import { isLoginRequiredError, showCheckoutError, showSessionExpiredAlert } from "./checkoutErrorAlert";

/**
 * Checkout details (hybrid checkout, step 1 of 2): the buyer's contact
 * details, delivery address, order note and promo code are collected natively
 * and written to the Wix cart; "Continue to payment" then opens the Wix-hosted
 * checkout (CheckoutScreen), prefilled, where the buyer picks delivery or store
 * pickup and a time and pays. Payment always stays on Wix's page.
 */

const SUMMARY_KEY = ["checkoutSummary"];
const detailsStorageKey = (memberId) => `@checkout_details_${memberId || "guest"}`;
const savedAddressesKey = (memberId) => `@saved_addresses_${memberId}`;

const EMPTY_CONTACT = { firstName: "", lastName: "", email: "", phone: "" };

// Fills only the empty fields, first match wins.
function fillBlanks(current, ...sources) {
  const next = { ...current };
  for (const key of Object.keys(EMPTY_CONTACT)) {
    if (next[key]) continue;
    const found = sources.find((source) => source?.[key]);
    if (found) next[key] = String(found[key]);
  }
  return next;
}

function itemName(item) {
  return item.productName?.translated || item.productName?.original || "Product";
}

// ── Small building blocks ───────────────────────────────────────────────────

function Section({ title, hint, children, onLayout }) {
  return (
    <View style={styles.section} onLayout={onLayout}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
      {children}
    </View>
  );
}

const Field = React.forwardRef(function Field({ label, error, containerStyle, ...inputProps }, ref) {
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        ref={ref}
        style={[styles.input, error && styles.inputError]}
        placeholderTextColor={theme.colors.textMuted}
        accessibilityLabel={label}
        {...inputProps}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
});

function AddressOption({ label, selected, onPress, icon = "location-outline" }) {
  return (
    <TouchableOpacity
      style={[styles.addressOption, selected && styles.addressOptionSelected]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
    >
      <Ionicons name={icon} size={18} color={selected ? theme.colors.text : theme.colors.textMuted} />
      <Text style={styles.addressOptionText} numberOfLines={2}>{label}</Text>
      <Ionicons
        name={selected ? "checkmark-circle" : "ellipse-outline"}
        size={20}
        color={selected ? theme.colors.text : theme.colors.border}
      />
    </TouchableOpacity>
  );
}

function SummaryRow({ label, value, muted, bold, valueStyle }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, muted && styles.mutedText, bold && styles.summaryBold]}>{label}</Text>
      <Text style={[styles.summaryValue, muted && styles.mutedText, bold && styles.summaryBold, valueStyle]}>{value}</Text>
    </View>
  );
}

// ── Screen ──────────────────────────────────────────────────────────────────

export function CheckoutDetailsScreen({ navigation }) {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const member = useMemberHandler();
  const memberId = member.currentMemberId;

  const [contact, setContact] = useState(EMPTY_CONTACT);
  const [errors, setErrors] = useState({});
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [newAddress, setNewAddress] = useState("");
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [note, setNote] = useState("");
  const [noteReady, setNoteReady] = useState(false); // don't overwrite the cart note before it's loaded
  const [couponCode, setCouponCode] = useState("");
  const [couponMessage, setCouponMessage] = useState(null);
  const [storedDetails, setStoredDetails] = useState(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // ── Data ──
  const summaryQuery = useQuery({
    queryKey: SUMMARY_KEY,
    queryFn: getCheckoutSummary,
    refetchOnMount: "always",
  });
  const summary = summaryQuery.data;

  // Saved addresses (members) and the details used last time (guests and members)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let addresses = [];
      let stored = null;
      try {
        if (memberId) {
          const raw = await AsyncStorage.getItem(savedAddressesKey(memberId));
          addresses = raw ? JSON.parse(raw).filter((a) => typeof a === "string" && a.trim()) : [];
        }
        const rawDetails = await AsyncStorage.getItem(detailsStorageKey(memberId));
        stored = rawDetails ? JSON.parse(rawDetails) : null;
      } catch (_) {}
      if (cancelled) return;
      const lastUsed = stored?.address?.trim();
      const list = lastUsed && !addresses.includes(lastUsed) ? [...addresses, lastUsed] : addresses;
      setSavedAddresses(list);
      setStoredDetails(stored ?? {});
      setSelectedAddress(lastUsed && list.includes(lastUsed) ? lastUsed : list[0] ?? null);
      setUseNewAddress(list.length === 0);
    })();
    return () => { cancelled = true; };
  }, [memberId]);

  // Prefill contact: member profile, then what's on the cart, then last time's entries
  useEffect(() => {
    if (storedDetails === null) return;
    const fromMember = {
      firstName: member.firstName,
      lastName: member.lastName,
      phone: member.phone,
      email: member.loginEmail,
    };
    setContact((current) => fillBlanks(current, fromMember, summary?.contact, storedDetails?.contact));
  }, [storedDetails, summary?.contact, member.firstName, member.lastName, member.phone, member.loginEmail]);

  // Prefill the order note from the cart once
  useEffect(() => {
    if (summary && !noteReady) {
      setNote(summary.note ?? "");
      setNoteReady(true);
    }
  }, [summary, noteReady]);

  // ── Keyboard: hide the footer while typing and keep the focused input visible ──
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const scrollY = useRef(0);
  const viewportHeight = useRef(0);
  const focused = useRef(null); // { ref, alignTop }

  const ensureVisible = useCallback((target, delay = 0) => {
    if (!target?.ref?.current || !contentRef.current) return;
    setTimeout(() => {
      const input = target.ref.current;
      if (!input || !contentRef.current) return;
      input.measureLayout(
        contentRef.current,
        (x, y, width, height) => {
          const margin = 24;
          const top = scrollY.current;
          const bottom = top + viewportHeight.current;
          if (target.alignTop || y - margin < top) {
            scrollRef.current?.scrollTo({ y: Math.max(0, y - margin - 28), animated: true });
          } else if (y + height + margin > bottom) {
            scrollRef.current?.scrollTo({ y: y + height + margin - viewportHeight.current, animated: true });
          }
        },
        () => {}
      );
    }, delay);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
      ensureVisible(focused.current, Platform.OS === "ios" ? 320 : 120);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [ensureVisible]);

  const focusProps = (ref, alignTop = false) => ({
    ref,
    onFocus: () => {
      focused.current = { ref, alignTop };
      if (keyboardVisible) ensureVisible(focused.current, 50);
    },
  });

  const firstNameRef = useRef(null);
  const lastNameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const addressRef = useRef(null);
  const noteRef = useRef(null);
  const couponRef = useRef(null);
  const contactSectionY = useRef(0);

  const setField = (key) => (value) => {
    setContact((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  // ── Promo code ──
  const couponMutation = useMutation({
    mutationFn: ({ action, value }) => (action === "remove" ? removeCoupon(value) : applyCoupon(value)),
    onMutate: () => setCouponMessage(null),
    onSuccess: (nextSummary, { action }) => {
      queryClient.setQueryData(SUMMARY_KEY, nextSummary);
      queryClient.invalidateQueries({ queryKey: ["currentCart"] });
      if (action === "apply") {
        setCouponCode("");
        Keyboard.dismiss();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    },
    onError: (error) => {
      if (error?.code === COUPON_ERROR) {
        setCouponMessage(error.message);
      } else if (isLoginRequiredError(error)) {
        showSessionExpiredAlert(navigation);
      } else {
        setCouponMessage("We couldn’t update your promo code. Check your connection and try again.");
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },
  });

  // ── Continue to payment ──
  const chosenAddress = useNewAddress ? newAddress.trim() : selectedAddress;

  const checkoutMutation = useMutation({
    mutationFn: async (details) => {
      // Remember what was entered for next time (and the new address for members)
      try {
        await AsyncStorage.setItem(
          detailsStorageKey(memberId),
          JSON.stringify({ contact: details.contact, address: details.savedAddress ?? null })
        );
        if (memberId && useNewAddress && saveNewAddress && details.savedAddress) {
          const raw = await AsyncStorage.getItem(savedAddressesKey(memberId));
          const list = raw ? JSON.parse(raw) : [];
          if (!list.includes(details.savedAddress)) {
            await AsyncStorage.setItem(savedAddressesKey(memberId), JSON.stringify([...list, details.savedAddress]));
          }
        }
      } catch (_) {}
      return prepareCheckoutAndGetRedirect(details);
    },
    onSuccess: (redirectSession) => {
      queryClient.invalidateQueries({ queryKey: SUMMARY_KEY });
      if (redirectSession) {
        navigation.navigate(Routes.Checkout, {
          redirectSession,
          cameFrom: Routes.CheckoutDetails,
        });
      }
    },
    onError: (error) =>
      showCheckoutError(error, {
        navigation,
        queryClient,
        onCartFixed: () => queryClient.invalidateQueries({ queryKey: SUMMARY_KEY }),
      }),
  });

  const handleContinue = () => {
    const trimmed = {
      firstName: contact.firstName.trim(),
      lastName: contact.lastName.trim(),
      email: contact.email.trim(),
      phone: contact.phone.trim(),
    };
    const nextErrors = validateContact(trimmed);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      scrollRef.current?.scrollTo({ y: Math.max(0, contactSectionY.current - 12), animated: true });
      return;
    }
    Keyboard.dismiss();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    checkoutMutation.mutate({
      contact: trimmed,
      savedAddress: chosenAddress || undefined,
      note: noteReady ? note : undefined,
    });
  };

  // ── Render ──
  const header = (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        style={styles.backButton}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel="Back to cart"
      >
        <Ionicons name="chevron-back" size={26} color={theme.colors.text} />
      </TouchableOpacity>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle}>Checkout</Text>
        <Text style={styles.headerSubtitle}>Your details · Step 1 of 2</Text>
      </View>
    </View>
  );

  if (summaryQuery.isSuccess && !summary?.cart?.lineItems?.length) {
    return (
      <SafeAreaView style={styles.container} edges={["top"]}>
        {header}
        <View style={styles.centered}>
          <Ionicons name="cart-outline" size={56} color={theme.colors.textMuted} />
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.goBack()}>
            <Text style={styles.secondaryButtonText}>Back to cart</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const totals = summary?.totals;
  const lineItems = summary?.cart?.lineItems ?? [];
  const submitting = checkoutMutation.isPending;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {header}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}
          onLayout={(e) => { viewportHeight.current = e.nativeEvent.layout.height; }}
          refreshControl={
            <RefreshControl refreshing={summaryQuery.isRefetching} onRefresh={summaryQuery.refetch} />
          }
        >
          <View ref={contentRef} collapsable={false}>
            {/* Contact */}
            <Section
              title="Contact"
              onLayout={(e) => { contactSectionY.current = e.nativeEvent.layout.y; }}
            >
              <View style={styles.row}>
                <Field
                  {...focusProps(firstNameRef)}
                  containerStyle={styles.rowItem}
                  label="First name"
                  value={contact.firstName}
                  onChangeText={setField("firstName")}
                  error={errors.firstName}
                  autoCapitalize="words"
                  autoComplete="given-name"
                  textContentType="givenName"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => lastNameRef.current?.focus()}
                />
                <Field
                  {...focusProps(lastNameRef)}
                  containerStyle={styles.rowItem}
                  label="Last name"
                  value={contact.lastName}
                  onChangeText={setField("lastName")}
                  error={errors.lastName}
                  autoCapitalize="words"
                  autoComplete="family-name"
                  textContentType="familyName"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => emailRef.current?.focus()}
                />
              </View>
              <Field
                {...focusProps(emailRef)}
                label="Email"
                value={contact.email}
                onChangeText={setField("email")}
                error={errors.email}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => phoneRef.current?.focus()}
              />
              <Field
                {...focusProps(phoneRef)}
                label="Phone"
                value={contact.phone}
                onChangeText={setField("phone")}
                error={errors.phone}
                placeholder="021 123 4567"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                returnKeyType="done"
              />
            </Section>

            {/* Delivery address */}
            <Section
              title="Delivery address"
              hint="Choose delivery or store pickup and a time on the next step."
            >
              {savedAddresses.map((address) => (
                <AddressOption
                  key={address}
                  label={address}
                  selected={!useNewAddress && selectedAddress === address}
                  onPress={() => {
                    setUseNewAddress(false);
                    // Tap again to clear (e.g. picking up in store)
                    setSelectedAddress((current) => (current === address && !useNewAddress ? null : address));
                  }}
                />
              ))}
              {savedAddresses.length > 0 && (
                <AddressOption
                  label="Use a new address"
                  icon="add-circle-outline"
                  selected={useNewAddress}
                  onPress={() => {
                    setUseNewAddress(true);
                    setTimeout(() => addressRef.current?.focus(), 50);
                  }}
                />
              )}
              {useNewAddress && (
                <View style={styles.newAddress}>
                  <AddressAutocompleteInput
                    {...focusProps(addressRef, true)}
                    value={newAddress}
                    onChangeText={setNewAddress}
                    placeholder="Start typing your address"
                    inputStyle={styles.input}
                    returnKeyType="done"
                  />
                  {/* OpenStreetMap often only knows the street — nudge for the house number */}
                  {newAddress.trim().length > 5 && !/\d/.test(newAddress.split(",")[0]) ? (
                    <Text style={styles.addressWarning}>Add your street number, e.g. “12 Park Road, …”</Text>
                  ) : null}
                  {memberId ? (
                    <TouchableOpacity
                      style={styles.checkboxRow}
                      onPress={() => setSaveNewAddress((v) => !v)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: saveNewAddress }}
                    >
                      <Ionicons
                        name={saveNewAddress ? "checkbox" : "square-outline"}
                        size={20}
                        color={saveNewAddress ? theme.colors.text : theme.colors.textMuted}
                      />
                      <Text style={styles.checkboxText}>Save to my addresses</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              )}
              <Text style={styles.addressFootnote}>New Zealand addresses only.</Text>
            </Section>

            {/* Note */}
            <Section title="Delivery instructions / gift note" hint="Optional">
              <TextInput
                {...focusProps(noteRef)}
                style={[styles.input, styles.noteInput]}
                placeholder="e.g. Leave at the door, or a gift message"
                placeholderTextColor={theme.colors.textMuted}
                value={note}
                onChangeText={(text) => { setNote(text); setNoteReady(true); }}
                multiline
                maxLength={200}
                textAlignVertical="top"
                accessibilityLabel="Delivery instructions or gift note"
              />
            </Section>

            {/* Promo code */}
            <Section title="Promo code">
              {summary?.coupon ? (
                <View style={styles.couponApplied}>
                  <Ionicons name="pricetag" size={18} color={theme.colors.text} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.couponCode}>{summary.coupon.code}</Text>
                    <Text style={[styles.couponStatus, summary.coupon.problem && styles.errorTextInline]}>
                      {summary.coupon.problem ?? "Applied"}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => couponMutation.mutate({ action: "remove", value: summary.coupon.id })}
                    disabled={couponMutation.isPending}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove promo code ${summary.coupon.code}`}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    {couponMutation.isPending
                      ? <ActivityIndicator size="small" color={theme.colors.text} />
                      : <Text style={styles.linkText}>Remove</Text>}
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.row}>
                  <TextInput
                    {...focusProps(couponRef)}
                    style={[styles.input, styles.rowItem, couponMessage && styles.inputError]}
                    placeholder="Enter code"
                    placeholderTextColor={theme.colors.textMuted}
                    value={couponCode}
                    onChangeText={(text) => { setCouponCode(text); setCouponMessage(null); }}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={() => couponCode.trim() && couponMutation.mutate({ action: "apply", value: couponCode })}
                    accessibilityLabel="Promo code"
                  />
                  <TouchableOpacity
                    style={[styles.applyButton, (!couponCode.trim() || couponMutation.isPending) && styles.buttonDisabled]}
                    onPress={() => couponMutation.mutate({ action: "apply", value: couponCode })}
                    disabled={!couponCode.trim() || couponMutation.isPending}
                    accessibilityRole="button"
                    accessibilityLabel="Apply promo code"
                  >
                    {couponMutation.isPending
                      ? <ActivityIndicator size="small" color={theme.colors.textLight} />
                      : <Text style={styles.applyButtonText}>Apply</Text>}
                  </TouchableOpacity>
                </View>
              )}
              {couponMessage ? <Text style={styles.errorText}>{couponMessage}</Text> : null}
            </Section>

            {/* Order summary */}
            <Section title="Order summary">
              <View style={styles.summaryCard}>
                {summaryQuery.isLoading ? (
                  <ActivityIndicator style={{ paddingVertical: 24 }} color={theme.colors.text} />
                ) : summaryQuery.isError ? (
                  <View style={styles.summaryError}>
                    <Text style={styles.mutedText}>We couldn’t load your order summary.</Text>
                    <TouchableOpacity onPress={() => summaryQuery.refetch()}>
                      <Text style={styles.linkText}>Try again</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <>
                    {lineItems.map((item) => (
                      <View key={item._id} style={styles.lineItem}>
                        <WixMediaImage media={item.image} width={96} height={96}>
                          {({ url }) => <Image source={{ uri: url }} style={styles.thumb} />}
                        </WixMediaImage>
                        <View style={styles.lineItemInfo}>
                          <Text style={styles.lineItemName} numberOfLines={2}>{itemName(item)}</Text>
                          <Text style={styles.mutedText}>Qty {item.quantity}</Text>
                        </View>
                        <Text style={styles.lineItemTotal}>{item.lineItemPrice?.formattedAmount ?? ""}</Text>
                      </View>
                    ))}
                    <View style={styles.divider} />
                    {totals?.subtotal && <SummaryRow label="Subtotal" value={totals.subtotal.formattedAmount} />}
                    {totals?.discount && (
                      <SummaryRow
                        label={summary.coupon ? `Discount (${summary.coupon.code})` : "Discount"}
                        value={`−${totals.discount.formattedAmount}`}
                        valueStyle={styles.discountValue}
                      />
                    )}
                    <SummaryRow label="Delivery" value="Chosen on the next step" muted />
                    {totals?.total && (
                      <SummaryRow label="Total before delivery" value={totals.total.formattedAmount} bold />
                    )}
                    {summary?.notices?.map((notice) => (
                      <View key={notice} style={styles.notice}>
                        <Ionicons name="information-circle-outline" size={16} color={theme.colors.textSecondary} />
                        <Text style={styles.noticeText}>{notice}</Text>
                      </View>
                    ))}
                  </>
                )}
              </View>
              <TouchableOpacity onPress={() => navigation.goBack()} style={styles.editCart}>
                <Text style={styles.linkText}>Edit cart</Text>
              </TouchableOpacity>
            </Section>
          </View>
        </ScrollView>

        {/* Footer: hidden while typing so the form has the room */}
        {!keyboardVisible && (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
            <TouchableOpacity
              style={[styles.payButton, submitting && styles.payButtonBusy]}
              onPress={handleContinue}
              disabled={submitting}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={submitting ? "Preparing payment" : "Continue to payment"}
              accessibilityState={{ disabled: submitting, busy: submitting }}
            >
              {submitting ? (
                <ActivityIndicator color={theme.colors.textLight} />
              ) : (
                <Ionicons name="lock-closed" size={18} color={theme.colors.textLight} />
              )}
              <Text style={styles.payButtonText}>
                {submitting ? "Preparing payment…" : "Continue to payment"}
              </Text>
            </TouchableOpacity>
            <Text style={styles.secureText}>
              <Ionicons name="shield-checkmark" size={12} color={theme.colors.textMuted} /> Secure payment on the next step
            </Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    padding: 4,
    marginRight: 6,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: theme.colors.text,
  },
  headerSubtitle: {
    fontSize: 13,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 32,
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  sectionHint: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginTop: -4,
    marginBottom: 10,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  rowItem: {
    flex: 1,
  },
  field: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: theme.colors.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.surface,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 13 : 10,
    fontSize: 15,
    color: theme.colors.text,
  },
  inputError: {
    borderColor: theme.colors.error,
  },
  errorText: {
    fontSize: 12,
    color: theme.colors.error,
    marginTop: 5,
  },
  errorTextInline: {
    color: theme.colors.error,
  },
  addressOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: theme.colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
  },
  addressOptionSelected: {
    borderColor: theme.colors.text,
    backgroundColor: theme.colors.background,
  },
  addressOptionText: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.text,
  },
  newAddress: {
    marginBottom: 4,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  checkboxText: {
    fontSize: 14,
    color: theme.colors.text,
  },
  addressWarning: {
    fontSize: 12,
    color: theme.colors.amber,
    marginTop: 6,
  },
  addressFootnote: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 6,
  },
  noteInput: {
    minHeight: 84,
    maxHeight: 140,
    paddingTop: 12,
  },
  couponApplied: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: theme.colors.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  couponCode: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.text,
    letterSpacing: 0.5,
  },
  couponStatus: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  applyButton: {
    backgroundColor: theme.colors.checkoutButton,
    borderRadius: 10,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 88,
  },
  applyButtonText: {
    color: theme.colors.textLight,
    fontSize: 15,
    fontWeight: "600",
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  linkText: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.text,
    textDecorationLine: "underline",
  },
  summaryCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 14,
  },
  summaryError: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 16,
  },
  lineItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: theme.colors.background,
  },
  lineItemInfo: {
    flex: 1,
    marginHorizontal: 12,
  },
  lineItemName: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 2,
  },
  lineItemTotal: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.text,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginBottom: 10,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  summaryLabel: {
    fontSize: 14,
    color: theme.colors.text,
  },
  summaryValue: {
    fontSize: 14,
    color: theme.colors.text,
  },
  summaryBold: {
    fontSize: 16,
    fontWeight: "700",
  },
  discountValue: {
    color: theme.colors.text,
    fontWeight: "600",
  },
  mutedText: {
    fontSize: 13,
    color: theme.colors.textMuted,
  },
  notice: {
    flexDirection: "row",
    gap: 6,
    marginTop: 10,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.textSecondary,
  },
  editCart: {
    alignSelf: "flex-start",
    marginTop: 12,
  },
  footer: {
    backgroundColor: theme.colors.background,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  payButton: {
    backgroundColor: theme.colors.checkoutButton,
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  payButtonBusy: {
    opacity: 0.8,
  },
  payButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.textLight,
  },
  secureText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    textAlign: "center",
    marginTop: 10,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
  },
  secondaryButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: theme.colors.checkoutButton,
  },
  secondaryButtonText: {
    color: theme.colors.textLight,
    fontSize: 15,
    fontWeight: "600",
  },
});
