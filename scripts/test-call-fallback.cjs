const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("../apps/web/node_modules/typescript");
const js = ts.transpile(
  fs.readFileSync(
    require.resolve("../apps/web/src/lib/consultation-call.ts"),
    "utf8",
  ),
  { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
);

for (const failed of ["doctor", "patient", "timeout", "neither"]) {
  test("Call fallback when failure is " + failed, async () => {
    let now = 1,
      id = 0;
    const room = {},
      peers = {},
      timers = [];
    for (const role of ["doctor", "patient"]) {
      const other = role === "doctor" ? "patient" : "doctor";
      const context = {
        exports: {},
        Date: { now: () => now },
        MediaStream: class {},
        setTimeout: (fn) => timers.push(fn),
        RTCPeerConnection: class {
          constructor(config) {
            peers[role] = this;
            this.config = config;
            this.connectionState = "new";
          }
          createOffer() {
            return { type: "offer" };
          }
          createAnswer() {
            return { type: "answer" };
          }
          setLocalDescription() {}
          setRemoteDescription(desc) {
            this.remoteDescription = desc;
          }
          close() {}
        },
      };
      vm.runInNewContext(js, context);
      context.exports.startConsultationCall({
        doctor: role === "doctor",
        local: { getTracks: () => [] },
        iceServers: [
          {
            urls: [
              "stun:example.org",
              "turn:example.org",
              "turns:example.org:443",
            ],
          },
        ],
        onStatus() {},
        onRemote() {},
        async sync({ session, state }) {
          if (!session) room[role] = { session: String(++id) };
          if (state) room[role].state = state;
          return {
            session: room[role].session,
            peer: room[other]?.session,
            state: room[other]?.state,
          };
        },
      });
    }
    async function tick() {
      await new Promise((resolve) => setImmediate(resolve));
      for (const fn of timers.splice(0)) await fn();
    }
    for (let i = 0; i < 5; i++) await tick();
    assert.equal(peers.doctor.config.iceTransportPolicy, "all");
    if (peers[failed]) peers[failed].connectionState = "failed";
    if (failed === "timeout") now += 23000;
    for (let i = 0; i < 10; i++) await tick();
    for (const peer of Object.values(peers)) {
      assert.ok(peer.remoteDescription);
      assert.equal(
        peer.config.iceTransportPolicy,
        failed === "neither" ? "all" : "relay",
      );
      if (failed !== "neither")
        assert.equal(
          peer.config.iceServers.flatMap((s) => s.urls).join(","),
          "turns:example.org:443",
        );
    }
  });
}
