import React, { useState } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@pamch/design-tokens';
import { EMERGENCY_NUMBERS, INSTITUTION_FACTS } from '@pamch/shared-types';
import { clearTokens, mobileApi, saveTokens } from './src/api';

type Tab = 'home' | 'consult' | 'rx' | 'orders' | 'settings';

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  async function requestOtp() {
    try {
      const res = await mobileApi.post<{ message: string; devOtp?: string }>('/auth/otp/request', {
        phone,
      });
      setOtpSent(true);
      setStatusMsg(res.devOtp ? `${res.message} (Sandbox OTP: ${res.devOtp})` : res.message);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Unable to send OTP.');
    }
  }

  async function verifyOtp() {
    try {
      const res = await mobileApi.post<{ accessToken: string; refreshToken: string }>(
        '/auth/otp/verify',
        { phone, code: otp, clientType: 'mobile' },
      );
      await saveTokens(res.accessToken, res.refreshToken);
      setSignedIn(true);
      setStatusMsg('Signed in securely using device keychain.');
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Invalid OTP.');
    }
  }

  function confirmAccountDeletion() {
    Alert.alert(
      'Delete Account',
      'This will deactivate your account and remove personal identifiers (DPDP Act erasure). Legally mandated clinical/invoice logs are retained as required by law.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            try {
              await mobileApi.delete('/privacy/account');
              await clearTokens();
              setSignedIn(false);
              setStatusMsg('Account deletion completed.');
            } catch (e) {
              setStatusMsg(e instanceof Error ? e.message : 'Sign in first to delete account.');
            }
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.emergencyBar}>
        <Text style={styles.emergencyText}>
          Emergency? Call {EMERGENCY_NUMBERS.ambulance} or {EMERGENCY_NUMBERS.nationalEmergency}
        </Text>
      </View>

      <View style={styles.header}>
        <Text style={styles.brand}>{INSTITUTION_FACTS.shortName}</Text>
        <Text style={styles.subtitle}>{INSTITUTION_FACTS.name}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {tab === 'home' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Patient Mobile OTP Sign In</Text>
            {signedIn ? (
              <Text style={styles.text}>Authenticated via SecureStore bearer session.</Text>
            ) : !otpSent ? (
              <>
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+919876543210"
                  keyboardType="phone-pad"
                />
                <TouchableOpacity style={styles.btn} onPress={requestOtp}>
                  <Text style={styles.btnText}>Send 5-Min OTP</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TextInput
                  style={styles.input}
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="6-digit OTP"
                  keyboardType="number-pad"
                  maxLength={6}
                />
                <TouchableOpacity style={styles.btn} onPress={verifyOtp}>
                  <Text style={styles.btnText}>Verify & Sign In</Text>
                </TouchableOpacity>
              </>
            )}
            {statusMsg ? <Text style={styles.status}>{statusMsg}</Text> : null}
          </View>
        )}

        {tab === 'consult' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Free Consultation (₹0)</Text>
            <Text style={styles.text}>
              Follows ASU Telemedicine Practice Guidelines (2020). Calls run over LiveKit WebRTC
              with recording OFF by default. Zero medicine purchase requirement.
            </Text>
          </View>
        )}

        {tab === 'rx' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Signed e-Prescriptions</Text>
            <Text style={styles.text}>
              View your tamper-evident prescriptions and verify authenticity via QR token against
              GET /api/v1/prescriptions/verify/:qrToken.
            </Text>
          </View>
        )}

        {tab === 'orders' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Pharmacy Orders</Text>
            <Text style={styles.text}>
              Online ordering stays OFF until PHARMACY_STORE_LIVE is enabled after licence
              verification. Schedule E(1) items strictly require prescriptions.
            </Text>
          </View>
        )}

        {tab === 'settings' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Privacy & Account (DPDP Act)</Text>
            <Text style={styles.text}>
              Withdraw consent, export your data, or permanently delete your account inside the app
              (Google Play & Apple App Store compliant).
            </Text>
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: colors.semantic.danger, marginTop: 12 }]}
              onPress={confirmAccountDeletion}
            >
              <Text style={styles.btnText}>Delete My Account</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
        {(['home', 'consult', 'rx', 'orders', 'settings'] as Tab[]).map((key) => (
          <TouchableOpacity key={key} onPress={() => setTab(key)} style={styles.tabItem}>
            <Text style={[styles.tabText, tab === key && styles.tabActive]}>
              {key.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream[100] },
  emergencyBar: { backgroundColor: colors.forest[950], padding: 8, alignItems: 'center' },
  emergencyText: { color: colors.saffron[100], fontSize: 12, fontWeight: '600' },
  header: { backgroundColor: colors.forest[900], padding: 20 },
  brand: { color: '#FFFFFF', fontSize: 22, fontWeight: '700' },
  subtitle: { color: colors.cream[100], fontSize: 13, marginTop: 2 },
  body: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cream[300],
    padding: 18,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.forest[900], marginBottom: 8 },
  text: { fontSize: 14, color: colors.ink[700], lineHeight: 20 },
  input: {
    borderWidth: 1,
    borderColor: colors.cream[300],
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    fontSize: 15,
  },
  btn: {
    backgroundColor: colors.forest[900],
    padding: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  status: { marginTop: 10, fontSize: 12, color: colors.forest[800] },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.cream[300],
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabText: { fontSize: 11, fontWeight: '600', color: colors.ink[500] },
  tabActive: { color: colors.forest[900], fontWeight: '800' },
});
