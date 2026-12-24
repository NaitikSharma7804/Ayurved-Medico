'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneOff,
  ShieldCheck,
  Video,
  VideoOff,
} from 'lucide-react';
import { EMERGENCY_NUMBERS } from '@pamch/shared-types';
import { useAuth } from '@/components/AuthProvider';
import { webApi } from '@/lib/api';

interface VideoTokenPayload {
  provider: string;
  roomName: string;
  recordingEnabled: boolean;
  sandboxNotice?: string;
}

function FreeConsultationInner() {
  const router = useRouter();
  const { user: authUser, setUser: setAuthUser } = useAuth();
  const isDoctorViewer = Boolean(authUser?.roles?.includes('DOCTOR'));
  const isAdminOnly = Boolean(
    authUser?.roles?.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(r)),
  ) && !isDoctorViewer;
  const searchParams = useSearchParams();
  const joinId = searchParams.get('join');
  const [userName, setUserName] = useState<string | null>(null);
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [form, setForm] = useState({
    patientAgeYears: 30,
    guardianName: '',
    guardianRelation: '',
    patientIdentityConfirmed: false,
    consentAccepted: false,
    symptoms: '',
    medicalHistory: '',
    allergies: '',
    currentMedicines: '',
    isPregnantOrBreastfeeding: false,
    emergencyChestPain: false,
    emergencyBreathingDifficulty: false,
    emergencySevereBleeding: false,
    emergencyUnconsciousOrStroke: false,
    emergencySuicidalThoughts: false,
  });

  const [stage, setStage] = useState<'intake' | 'emergency' | 'video' | 'ended'>('intake');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [videoInfo, setVideoInfo] = useState<VideoTokenPayload | null>(null);
  const [consultationId, setConsultationId] = useState<string | null>(null);

  // Local + Remote WebRTC media controls
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastSignalIdRef = useRef<number>(0);
  const [camOn, setCamOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [mediaNote, setMediaNote] = useState('');

  useEffect(() => {
    setUserName(authUser?.fullName ?? null);
  }, [authUser?.fullName]);

  useEffect(() => {
    if (joinId) {
      setSubmitting(true);
      setError('');
      webApi
        .post<VideoTokenPayload>(`/consultations/${encodeURIComponent(joinId)}/video-token`)
        .then((token) => {
          setConsultationId(joinId);
          setVideoInfo(token);
          setStage('video');
        })
        .catch((err) => {
          const msg =
            err instanceof Error
              ? err.message
              : 'Unable to join video room. Please sign in and try again.';
          if (msg.toLowerCase().includes('ended')) {
            setConsultationId(joinId);
            setStage('ended');
          } else {
            setError(msg);
          }
        })
        .finally(() => setSubmitting(false));
    }

    return () => {
      stopMedia();
    };
  }, [joinId]);

  function stopMedia() {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    setCamOn(false);
    setMicOn(false);
    setRemoteConnected(false);
  }

  async function startCamera(): Promise<MediaStream | null> {
    if (streamRef.current) return streamRef.current;
    setMediaNote('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCamOn(true);
      setMicOn(true);
      if (pcRef.current) {
        const senders = pcRef.current.getSenders();
        for (const track of stream.getTracks()) {
          if (!senders.some((s) => s.track?.kind === track.kind)) {
            pcRef.current.addTrack(track, stream);
          }
        }
      }
      return stream;
    } catch {
      setMediaNote('Camera/microphone permission denied or unavailable on this device.');
      return null;
    }
  }

  // Real two-way WebRTC peer connection using API signaling (zero recording)
  useEffect(() => {
    if (stage !== 'video' || !consultationId || !authUser) return;
    let cancelled = false;
    lastSignalIdRef.current = 0;

    const sendSignal = async (type: 'join' | 'offer' | 'answer' | 'ice' | 'bye', data?: unknown) => {
      try {
        await webApi.post(`/consultations/${encodeURIComponent(consultationId)}/rtc-signal`, {
          type,
          data,
        });
      } catch {
        // transient network hiccup
      }
    };

    const initRtc = async () => {
      const stream = await startCamera();
      if (cancelled) return;

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      pcRef.current = pc;

      if (stream) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      }

      pc.ontrack = (event) => {
        if (remoteVideoRef.current && event.streams[0]) {
          remoteVideoRef.current.srcObject = event.streams[0];
          setRemoteConnected(true);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setRemoteConnected(true);
        } else if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
          setRemoteConnected(false);
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal('ice', event.candidate.toJSON());
        }
      };

      const sendOffer = async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sendSignal('offer', offer);
        } catch {
          // ignore if closed
        }
      };

      if (isDoctorViewer) {
        await sendOffer();
      } else {
        await sendSignal('join');
      }

      pollTimerRef.current = setInterval(async () => {
        if (cancelled) return;
        try {
          const res = await webApi.get<{
            signals: Array<{ id: number; type: string; data?: unknown }>;
          }>(
            `/consultations/${encodeURIComponent(consultationId)}/rtc-signal?after=${lastSignalIdRef.current}`,
          );
          for (const sig of res.signals) {
            if (sig.id > lastSignalIdRef.current) lastSignalIdRef.current = sig.id;
            if (sig.type === 'join' && isDoctorViewer) {
              await sendOffer();
            } else if (sig.type === 'offer' && !isDoctorViewer && sig.data) {
              await pc.setRemoteDescription(new RTCSessionDescription(sig.data as RTCSessionDescriptionInit));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await sendSignal('answer', answer);
            } else if (sig.type === 'answer' && isDoctorViewer && sig.data) {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(sig.data as RTCSessionDescriptionInit));
              }
            } else if (sig.type === 'ice' && sig.data) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(sig.data as RTCIceCandidateInit));
              } catch {
                // ignore out-of-order candidate
              }
            } else if (sig.type === 'bye') {
              stopMedia();
              if (isDoctorViewer && consultationId) {
                router.push(`/portal?prescribe=${encodeURIComponent(consultationId)}`);
              } else {
                setStage('ended');
              }
              return;
            }
          }
        } catch {
          // keep polling
        }
      }, 1000);
    };

    initRtc();

    return () => {
      cancelled = true;
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
    };
  }, [stage, consultationId, authUser?.id, isDoctorViewer]);

  function toggleCam() {
    if (!streamRef.current) {
      startCamera();
      return;
    }
    streamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !camOn;
    });
    setCamOn((v) => !v);
  }

  function toggleMic() {
    if (!streamRef.current) {
      startCamera();
      return;
    }
    streamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !micOn;
    });
    setMicOn((v) => !v);
  }

  async function sendOtp(e: React.FormEvent) {
    e.preventDefault();
    setAuthMsg('');
    try {
      const res = await webApi.post<{ message: string; devOtp?: string }>('/auth/otp/request', {
        phone,
      });
      setOtpSent(true);
      setDevOtp(res.devOtp || '');
      setAuthMsg(res.message);
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : 'Unable to send OTP.');
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setAuthMsg('');
    try {
      const res = await webApi.post<{
        user: {
          id: string;
          email: string | null;
          phone: string | null;
          fullName: string;
          roles: ('PATIENT' | 'DOCTOR' | 'SUPER_ADMIN')[];
          mfaEnabled: boolean;
        };
      }>('/auth/otp/verify', {
        phone,
        code: otp,
        clientType: 'web',
      });
      setUserName(res.user.fullName);
      setAuthUser(res.user);
      setAuthMsg('');
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : 'Invalid OTP.');
    }
  }

  const hasEmergency =
    form.emergencyChestPain ||
    form.emergencyBreathingDifficulty ||
    form.emergencySevereBleeding ||
    form.emergencyUnconsciousOrStroke ||
    form.emergencySuicidalThoughts;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (hasEmergency) {
      setStage('emergency');
      return;
    }
    if (!userName) {
      setError('Please sign in with your mobile OTP above before starting the video call.');
      return;
    }
    if (!form.consentAccepted) {
      setError('Explicit teleconsultation consent is required before proceeding.');
      return;
    }
    if (!form.patientIdentityConfirmed) {
      setError('Please confirm patient identity and age (no anonymous consultations).');
      return;
    }
    if (form.patientAgeYears < 18 && (!form.guardianName.trim() || !form.guardianRelation.trim())) {
      setError('Guardian name and relation are mandatory for patients under 18 years old.');
      return;
    }

    setSubmitting(true);
    try {
      const consent = await webApi.post<{ id: string }>('/privacy/consents', {
        purpose: 'TELECONSULTATION',
        policyVersion: '1.0',
        granted: true,
        guardianName: form.patientAgeYears < 18 ? form.guardianName : undefined,
        guardianRelation: form.patientAgeYears < 18 ? form.guardianRelation : undefined,
      });

      const created = await webApi.post<{ outcome: string; consultationId: string }>(
        '/consultations/intake',
        {
          symptoms: form.symptoms,
          medicalHistory: form.medicalHistory,
          allergies: form.allergies || 'None reported',
          currentMedicines: form.currentMedicines || 'None reported',
          isPregnantOrBreastfeeding: form.isPregnantOrBreastfeeding,
          patientAgeYears: form.patientAgeYears,
          patientIdentityConfirmed: true,
          guardianName: form.patientAgeYears < 18 ? form.guardianName : undefined,
          guardianRelation: form.patientAgeYears < 18 ? form.guardianRelation : undefined,
          emergencyChestPain: form.emergencyChestPain,
          emergencyBreathingDifficulty: form.emergencyBreathingDifficulty,
          emergencySevereBleeding: form.emergencySevereBleeding,
          emergencyUnconsciousOrStroke: form.emergencyUnconsciousOrStroke,
          emergencySuicidalThoughts: form.emergencySuicidalThoughts,
          consentId: consent.id,
        },
      );

      if (created.outcome === 'EMERGENCY_STOP') {
        setStage('emergency');
        return;
      }

      setConsultationId(created.consultationId);
      const token = await webApi.post<VideoTokenPayload>(
        `/consultations/${created.consultationId}/video-token`,
      );
      setVideoInfo(token);
      setStage('video');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start consultation.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <header className="space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-900">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {isDoctorViewer ? 'Doctor Video Room · Calls Not Recorded' : 'Private Video Consultation · Calls Not Recorded'}
        </span>
        <h1 className="font-serif text-3xl font-bold text-forest-900">
          {isDoctorViewer ? 'Doctor Consultation Video Room' : 'Online Ayurvedic Video Consultation'}
        </h1>
        <p className="text-sm text-ink-700">
          {isDoctorViewer
            ? 'Speak with your patient privately. Click End Call when done to go straight to Prescribe Medicines.'
            : "Speak directly with a registered Ayurveda practitioner under India's Telemedicine Practice Guidelines. Complimentary consultation with no obligation to purchase medicines."}
        </p>
      </header>

      {stage === 'emergency' ? (
        <div
          role="alert"
          className="rounded-2xl border-2 border-red-600 bg-red-50 p-6 text-red-900"
        >
          <div className="flex items-center gap-2 text-lg font-bold">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            STOP — Seek Emergency Care Immediately
          </div>
          <p className="mt-2 text-sm">
            Based on the emergency symptoms selected, online consultation has been stopped. Call{' '}
            <strong>{EMERGENCY_NUMBERS.ambulance} (Ambulance)</strong> or{' '}
            <strong>{EMERGENCY_NUMBERS.nationalEmergency} (Emergency)</strong> right away.
          </p>
          <button
            type="button"
            onClick={() => setStage('intake')}
            className="mt-4 rounded-xl border border-red-700 px-4 py-2 text-sm font-semibold"
          >
            Return to Intake Form
          </button>
        </div>
      ) : stage === 'video' ? (
        <section className="space-y-5">
          <div className="overflow-hidden rounded-3xl border border-forest-800 bg-forest-950 p-5 text-white shadow-xl">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
                <span className="font-semibold">
                  Room Ready · {videoInfo?.roomName || 'pamch-consult'}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
                <VideoOff className="h-3.5 w-3.5" aria-hidden="true" />
                Recording: OFF
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {/* Remote participant live WebRTC video / waiting panel */}
              <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-forest-900 text-center">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className={`h-full w-full object-cover ${remoteConnected ? 'block' : 'hidden'}`}
                />
                {remoteConnected ? (
                  <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-md bg-black/65 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {isDoctorViewer ? 'Patient (LIVE)' : 'Doctor (LIVE)'}
                  </span>
                ) : (
                  <div className="p-6">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-saffron-500 bg-forest-800 font-serif text-xl font-bold">
                      {isDoctorViewer ? 'Pt' : 'Dr'}
                    </div>
                    <p className="mt-3 font-serif text-lg font-semibold">
                      {isDoctorViewer ? 'Patient' : 'Registered Ayurveda Practitioner'}
                    </p>
                    <p className="mt-1 text-xs text-cream-100/75">
                      {isDoctorViewer ? 'Waiting for patient to join' : 'Waiting for doctor to join'}
                    </p>
                  </div>
                )}
              </div>

              {/* Local camera preview */}
              <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/60">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${camOn ? 'block' : 'hidden'}`}
                />
                <span className="absolute bottom-2.5 left-2.5 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                  You ({isDoctorViewer ? 'Doctor' : 'Patient'})
                </span>
                {!camOn && (
                  <div className="text-center text-xs text-cream-100/80">
                    <Video className="mx-auto mb-2 h-8 w-8 opacity-60" aria-hidden="true" />
                    <p>Click &quot;Start Camera&quot; below to preview your video</p>
                  </div>
                )}
              </div>
            </div>

            {mediaNote && (
              <p className="mt-3 text-center text-xs text-saffron-100">{mediaNote}</p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={toggleCam}
                className="inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/25"
              >
                {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                {camOn ? 'Camera On' : 'Start Camera'}
              </button>
              <button
                type="button"
                onClick={toggleMic}
                className="inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/25"
              >
                {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                {micOn ? 'Mic On' : 'Unmute Mic'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const activeId = consultationId;
                  if (activeId) {
                    await webApi
                      .post(`/consultations/${encodeURIComponent(activeId)}/end`)
                      .catch(() => undefined);
                  }
                  stopMedia();
                  if (isDoctorViewer && activeId) {
                    router.push(`/portal?prescribe=${encodeURIComponent(activeId)}`);
                  } else {
                    setStage('ended');
                  }
                }}
                className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold hover:bg-red-700"
              >
                <PhoneOff className="h-4 w-4" />
                End Call
              </button>
            </div>

            <p className="mt-4 text-center text-[11px] text-cream-100/55">
              Secure encrypted video room · ID: {consultationId}
            </p>
          </div>

          {isDoctorViewer ? (
            <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-5">
              <p className="text-sm text-ink-700">
                When your consultation finishes, click <strong>End Call</strong> above to open the{' '}
                <strong>Prescribe Medicines</strong> form for this patient.
              </p>
              <Link href="/portal" className="btn-secondary">Back to Doctor Desk</Link>
            </div>
          ) : (
            <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-5">
              <p className="text-sm text-ink-700">
                After your consultation, your signed e-prescription appears in{' '}
                <strong>My Orders &amp; Rx</strong>. You may also browse home-delivered medicines.
              </p>
              <div className="flex gap-2">
                <Link href="/portal" className="btn-secondary">My Orders &amp; Rx</Link>
                <Link href="/pharmacy" className="btn-primary">Order Medicines Home</Link>
              </div>
            </div>
          )}
        </section>
      ) : stage === 'ended' ? (
        <section className="card-surface space-y-4 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-forest-50 text-forest-900">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="font-serif text-2xl font-bold text-forest-900">
            Consultation Completed
          </h2>
          <p className="mx-auto max-w-md text-sm text-ink-700">
            {isDoctorViewer
              ? 'This consultation has ended. Open your Doctor Desk to issue or review the signed e-prescription.'
              : "The video call has ended and your consultation status is now COMPLETED. Your doctor's signed e-prescription will appear inside My Orders & Rx as soon as it is issued."}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {isDoctorViewer ? (
              <Link href={consultationId ? `/portal?prescribe=${encodeURIComponent(consultationId)}` : '/portal'} className="btn-primary">
                Prescribe Medicines
              </Link>
            ) : (
              <>
                <Link href="/portal" className="btn-primary">View My Orders &amp; Rx</Link>
                <Link href="/pharmacy" className="btn-secondary">Order Medicines</Link>
              </>
            )}
          </div>
        </section>
      ) : isAdminOnly ? (
        <section className="card-surface space-y-4 p-8 text-center">
          <h2 className="font-serif text-2xl font-bold text-forest-900">
            Admin Account Signed In
          </h2>
          <p className="mx-auto max-w-md text-sm text-ink-700">
            Video consultations are restricted to patients and verified doctors. Use the Admin
            Console to manage orders, settings, and audit logs.
          </p>
          <div className="pt-2">
            <Link href="/admin" className="btn-primary">Open Admin Console</Link>
          </div>
        </section>
      ) : isDoctorViewer ? (
        <section className="card-surface space-y-4 p-8 text-center">
          <h2 className="font-serif text-2xl font-bold text-forest-900">
            Doctor Consultation Desk
          </h2>
          <p className="mx-auto max-w-md text-sm text-ink-700">
            Open your consultation queue to join waiting patients or issue signed e-prescriptions
            for completed calls.
          </p>
          <div className="pt-2">
            <Link href="/portal" className="btn-primary">Open Doctor Desk</Link>
          </div>
        </section>
      ) : (
        <div className="space-y-5">
          {/* Quick inline OTP login */}
          <section className="card-surface p-5">
            {userName ? (
              <p className="text-sm font-semibold text-forest-900">
                Signed in as {userName} — ready to start your free video consultation.
              </p>
            ) : !otpSent ? (
              <form onSubmit={sendOtp} className="flex flex-wrap items-end gap-3">
                <div className="min-w-[220px] flex-1">
                  <label className="block text-xs font-semibold text-forest-900">
                    Step 1 — Sign In with Mobile OTP (required, no anonymous consults)
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+919876543210"
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <button type="submit" className="btn-primary">Send OTP</button>
              </form>
            ) : (
              <form onSubmit={verifyOtp} className="flex flex-wrap items-end gap-3">
                <div className="min-w-[180px] flex-1">
                  <label className="block text-xs font-semibold text-forest-900">
                    Enter 6-Digit OTP {devOtp && <span className="text-saffron-700">(Sandbox OTP: {devOtp})</span>}
                  </label>
                  <input
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm tracking-widest"
                  />
                </div>
                <button type="submit" className="btn-primary">Verify OTP</button>
              </form>
            )}
            {authMsg && <p className="mt-2 text-xs text-forest-800">{authMsg}</p>}
          </section>

          <form onSubmit={handleSubmit} className="card-surface space-y-6 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium">Patient Age (Years) *</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  required
                  value={form.patientAgeYears}
                  onChange={(e) => setForm({ ...form, patientAgeYears: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="mt-6 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isPregnantOrBreastfeeding}
                  onChange={(e) => setForm({ ...form, isPregnantOrBreastfeeding: e.target.checked })}
                />
                Currently pregnant or breastfeeding
              </label>
            </div>

            {form.patientAgeYears < 18 && (
              <div className="grid gap-4 rounded-xl border border-saffron-500/40 bg-saffron-100/60 p-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium">Parent / Guardian Full Name *</label>
                  <input
                    required
                    value={form.guardianName}
                    onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Relation to Minor *</label>
                  <input
                    required
                    placeholder="Mother / Father / Legal Guardian"
                    value={form.guardianRelation}
                    onChange={(e) => setForm({ ...form, guardianRelation: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium">Main Symptoms *</label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  placeholder="Describe your concern briefly for the doctor"
                  value={form.symptoms}
                  onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium">Known Allergies</label>
                  <input
                    placeholder="None reported"
                    value={form.allergies}
                    onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Current Medicines</label>
                  <input
                    placeholder="None reported"
                    value={form.currentMedicines}
                    onChange={(e) => setForm({ ...form, currentMedicines: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl bg-forest-50 p-4 text-sm text-ink-900">
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={form.patientIdentityConfirmed}
                  onChange={(e) => setForm({ ...form, patientIdentityConfirmed: e.target.checked })}
                />
                <span>I confirm my identity and age are accurate.</span>
              </label>
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={form.consentAccepted}
                  onChange={(e) => setForm({ ...form, consentAccepted: e.target.checked })}
                />
                <span>
                  I consent to secure teleconsultation processing (DPDP Act 2023). Calls are not
                  recorded by default.
                </span>
              </label>
            </div>

            {error && <p className="text-sm font-medium text-red-700">{error}</p>}

            <button type="submit" disabled={submitting} className="btn-primary w-full gap-2 !py-3">
              <Video className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Entering Video Room...' : 'Enter Video Consultation Room'}
            </button>
            <p className="text-center text-xs text-ink-500">
              Online consultation is for non-emergency care only. For emergencies, visit your
              nearest hospital or dial India&apos;s national helpline (108 / 112).
            </p>
          </form>
        </div>
      )}
    </div>
  );
}

export default function FreeConsultationPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-12">
          <div className="card-surface h-48 animate-pulse bg-cream-200/70" />
        </div>
      }
    >
      <FreeConsultationInner />
    </Suspense>
  );
}
