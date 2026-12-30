// Run with tsx and @roamhq/wrtc installed in an isolated local test directory.
// This test forces TURN on both peers. It never opens a camera or microphone.
const wrtc = require('@roamhq/wrtc');
Object.assign(global, {
  RTCPeerConnection: class extends wrtc.RTCPeerConnection {
    constructor(config) {
      super({ ...config, iceTransportPolicy: 'relay' });
      this.onicecandidateerror = (e) => {
        if (e.errorCode === 486) console.warn('Relay allocation limit reached');
      };
    }
  },
  MediaStream: wrtc.MediaStream,
});
const { RTCAudioSource, RTCVideoSource, RTCAudioSink, RTCVideoSink } = wrtc.nonstandard;
const root = process.cwd();
process.loadEnvFile('.env');
if (
  new URL(process.env.DATABASE_URL).hostname !== 'localhost' ||
  !process.env.DATABASE_URL.includes('/pamch_dev')
)
  throw Error('local only');
const { startConsultationCall } = require(root + '/apps/web/src/lib/consultation-call.ts');
const { ConsultationsService } = require(
  root + '/apps/api/dist/src/modules/consultations/consultations.service.js',
);
const { CryptoService } = require(root + '/apps/api/dist/src/common/crypto.service.js');
const db = new (require(root + '/apps/api/node_modules/@prisma/client').PrismaClient)();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const done = Error('rollback');
async function run(tx) {
  const patient = await tx.patientProfile.findFirstOrThrow({ select: { id: true, userId: true } });
  const doctor = await tx.doctorProfile.findFirstOrThrow({
    where: { isVerifiedByAdmin: true },
    select: { userId: true },
  });
  const users = [
    { id: patient.userId, roles: ['PATIENT'] },
    { id: doctor.userId, roles: ['DOCTOR'] },
  ];
  const { id } = await tx.consultation.create({
    data: {
      patientId: patient.id,
      consentId: 'temporary-test',
      patientAgeYears: 32,
      status: 'WAITING',
      symptomsEnc: 'test',
      allergiesEnc: 'test',
      currentMedicinesEnc: 'test',
    },
  });
  const services = users.map(
    () => new ConsultationsService(tx, new CryptoService(), { log: async () => {} }),
  );
  let received = [],
    stops = [],
    sinks = [[], []],
    ended = false;
  const streams = users.map((_, i) => {
    const a = new RTCAudioSource(),
      v = new RTCVideoSource();
    const stream = new MediaStream([a.createTrack(), v.createTrack()]);
    setInterval(
      () =>
        a.onData({
          samples: Int16Array.from(
            { length: 480 },
            (_, x) => Math.sin((x * 2 * Math.PI * (i ? 600 : 400)) / 48000) * 10000,
          ),
          sampleRate: 48000,
          bitsPerSample: 16,
          channelCount: 1,
          numberOfFrames: 480,
        }),
      10,
    );
    setInterval(
      () =>
        v.onFrame({
          width: 160,
          height: 120,
          data: new Uint8ClampedArray(160 * 120 * 1.5).fill(i ? 180 : 80),
        }),
      60,
    );
    return stream;
  });
  async function join(i) {
    const { iceServers } = await services[i].issueVideoToken(id, users[i]);
    if (!iceServers.some((s) => s.credential)) throw Error('No relay');
    stops[i] = startConsultationCall({
      doctor: i === 1,
      iceServers,
      local: streams[i],
      sync: async (update) => {
        try {
          if (update.state)
            for (const c of update.state.candidates) {
              if (!c.candidate.includes(' typ relay')) throw Error('direct connection unexpected');
            }
          return await services[i].postRtcSignal(id, users[i], JSON.parse(JSON.stringify(update)));
        } catch (e) {
          console.error('Signal failed', e.message);
          process.exit(1);
        }
      },
      onRemote: (remote) => {
        sinks[i].forEach((x) => x.stop());
        sinks[i] = [];
        const r = (received[i] = { audio: 0, video: 0 });
        if (!remote) return;
        for (const t of remote.getTracks()) {
          if (t.kind === 'audio') {
            const sink = new RTCAudioSink(t);
            sink.ondata = (d) => {
              if (d.samples.some((x) => Math.abs(x) > 300)) r.audio++;
            };
            sinks[i].push(sink);
          } else {
            const sink = new RTCVideoSink(t);
            sink.onframe = ({ frame }) => {
              if (Math.abs(frame.data[0] - (i ? 80 : 180)) < 10) r.video++;
            };
            sinks[i].push(sink);
          }
        }
      },
      onStatus: (msg) => console.log(i, msg),
      onEnd: () => {
        ended = true;
      },
    });
  }
  async function verify() {
    for (let n = 0; n < 55; n++) {
      await pause(250);
      if (received.filter((r) => r.video >= 4 && r.audio >= 8).length === 2) {
        console.log('received', received);
        return;
      }
    }
    stops.forEach((s) => s());
    await pause(800);
    console.log(received);
    throw Error('missing media');
  }
  const first = Number(process.argv[2] || 0);
  await join(first);
  await pause(1000);
  await join(1 - first);
  await verify();
  stops[first]();
  await pause(200);
  await join(first);
  await verify();
  await services[1].endConsultation(id, users[1]);
  await pause(2600);
  if (!ended || (await tx.rtcPeer.count({ where: { consultationId: id } }))) throw Error('hangup');
  stops.forEach((s) => s());
  await pause(800);
  console.log('clean hangup');
  throw done;
}
db.$transaction(run, { timeout: 50000 }).catch((e) => {
  if (e !== done) {
    console.error(e);
    process.exit(1);
  }
  console.log('test rolled back');
  process.exit(0);
});
