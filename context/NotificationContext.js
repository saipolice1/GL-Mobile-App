import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  registerForPushNotificationsAsync,
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
} from '../services/notifications';

const INBOX_KEY = '@notification_inbox';
const MAX_INBOX = 50;
const REMINDER_KEY = '@notif_reminder_last_shown';
const REMINDER_INTERVAL_MS = 48 * 60 * 60 * 1000; // 48 hours

// Save a batch of delivered notifications to the inbox, skipping any that are
// already stored (matched by notification identifier).
async function saveManyToInbox(notifications, { read = false } = {}) {
  try {
    const raw = await AsyncStorage.getItem(INBOX_KEY);
    const existing = raw ? JSON.parse(raw) : [];
    const existingIds = new Set(existing.map(n => n.id));
    const entries = (notifications || [])
      .filter(n => n?.request?.identifier && !existingIds.has(n.request.identifier))
      .map(n => ({
        id: n.request.identifier,
        title: n.request.content.title,
        body: n.request.content.body,
        data: n.request.content.data,
        receivedAt: new Date().toISOString(),
        read,
      }));
    if (entries.length === 0) return existing;
    const updated = [...entries, ...existing].slice(0, MAX_INBOX);
    await AsyncStorage.setItem(INBOX_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.log('Failed to save notifications to inbox:', e);
    return [];
  }
}

async function saveToInbox(notification, options) {
  return saveManyToInbox([notification], options);
}

const NotificationContext = createContext(null);

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider = ({ children, onNotificationTap }) => {
  const [expoPushToken, setExpoPushToken] = useState(null);
  const [notification, setNotification] = useState(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [showPermissionReminder, setShowPermissionReminder] = useState(false);
  const [inbox, setInbox] = useState([]);

  const notificationListener = useRef();
  const responseListener = useRef();

  // Load inbox from storage on mount
  useEffect(() => {
    AsyncStorage.getItem(INBOX_KEY).then(raw => {
      if (raw) setInbox(JSON.parse(raw));
    });
  }, []);

  const clearInbox = async () => {
    await AsyncStorage.removeItem(INBOX_KEY);
    setInbox([]);
  };

  // The inbox can hold order alerts, so it must not be left for the next person who
  // uses this phone. Alerts still in the phone's notification tray go too, because
  // the inbox picks those up again. A failure here must never block signing out.
  const clearForSignOut = async () => {
    try {
      await Notifications.dismissAllNotificationsAsync();
      await Notifications.setBadgeCountAsync(0);
    } catch (e) {
      console.log('Could not clear delivered notifications:', e?.message);
    }
    try {
      await clearInbox();
    } catch (e) {
      console.log('Could not clear the inbox:', e?.message);
      setInbox([]);
    }
  };

  const markAllRead = async () => {
    const updated = inbox.map(n => ({ ...n, read: true }));
    await AsyncStorage.setItem(INBOX_KEY, JSON.stringify(updated));
    setInbox(updated);
  };

  const unreadCount = inbox.filter(n => !n.read).length;

  const dismissReminder = async () => {
    await AsyncStorage.setItem(REMINDER_KEY, String(Date.now()));
    setShowPermissionReminder(false);
  };

  useEffect(() => {
    // Pull in notifications that were delivered while the app was in the
    // background or killed (they never hit the foreground listener).
    const sweepDeliveredNotifications = () => {
      Notifications.getPresentedNotificationsAsync()
        .then(presented => {
          if (presented?.length) {
            saveManyToInbox(presented).then(setInbox);
          }
        })
        .catch(() => {});
    };

    // Clear badge and sweep delivered notifications when app comes to foreground
    const appStateListener = AppState.addEventListener('change', state => {
      if (state === 'active') {
        Notifications.setBadgeCountAsync(0);
        sweepDeliveredNotifications();
      }
    });
    // Also clear and sweep immediately on mount
    Notifications.setBadgeCountAsync(0);
    sweepDeliveredNotifications();

    // Register for push notifications
    registerForPushNotificationsAsync().then(async token => {
      if (token) {
        setExpoPushToken(token);
        setPermissionGranted(true);
        // PushTokenSync registers it with Wix once it knows who is signed in
      } else {
        // Permission denied — show reminder if 48hrs have passed since last dismiss
        const raw = await AsyncStorage.getItem(REMINDER_KEY);
        const lastShown = raw ? parseInt(raw, 10) : 0;
        if (Date.now() - lastShown >= REMINDER_INTERVAL_MS) {
          // Delay so age verification has time to clear first
          setTimeout(() => setShowPermissionReminder(true), 2000);
        }
      }
    });

    // Listen for incoming notifications (foreground)
    notificationListener.current = addNotificationReceivedListener(notification => {
      console.log('Notification received:', notification);
      setNotification(notification);
      saveToInbox(notification).then(setInbox);
    });

    // Listen for notification taps — clear badge on tap
    responseListener.current = addNotificationResponseReceivedListener(response => {
      console.log('Notification tapped:', response);
      Notifications.setBadgeCountAsync(0);
      saveToInbox(response.notification, { read: true }).then(setInbox);
      const data = response.notification.request.content.data;
      if (onNotificationTap) {
        onNotificationTap(data);
      }
    });

    // Handle cold-start: app was killed and user tapped a notification
    Notifications.getLastNotificationResponseAsync().then(response => {
      if (response) {
        console.log('Cold-start notification:', response);
        Notifications.setBadgeCountAsync(0);
        saveToInbox(response.notification, { read: true }).then(setInbox);
        const data = response.notification.request.content.data;
        if (onNotificationTap) {
          onNotificationTap(data);
        }
      }
    });

    return () => {
      appStateListener.remove();
      // Clean up listeners (safely handle Expo Go where removeNotificationSubscription may not exist)
      try {
        if (notificationListener.current && typeof notificationListener.current.remove === 'function') {
          notificationListener.current.remove();
        } else if (notificationListener.current && typeof Notifications.removeNotificationSubscription === 'function') {
          Notifications.removeNotificationSubscription(notificationListener.current);
        }
        if (responseListener.current && typeof responseListener.current.remove === 'function') {
          responseListener.current.remove();
        } else if (responseListener.current && typeof Notifications.removeNotificationSubscription === 'function') {
          Notifications.removeNotificationSubscription(responseListener.current);
        }
      } catch (error) {
        console.log('Notification cleanup error (expected in Expo Go):', error);
      }
    };
  }, [onNotificationTap]);

  const value = {
    expoPushToken,
    notification,
    permissionGranted,
    showPermissionReminder,
    dismissReminder,
    inbox,
    unreadCount,
    clearInbox,
    clearForSignOut,
    markAllRead,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};
