'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import { startConsultationCall } from '@/lib/consultation-call';
import { webApi } from '@/lib/api';

type Role = 'DOCTOR' | 'PATIENT';
type Route = 'auto' | 'relay' | 'tls';

export default function TestRoom() {
  const [code, setCode] = useState('');
  const [role, setRole] = useState<Role>('PATIENT');
  const [route, setRoute] = useState<Route>('auto');
  const [pending, setPending] = useState(false);
  const [active, setActive] = useState(false);
  const [sound, setSound] = useState(false);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [message, setMessage] = useState('');
  const [path, setPath] = useState('');
  const local = useRef<HTMLVideoElement>(null);
  const remote = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const cleanup = useRef<() => void>(() => {});
  const attempt = useRef(0);

  useEffect(() => {
    const args = new URLSearchParams(location.hash.slice(1));
    if (args.get('code')) {
      setCode(args.get('code')!);
      setRole(args.get('role') === 'doctor' ? 'DOCTOR' : 'PATIENT');
      if (args.get('route') === 'tls') setRoute('tls');
      history.replaceState(null, '', location.pathname);
    }
    const exit = () => {
      attempt.current++;
      cleanup.current();
    };
    window.addEventListener('pagehide', exit);
    return () => {
      window.removeEventListener('pagehide', exit);
      exit();
    };
  }, []);

  async function play() {
    const video = remote.current;
    if (!video?.srcObject) return;
    video.muted = false;
    try {
      await video.play();
      setSound(false);
    } catch {
      video.muted = true;
      setSound(true);
      void video.play().catch(() => {});
    }
  }

  function leave(note = 'Test call ended.') {
    attempt.current++;
    cleanup.current();
    setActive(false);
    setPending(false);
    setMessage(note);
    setPath('');
    setSound(false);
  }

  async function start() {
    const version = ++attempt.current;
    const auth = { role, code: code.trim() };
    let session: string | undefined;
    setPending(true);
    setMessage('Checking the test code…');
    try {
      const { iceServers } = await webApi.post<{ iceServers: RTCIceServer[] }>('/call-test', {
        ...auth,
        action: 'start',
      });
      if (attempt.current !== version) return;
      setMessage('Allow access to your camera and microphone.');
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 20 },
        },
      });
      if (attempt.current !== version) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      local.current!.srcObject = media;
      setActive(true);
      setPending(false);
      setCam(true);
      setMic(true);
      const stop = startConsultationCall({
        doctor: role === 'DOCTOR',
        iceServers,
        local: media,
        route,
        onRoute: setPath,
        onStatus: setMessage,
        onEnd: (replaced) =>
          leave(replaced ? 'This test seat is no longer active.' : 'Call ended.'),
        onRemote: (source) => {
          if (remote.current) {
            remote.current.srcObject = source;
            if (source) void play();
          }
        },
        sync: async (update) => {
          const reply = await webApi.post<{ session: string }>('/call-test', {
            ...auth,
            action: 'sync',
            update,
          });
          if (reply.session) session = reply.session;
          return reply;
        },
      });
      cleanup.current = () => {
        cleanup.current = () => {};
        stop();
        media.getTracks().forEach((t) => t.stop());
        stream.current = null;
        if (local.current) local.current.srcObject = null;
        if (session)
          void webApi
            .post('/call-test', { ...auth, action: 'end', update: { session } })
            .catch(() => {});
      };
    } catch (e) {
      if (version === attempt.current)
        leave(
          e instanceof Error
            ? e.message
            : 'Could not join. Check camera permissions and try again.',
        );
    }
  }

  function toggle(kind: 'audio' | 'video') {
    const tracks = stream.current?.getTracks().filter((t) => t.kind === kind) || [];
    for (const track of tracks) track.enabled = !(kind === 'audio' ? mic : cam);
    if (kind === 'audio') setMic(!mic);
    else setCam(!cam);
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8">
      <h1 className="font-serif text-3xl font-bold text-forest-900">Two-device video test</h1>
      <p className="text-sm">
        Use one device per role. This test is separate from patient records. Please leave out
        medical information.
      </p>
      {!active && (
        <form
          className="card-surface space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void start();
          }}
        >
          <label className="block font-medium">
            Test code
            <input
              type="password"
              autoComplete="off"
              className="mt-2 block w-full rounded-lg border p-3"
              required
              maxLength={80}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <fieldset disabled={pending}>
            <legend>Join as</legend>
            <div className="mt-2 flex gap-3">
              {(['PATIENT', 'DOCTOR'] as const).map((r) => (
                <button
                  type="button"
                  key={r}
                  aria-pressed={role === r}
                  className={'flex-1 ' + (r === role ? 'btn-primary' : 'btn-secondary')}
                  onClick={() => setRole(r)}
                >
                  {r === 'PATIENT' ? 'Patient' : 'Doctor'}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block">
            Connection
            <select
              disabled={pending}
              className="mt-2 block w-full rounded-lg border p-3"
              value={route}
              onChange={(e) => setRoute(e.target.value as Route)}
            >
              <option value="auto">Automatic</option>
              <option value="relay">Relay only</option>
              <option value="tls">TLS only · port 443</option>
            </select>
          </label>
          <button className="btn-primary w-full" disabled={pending}>
            {pending ? 'Joining…' : 'Join test call'}
          </button>
        </form>
      )}
      <div className={active ? 'relative overflow-hidden rounded-2xl bg-forest-950' : 'hidden'}>
        <video autoPlay playsInline ref={remote} className="aspect-[4/3] w-full object-contain" />
        <video
          autoPlay
          muted
          playsInline
          ref={local}
          className="absolute right-3 top-3 w-1/4 rounded-lg border border-white object-cover"
        />
        <div className="absolute bottom-3 left-3 rounded-lg bg-black/70 px-3 py-1 text-sm text-white">
          {role === 'DOCTOR' ? 'Doctor' : 'Patient'} · {path || 'Connecting'}
        </div>
      </div>
      <p role="status" className="text-center font-medium">
        {message || (active ? 'Connected' : '')}
      </p>
      {active && (
        <div className="flex flex-wrap justify-center gap-3">
          {sound && (
            <button className="btn-saffron" onClick={play}>
              Tap to hear
            </button>
          )}
          <button className="btn-secondary" onClick={() => toggle('audio')}>
            {mic ? <Mic /> : <MicOff />}
            {mic ? 'Mute' : 'Unmute'}
          </button>
          <button className="btn-secondary" onClick={() => toggle('video')}>
            {cam ? <Video /> : <VideoOff />}
            {cam ? 'Camera off' : 'Camera on'}
          </button>
          <button
            className="flex items-center gap-2 rounded-xl bg-red-700 px-4 py-3 text-white"
            onClick={() => leave()}
          >
            <PhoneOff />
            Leave
          </button>
        </div>
      )}
    </main>
  );
}
