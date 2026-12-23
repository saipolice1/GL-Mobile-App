import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HelpChatScreen } from "../../help/HelpChatScreen";
import { WebViewScreen } from "../../webview/WebViewScreen";
import { SignInView } from "./SignInView";
import { MemberView } from "./MemberView";
import { OrderDetailsScreen } from "../../store/orders/OrderDetailsScreen";
import { useQuery } from "@tanstack/react-query";
import { wixCient } from "../../../authentication/wixClient";
import { useWixSession } from "../../../authentication/session";
import { ErrorView } from "../../../components/ErrorView/ErrorView";
import { LoadingIndicator } from "../../../components/LoadingIndicator/LoadingIndicator";
import Routes from "../../../routes/routes";

const Stack = createNativeStackNavigator();

// No reply, or Wix is busy or down. Anything else means Wix refused the login.
const isTemporaryError = (err) =>
  !err?.status || err.status >= 500 || err.status === 408 || err.status === 429;

// Main Account Screen - Shows SignIn or Member View based on login status
const MemberAreaMain = ({ navigation }) => {
  const { session, isLoggedIn } = useWixSession();

  // If logged in, check if we can fetch member data
  const getCurrentMemberRes = useQuery({
    queryKey: ["currentMember", session?.accessToken],
    queryFn: () => wixCient.members.getCurrentMember({ fieldSet: "FULL" }),
    enabled: isLoggedIn,
    retry: (failures, err) => failures < 2 && isTemporaryError(err),
  });

  // Show loading while checking member status
  if (isLoggedIn && getCurrentMemberRes.isLoading) {
    return <LoadingIndicator />;
  }

  // Still logged in, we just couldn't reach Wix: don't ask them to sign in again
  if (isLoggedIn && getCurrentMemberRes.isLoadingError && isTemporaryError(getCurrentMemberRes.error)) {
    return (
      <ErrorView
        message="We couldn't load your account. Please check your connection and try again."
        onRetry={getCurrentMemberRes.refetch}
      />
    );
  }

  // If logged in and has member data, show member view
  // Otherwise show sign in view
  return isLoggedIn && getCurrentMemberRes.data?.member ? (
    <MemberView navigation={navigation} />
  ) : (
    <SignInView navigation={navigation} />
  );
};

export const MemberAreaScreen = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="MemberAreaMain" component={MemberAreaMain} />
      <Stack.Screen name={Routes.HelpChat} component={HelpChatScreen} />
      <Stack.Screen name={Routes.WebView} component={WebViewScreen} />
      <Stack.Screen name={Routes.OrderDetails} component={OrderDetailsScreen} />
    </Stack.Navigator>
  );
};
