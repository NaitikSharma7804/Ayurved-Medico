CREATE TABLE "RtcPeer" (
  "consultationId" TEXT NOT NULL REFERENCES "Consultation"("id") ON DELETE CASCADE,
  "role" TEXT NOT NULL,
  "session" TEXT NOT NULL,
  "signalEnc" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("consultationId","role")
);
CREATE INDEX "RtcPeer_updatedAt_idx" ON "RtcPeer"("updatedAt");
