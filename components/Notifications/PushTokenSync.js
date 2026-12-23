import { useEffect } from 'react';
import { useWixSession } from '../../authentication/session';
import { wixCient } from '../../authentication/wixClient';
import { useNotifications } from '../../context/NotificationContext';
import { registerPushTokenWithWix } from '../../services/notifications';

/**
 * Tells Wix who this phone belongs to, so order alerts reach the right customer.
 * Runs at launch and whenever someone signs in or out:
 *  - signed in: linked to that member
 *  - guest or signed out: registered without a member, which also unlinks the last one
 */
export const PushTokenSync = () => {
  const { expoPushToken } = useNotifications();
  const { session, sessionLoading, isLoggedIn } = useWixSession();
  const sessionKnown = !!session && !sessionLoading;

  useEffect(() => {
    if (!expoPushToken || !sessionKnown) return undefined;
    let cancelled = false;

    const sync = async () => {
      let memberId = null;
      if (isLoggedIn) {
        try {
          const response = await wixCient.members.getCurrentMember();
          memberId = response?.member?._id;
        } catch (error) {
          console.log('PushTokenSync: could not load member:', error?.message);
        }
        // Signed in but the lookup failed: leave the existing link alone. Registering
        // as a guest here would stop this customer's order alerts.
        if (!memberId) return;
      }
      if (!cancelled) await registerPushTokenWithWix(memberId, expoPushToken);
    };
    sync();

    return () => {
      cancelled = true;
    };
  }, [expoPushToken, sessionKnown, isLoggedIn]);

  return null;
};
