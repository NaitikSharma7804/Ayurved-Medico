type Snapshot = {
  tls?: boolean;
  target: string;
  description: RTCSessionDescriptionInit;
  candidates: RTCIceCandidateInit[];
};
type Update = { seen?: string; session?: string; state?: Snapshot };
type Reply = {
  version?: string;
  session: string;
  peer?: string;
  state?: Snapshot;
  ended?: boolean;
  replaced?: boolean;
};
export type CallStats = {
  route: string;
  fps: number | null;
  framesDecoded: number | null;
  packetLoss: number | null;
  rttMs: number | null;
};

type Options = {
  doctor: boolean;
  local: MediaStream;
  iceServers: RTCIceServer[];
  sync: (update: Update) => Promise<Reply>;
  route?: 'auto' | 'relay' | 'tls';
  onRoute?: (label: string) => void;
  onStats?: (stats: CallStats) => void;
  onRemote: (stream: MediaStream | null) => void;
  onStatus: (message: string) => void;
  onEnd: (replaced: boolean) => void;
};

// Only the doctor offers. A fresh session on either side invalidates old SDP and ICE.
export function startConsultationCall(options: Options) {
  let seen: string | undefined;
  let session: string | undefined;
  let peer: string | undefined;
  let pc: RTCPeerConnection | undefined;
  let description: RTCSessionDescriptionInit | undefined;
  let candidates: RTCIceCandidateInit[] = [];
  let applied = 0;
  let dirty = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  let started = 0;
  let disconnected = 0;
  let attempts = 0;
  let failures = 0;
  const tlsServers = options.iceServers.flatMap((server) => {
    const urls = [server.urls].flat().filter((url) => /^turns:/i.test(url));
    return urls.length ? [{ ...server, urls }] : [];
  });
  const automatic = (!options.route || options.route === 'auto') && tlsServers.length > 0;
  let tls = options.route === 'tls';
  let requestTls = false;

  async function reportRoute(connection: RTCPeerConnection) {
    if ((!options.onRoute && !options.onStats) || connection.connectionState !== 'connected') return;
    try {
      const stats = await connection.getStats();
      let routeLabel = '';
      let rttMs: number | null = null;
      let fps: number | null = null;
      let framesDecoded: number | null = null;
      let packetLoss: number | null = null;

      stats.forEach((row) => {
        if (connection !== pc) return;
        if (row.type === 'transport' && row.selectedCandidatePairId) {
          const pair = stats.get(row.selectedCandidatePairId);
          if (pair?.currentRoundTripTime !== undefined) {
            rttMs = Math.round(pair.currentRoundTripTime * 1000);
          }
          const local = stats.get(pair?.localCandidateId);
          const remote = stats.get(pair?.remoteCandidateId);
          if (local && remote) {
            const protocol = local.relayProtocol?.toUpperCase();
            routeLabel =
              local.candidateType === 'relay'
                ? 'Relay' + (protocol ? ' · ' + protocol : '')
                : remote.candidateType === 'relay'
                  ? 'Remote relay'
                  : 'Direct';
          }
        }
        if (row.type === 'inbound-rtp' && row.kind === 'video') {
          if (typeof row.framesPerSecond === 'number') fps = Math.round(row.framesPerSecond);
          if (typeof row.framesDecoded === 'number') framesDecoded = row.framesDecoded;
          if (typeof row.packetsLost === 'number') packetLoss = row.packetsLost;
        }
      });

      if (routeLabel) options.onRoute?.(routeLabel);
      if (options.onStats && (routeLabel || rttMs !== null || fps !== null)) {
        options.onStats({ route: routeLabel || 'Connecting', fps, framesDecoded, packetLoss, rttMs });
      }
      if (typeof window !== 'undefined') {
        let audioPacketsReceived = 0;
        let audioBytesReceived = 0;
        let audioEnergy = 0;
        let videoBytesReceived = 0;
        let videoFramesDecoded = 0;
        let videoFramesRendered = 0;
        let outboundAudioPackets = 0;
        let outboundVideoBytes = 0;
        let relayProtocol = '';
        let localCandidateType = '';
        let remoteCandidateType = '';
        stats.forEach((row) => {
          if (row.type === 'inbound-rtp' && row.kind === 'audio') {
            audioPacketsReceived += row.packetsReceived || 0;
            audioBytesReceived += row.bytesReceived || 0;
            audioEnergy = Math.max(audioEnergy, row.totalAudioEnergy || 0);
          }
          if (row.type === 'inbound-rtp' && row.kind === 'video') {
            videoBytesReceived += row.bytesReceived || 0;
            videoFramesDecoded += row.framesDecoded || 0;
            videoFramesRendered += row.framesPerSecond ? Math.round(row.framesPerSecond) : 0;
          }
          if (row.type === 'outbound-rtp' && row.kind === 'audio') {
            outboundAudioPackets += row.packetsSent || 0;
          }
          if (row.type === 'outbound-rtp' && row.kind === 'video') {
            outboundVideoBytes += row.bytesSent || 0;
          }
          if (row.type === 'transport' && row.selectedCandidatePairId) {
            const pair = stats.get(row.selectedCandidatePairId);
            const loc = stats.get(pair?.localCandidateId);
            const rem = stats.get(pair?.remoteCandidateId);
            if (loc) {
              localCandidateType = loc.candidateType || '';
              relayProtocol = loc.relayProtocol || '';
            }
            if (rem) remoteCandidateType = rem.candidateType || '';
          }
        });
        (window as Window & { __pamchRtcStats?: unknown }).__pamchRtcStats = {
          role: options.doctor ? 'DOCTOR' : 'PATIENT',
          connectionState: connection.connectionState,
          iceConnectionState: connection.iceConnectionState,
          route: routeLabel || 'Connecting',
          localCandidateType,
          remoteCandidateType,
          relayProtocol,
          rttMs,
          fps,
          packetLoss,
          videoFramesDecoded,
          videoBytesReceived,
          videoFramesRendered,
          audioPacketsReceived,
          audioBytesReceived,
          audioEnergy,
          outboundAudioPackets,
          outboundVideoBytes,
          updatedAt: Date.now(),
        };
      }
    } catch {
      /* Older browsers may not expose the selected pair. */
    }
  }

  function closePeer() {
    const previous = pc;
    pc = undefined;
    previous?.close();
    peer = undefined;
    description = undefined;
    candidates = [];
    dirty = false;
    applied = 0;
    requestTls = false;
    disconnected = 0;
    options.onRoute?.('');
    options.onRemote(null);
  }
  function stop() {
    stopped = true;
    clearTimeout(timer);
    if (typeof window !== 'undefined') window.removeEventListener('online', handleOnline);
    closePeer();
  }
  async function replaceVideoTrack(track: MediaStreamTrack) {
    if (!pc) return;
    const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
    if (sender) await sender.replaceTrack(track);
  }
  function handleOnline() {
    if (stopped) return;
    clearTimeout(timer);
    failures = 0;
    if (pc && pc.connectionState !== 'connected') {
      options.onStatus('Network restored. Reconnecting…');
    }
    void poll();
  }
  if (typeof window !== 'undefined') window.addEventListener('online', handleOnline);
  function restart() {
    closePeer();
    session = undefined;
    seen = undefined;
    attempts++;
    if (automatic && options.doctor && !tls) {
      tls = true;
      options.onStatus('Switching to a secure TLS relay…');
      return;
    }
    options.onStatus(
      attempts > 2 ? 'Unable to connect. Try another network or tap Reconnect.' : 'Reconnecting...',
    );
  }
  async function publish(connection: RTCPeerConnection, local: RTCSessionDescriptionInit) {
    if (stopped || pc !== connection) return;
    await connection.setLocalDescription(local);
    if (pc === connection) {
      description = local;
      dirty = true;
    }
  }
  async function negotiate(target: string, state?: Snapshot) {
    // The doctor owns restarts. Both sides must gather fresh relay-only candidates.
    if (automatic && !tls && state?.target === session && state?.tls) {
      if (options.doctor) return restart();
      tls = true;
      closePeer();
    }
    if (peer !== target) {
      closePeer();
      peer = target;
      started = Date.now();
      const connection = new RTCPeerConnection({
        iceServers: tls ? tlsServers : options.iceServers,
        iceTransportPolicy: tls || options.route === 'relay' ? 'relay' : 'all',
        bundlePolicy: 'max-bundle',
      });
      pc = connection;
      const remote = new MediaStream();
      options.onStatus('Connecting video and audio...');
      connection.ontrack = ({ track }) => {
        if (connection !== pc) return;
        remote.addTrack(track);
        const show = () => {
          if (pc === connection && connection.connectionState === 'connected')
            options.onRemote(remote);
        };
        track.onunmute = show;
        show();
      };
      connection.onconnectionstatechange = () => {
        if (connection !== pc) return;
        if (connection.connectionState === 'connected') {
          void reportRoute(connection);
          attempts = 0;
          disconnected = 0;
          options.onStatus('');
          if (remote.getTracks().length) options.onRemote(remote);
        } else if (['disconnected', 'failed'].includes(connection.connectionState)) {
          disconnected ||= Date.now();
          options.onStatus('Connection interrupted. Reconnecting...');
        }
      };
      connection.oniceconnectionstatechange = () => {
        if (connection.iceConnectionState === 'completed') void reportRoute(connection);
      };
      connection.onicecandidate = ({ candidate }) => {
        if (candidate && pc === connection && candidates.length < 64) {
          const ice = candidate.toJSON();
          // A media ID is sufficient when a native client omits the line index.
          if (ice.sdpMid != null && !Number.isInteger(ice.sdpMLineIndex)) delete ice.sdpMLineIndex;
          candidates.push(ice);
          dirty = true;
        }
      };
      for (const track of options.local.getTracks()) connection.addTrack(track, options.local);
      if (options.doctor) await publish(connection, await connection.createOffer());
    }
    const active = pc;
    if (!active || stopped) return;
    if (state && state.target === session) {
      if (!active.remoteDescription) {
        await active.setRemoteDescription(state.description);
        if (!options.doctor) await publish(active, await active.createAnswer());
      }
      // Apply candidates only after SDP, including those gathered before the first poll.
      while (active === pc && applied < state.candidates.length) {
        await active.addIceCandidate(state.candidates[applied++]);
      }
    }
    if (active !== pc) return;
    if (
      active.connectionState !== 'connected' &&
      (active.connectionState === 'failed' ||
        active.iceConnectionState === 'failed' ||
        Date.now() - (disconnected || started) > (disconnected ? 6500 : 22000))
    ) {
      if (options.doctor) restart();
      else if (automatic && !tls && !requestTls && description) {
        requestTls = true;
        dirty = true;
        options.onStatus('Requesting a secure TLS relay…');
      }
    }
  }

  async function poll() {
    if (stopped) return;
    const state =
      dirty && peer && description
        ? { target: peer, tls: tls || requestTls || undefined, description, candidates: [...candidates] }
        : undefined;
    if (state) dirty = false;
    try {
      const result = await options.sync({ session, state, seen });
      if (stopped) return;
      if (result.ended || result.replaced) {
        stop();
        options.onEnd(!!result.replaced);
        return;
      }
      session = result.session;
      seen = result.version;
      if (failures && pc?.connectionState === 'connected') options.onStatus('');
      failures = 0;
      if (pc?.connectionState === 'connected') void reportRoute(pc);
      if (!result.peer) {
        if (peer) closePeer();
        options.onStatus(
          options.doctor ? 'Waiting for patient to join' : 'Waiting for doctor to join',
        );
      } else {
        try {
          await negotiate(result.peer, result.state);
        } catch {
          if (!stopped) restart();
        }
      }
    } catch (error) {
      if (stopped) return;
      if ([401, 403, 404].includes((error as { statusCode?: number })?.statusCode ?? 0)) {
        stop();
        options.onEnd(true);
        options.onStatus('Call access expired. Sign in and reopen the consultation.');
        return;
      }
      if (state) dirty = true;
      failures++;
      options.onStatus('Cannot reach the call server. Retrying...');
    }
    if (!stopped)
      timer = setTimeout(
        poll,
        failures
          ? Math.min(5000, failures * 1000)
          : dirty
            ? 80
            : pc?.connectionState === 'connected'
              ? 1800
              : 750,
      );
  }
  void poll();
  return Object.assign(stop, { stop, replaceVideoTrack });
}
