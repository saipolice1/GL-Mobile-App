import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Dimensions,
  Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppReady } from '../../context/AppReadyContext';
import { theme } from '../../styles/theme';


const { width, height } = Dimensions.get('window');

const AGE_VERIFIED_KEY = '@age_verified';

export const AgeVerification = ({ children }) => {
  const [isVerified, setIsVerified] = useState(null); // null = still checking
  const { introComplete, markContentReady } = useAppReady();

  useEffect(() => {
    AsyncStorage.getItem(AGE_VERIFIED_KEY)
      .then(val => setIsVerified(val === 'true'))
      // Can't read the saved answer — ask again rather than let anyone through
      .catch(() => setIsVerified(false));
  }, []);

  // The age gate is the first thing to show, so the intro can make way for it.
  // (Once verified, AppReadySignal does this when the first screen is mounted.)
  useEffect(() => {
    if (isVerified === false) markContentReady();
  }, [isVerified, markContentReady]);

  const handleVerify = async () => {
    await AsyncStorage.setItem(AGE_VERIFIED_KEY, 'true');
    setIsVerified(true);
  };

  const handleExit = () => {
    Linking.openURL('https://www.google.com');
  };

  // Still reading AsyncStorage
  if (isVerified === null) return null;

  // Already verified — render app (loads behind intro overlay)
  if (isVerified) return children;

  // Not verified — wait for intro to finish before showing age gate
  if (!introComplete) return null;

  return (
    <Modal
      visible={!isVerified}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
    >
      <View style={styles.container}>
        <View style={styles.overlay} />
        
        <View style={styles.content}>
          {/* Logo */}
          <View style={styles.logoContainer}>
            <Text style={styles.logoText}>GRAFTON</Text>
            <Text style={styles.logoSubtext}>LIQUOR</Text>
          </View>

          {/* Age Gate Icon */}
          <View style={styles.iconContainer}>
            <Text style={styles.ageText}>18+</Text>
          </View>

          {/* Message */}
          <Text style={styles.title}>Age Verification Required</Text>
          <Text style={styles.subtitle}>
            You must be 18 years or older to enter this site.
          </Text>
          <Text style={styles.description}>
            By entering this site, you agree that you are of legal drinking age in New Zealand.
          </Text>

          {/* Buttons */}
          <View style={styles.buttonContainer}>
            <Pressable
              style={styles.verifyButton}
              onPress={handleVerify}
              accessibilityRole="button"
              accessibilityLabel="I am 18 or older"
            >
              <Text style={styles.verifyButtonText}>
                I am 18 or older
              </Text>
            </Pressable>

            <Pressable
              style={styles.exitButton}
              onPress={handleExit}
              accessibilityRole="button"
              accessibilityLabel="I am under 18"
            >
              <Text style={styles.exitButtonText}>
                I am under 18
              </Text>
            </Pressable>
          </View>

          {/* Legal Notice */}
          <Text style={styles.legalText}>
            It is an offence to supply alcohol to a person under the age of 18 years.
          </Text>
          
          <Text style={styles.licenseText}>
            Licence: 007/OFF/9130/2022{'\n'}
            Guru Krupa Investments Ltd
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
  },
  loadingText: {
    color: theme.colors.text,
    fontSize: 18,
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  content: {
    width: width * 0.9,
    maxWidth: 400,
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: theme.colors.gold,
    letterSpacing: 4,
  },
  logoSubtext: {
    fontSize: 16,
    color: theme.colors.textSecondary,
    letterSpacing: 8,
    marginTop: 4,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 3,
    borderColor: theme.colors.gold,
  },
  ageText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: theme.colors.gold,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: theme.colors.text,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: theme.colors.text,
    textAlign: 'center',
    marginBottom: 10,
  },
  description: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: 25,
    lineHeight: 20,
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  verifyButton: {
    backgroundColor: theme.colors.gold,
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  verifyButtonText: {
    color: theme.colors.primary,
    fontSize: 18,
    fontWeight: 'bold',
  },
  exitButton: {
    backgroundColor: 'transparent',
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.textMuted,
    width: '100%',
    alignItems: 'center',
  },
  exitButtonText: {
    color: theme.colors.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  legalText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginTop: 20,
    fontStyle: 'italic',
  },
  licenseText: {
    fontSize: 10,
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginTop: 15,
    lineHeight: 16,
  },
});

export default AgeVerification;
