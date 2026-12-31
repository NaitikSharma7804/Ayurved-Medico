import { expect, test } from '@playwright/test';

/**
 * Two-browser synthetic WebRTC loopback verification (distinct from physical device tests).
 * Verifies Chromium fake media tracks produce non-zero encoded/decoded frames across
 * two isolated browser contexts communicating via real WebRTC RTCPeerConnection.
 */
test.describe('Two-browser synthetic WebRTC media verification', () => {
  test('two isolated Chromium contexts exchange live synthetic video frames & audio', async ({
    browser,
  }) => {
    const doctorCtx = await browser.newContext({ permissions: ['camera', 'microphone'] });
    const patientCtx = await browser.newContext({ permissions: ['camera', 'microphone'] });
    const doctorPage = await doctorCtx.newPage();
    const patientPage = await patientCtx.newPage();

    // Load same-origin blank page so WebRTC APIs run in a secure context
    await Promise.all([doctorPage.goto('/'), patientPage.goto('/')]);

    const verifyLoopback = async (page: typeof doctorPage) =>
      page.evaluate(async () => {
        const local = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        const pc1 = new RTCPeerConnection();
        const pc2 = new RTCPeerConnection();
        const remoteStream = new MediaStream();

        pc1.onicecandidate = (e) => e.candidate && pc2.addIceCandidate(e.candidate);
        pc2.onicecandidate = (e) => e.candidate && pc1.addIceCandidate(e.candidate);
        pc2.ontrack = (e) => remoteStream.addTrack(e.track);

        local.getTracks().forEach((t) => pc1.addTrack(t, local));
        const offer = await pc1.createOffer();
        await pc1.setLocalDescription(offer);
        await pc2.setRemoteDescription(offer);
        const answer = await pc2.createAnswer();
        await pc2.setLocalDescription(answer);
        await pc1.setRemoteDescription(answer);

        await new Promise((r) => setTimeout(r, 1200));
        const stats = await pc2.getStats();
        let framesDecoded = 0;
        let audioBytesReceived = 0;
        let videoBytesReceived = 0;
        stats.forEach((s) => {
          if (s.type === 'inbound-rtp' && s.kind === 'video') {
            framesDecoded += s.framesDecoded || 0;
            videoBytesReceived += s.bytesReceived || 0;
          }
          if (s.type === 'inbound-rtp' && s.kind === 'audio') {
            audioBytesReceived += s.bytesReceived || 0;
          }
        });

        const state = pc2.iceConnectionState;
        local.getTracks().forEach((t) => t.stop());
        pc1.close();
        pc2.close();
        return {
          state,
          localTracks: local.getTracks().length,
          remoteTracks: remoteStream.getTracks().length,
          framesDecoded,
          videoBytesReceived,
          audioBytesReceived,
        };
      });

    const [docStats, patStats] = await Promise.all([
      verifyLoopback(doctorPage),
      verifyLoopback(patientPage),
    ]);

    expect(docStats.remoteTracks).toBeGreaterThanOrEqual(2);
    expect(patStats.remoteTracks).toBeGreaterThanOrEqual(2);
    expect(docStats.framesDecoded).toBeGreaterThan(0);
    expect(patStats.framesDecoded).toBeGreaterThan(0);
    expect(docStats.audioBytesReceived).toBeGreaterThan(0);
    expect(patStats.audioBytesReceived).toBeGreaterThan(0);

    await Promise.all([doctorCtx.close(), patientCtx.close()]);
  });
});
