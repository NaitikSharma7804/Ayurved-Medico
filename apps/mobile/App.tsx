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

import type { FirebaseAuthTypes } from '@react-native-firebase/auth';

const firebaseEnabled = process.env.EXPO_PUBLIC_SMS_PROVIDER === 'firebase';

type Tab = 'home' | 'consult' | 'rx' | 'orders' | 'settings';

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [registering, setRegistering] = useState(false);
  const [details, setDetails] = useState({ fullName: '', ageYears: '', state: '', district: '', city: '' });
  const [otpSent, setOtpSent] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const confirmation = React.useRef<FirebaseAuthTypes.ConfirmationResult | null>(null);
  const proof = React.useRef('');
  const lastSent = React.useRef(0);
  async function requestOtp() {
    try {
      if (firebaseEnabled) {
        if (Date.now() - lastSent.current < 60000)
          throw new Error('Please wait one minute before resending.');
        const { default: auth } = await import('@react-native-firebase/auth');
        const number = phone.replace(/[\s-]/g, '').replace(/^(?:\+?91|0)?([6-9]\d{9})$/, '+91$1');
        if (!/^\+91[6-9]\d{9}$/.test(number)) throw new Error('Enter a 10-digit mobile number.');
        proof.current = '';
        confirmation.current = await auth().signInWithPhoneNumber(number);
        lastSent.current = Date.now();
        setOtpSent(true);
        setStatusMsg('Enter your SMS code.');
        return;
      }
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
    if (registering && (!/^\d{1,3}$/.test(details.ageYears) || +details.ageYears < 1 || +details.ageYears > 120)) {
      setStatusMsg('Enter your age in whole years from 1 to 120.');
      return;
    }
    try {
      if (firebaseEnabled && !proof.current) {
        const { default: auth } = await import('@react-native-firebase/auth');
        const credential = await confirmation.current?.confirm(otp);
        if (!credential) throw new Error('Request another code.');
        try {
          proof.current = await credential.user.getIdToken();
        } finally {
          await auth().signOut();
        }
      }
      const res = await mobileApi.post<{
        registrationRequired?: true;
        accessToken: string;
        refreshToken: string;
      }>('/auth/otp/verify', {
        ...(registering ? details : {}),
        phone,
        ...(firebaseEnabled ? { idToken: proof.current } : { code: otp }),
        clientType: 'mobile',
      });
      if (res.registrationRequired) {
        setRegistering(true);
        setStatusMsg('First visit? Complete your details and verify again.');
        return;
      }
      setRegistering(false);
      proof.current = '';
      confirmation.current = null;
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
                {firebaseEnabled && (
                  <Text>
                    By requesting a code you agree that Google receives and stores your number for
                    verification and abuse prevention. SMS charges may apply.
                  </Text>
                )}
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
                {registering &&
                  (['fullName', 'ageYears', 'state', 'district', 'city'] as const).map((field) => (
                    <TextInput
                      key={field}
                      style={styles.input}
                      value={details[field]} keyboardType={field === 'ageYears' ? 'number-pad' : 'default'}
                      placeholder={
                        {
                          fullName: 'Full name', ageYears: 'Age in years (required)',
                          state: 'State',
                          district: 'District',
                          city: 'City, town or village',
                        }[field]
                      }
                      editable={
                        field === 'district'
                          ? details.state.trim().length >= 2
                          : field !== 'city' || details.district.trim().length >= 2
                      }
                      onChangeText={(value) =>
                        setDetails({
                          ...details,
                          [field]: value,
                          ...(field === 'state'
                            ? { district: '', city: '' }
                            : field === 'district'
                              ? { city: '' }
                              : {}),
                        })
                      }
                    />
                  ))}
                <TouchableOpacity
                  onPress={() => {
                    setOtpSent(false);
                    setOtp('');
                    setRegistering(false);
                  }}
                >
                  <Text>Change number or resend</Text>
                </TouchableOpacity>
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
