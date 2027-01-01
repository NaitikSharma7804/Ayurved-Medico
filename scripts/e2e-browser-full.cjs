/**
 * Boots real NestJS API (port 4010) + real Next.js app (port 3010 with same-origin
 * /api/v1 proxy rewrite) against isolated local Postgres (pamch_e2e), then runs
 * Playwright tests/e2e/full-authenticated.spec.ts (real browser UI + 2-browser
 * app-level WebRTC + axe-core + Chairman demo screenshot capture).
 */
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { PrismaClient } = require(
  path.join(__dirname, '..', 'apps', 'api', 'node_modules', '@prisma', 'client'),
);
const { hash } = require(
  path.join(__dirname, '..', 'apps', 'api', 'node_modules', '@node-rs', 'argon2'),
);

const E2E_DB_URL =
  process.env.E2E_DATABASE_URL ||
  'postgresql://pamch:pamch_dev_password@localhost:5432/pamch_e2e?schema=public';
if (!E2E_DB_URL.includes('pamch_e2e') && !E2E_DB_URL.includes('pamch_ci')) {
  throw new Error('Safety stop: refusing non-isolated DB.');
}

const API_PORT = 4010;
const WEB_PORT = 3010;
const STAFF_PW = `E2e-${crypto.randomBytes(10).toString('hex')}!`;
const ENC_KEY = crypto.randomBytes(32).toString('hex');

const commonEnv = {
  ...process.env,
  DATABASE_URL: E2E_DB_URL,
  SMS_PROVIDER: 'sandbox',
  NEXT_PUBLIC_FIREBASE_TEST_ONLY: 'true',
  CONTROLLED_TESTING_MODE: 'true',
  ALLOW_SIMULATED_PAYMENTS: 'true',
  ALLOW_SIMULATED_SHIPPING: 'true',
  TEST_PRESCRIPTION_MODE: 'true',
  ALLOW_EXTERNAL_NOTIFICATIONS: 'false',
  ALLOW_REAL_FULFILMENT: 'false',
  REQUIRE_STAFF_MFA: 'false',
  COOKIE_SECURE: 'false',
  APP_ENCRYPTION_KEY: ENC_KEY,
  JWT_ACCESS_SECRET: crypto.randomBytes(32).toString('hex'),
  JWT_REFRESH_SECRET: crypto.randomBytes(32).toString('hex'),
  PRESCRIPTION_SIGNING_SECRET: crypto.randomBytes(32).toString('hex'),
  CSRF_SECRET: crypto.randomBytes(32).toString('hex'),
  CORS_ORIGINS: `http://127.0.0.1:${WEB_PORT},http://localhost:${WEB_PORT}`,
};

async function waitFor(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function seedStaff() {
  const prisma = new PrismaClient({ datasources: { db: { url: E2E_DB_URL } } });
  try {
    const pwHash = await hash(STAFF_PW, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const dept = await prisma.department.findFirstOrThrow({ where: { code: 'KAYACHIKITSA' } });
    for (const s of [
      { email: 'e2e-doctor@pamch.local', name: 'Dr. Synthetic Test', role: 'DOCTOR', isDoctor: true },
      { email: 'e2e-pharmacist@pamch.local', name: 'Synthetic Pharmacist', role: 'PHARMACIST' },
      { email: 'e2e-admin@pamch.local', name: 'Synthetic Admin', role: 'SUPER_ADMIN' },
    ]) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code: s.role } });
      const u = await prisma.user.upsert({
        where: { email: s.email },
        update: { passwordHash: pwHash, isActive: true, failedLoginAttempts: 0, lockedUntil: null },
        create: {
          email: s.email,
          fullName: s.name,
          passwordHash: pwHash,
          isEmailVerified: true,
          roles: { create: [{ roleId: role.id }] },
        },
      });
      if (s.isDoctor) {
        await prisma.doctorProfile.upsert({
          where: { userId: u.id },
          update: { isVerifiedByAdmin: true },
          create: {
            userId: u.id,
            departmentId: dept.id,
            registrationNo: 'E2E-TEST-REG-001',
            qualification: 'BAMS (Synthetic Test)',
            experienceYears: 5,
            isVerifiedByAdmin: true,
            verifiedAt: new Date(),
          },
        });
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

function runCmd(cmd, args, env, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      env,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(' ')} exited ${code}`)),
    );
  });
}

async function main() {
  await seedStaff();
  const root = path.join(__dirname, '..');

  // Build web with same-origin /api/v1 proxy rewrite pointing at API_PORT (no mocking!)
  if (process.env.SKIP_WEB_BUILD !== '1') {
    console.log('Building @pamch/web with same-origin API proxy to port', API_PORT);
    await runCmd(
      'pnpm',
      ['--filter', '@pamch/web', 'build'],
      {
        ...commonEnv,
        NODE_ENV: 'production',
        API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}`,
        NEXT_PUBLIC_API_URL: '/api/v1',
      },
      root,
    );
  }

  const api = spawn(process.execPath, [path.join(root, 'apps', 'api', 'dist', 'src', 'main.js')], {
    env: {
      ...commonEnv,
      NODE_ENV: 'development',
      PORT: String(API_PORT),
      SMS_PROVIDER: 'sandbox',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const web = spawn(
    'pnpm',
    ['--filter', '@pamch/web', 'exec', 'next', 'start', '-p', String(WEB_PORT), '-H', '127.0.0.1'],
    {
      cwd: root,
      env: {
        ...commonEnv,
        NODE_ENV: 'production',
        API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    },
  );

  let logs = '';
  api.stderr.on('data', (d) => (logs += `[API] ${d}`));
  web.stderr.on('data', (d) => (logs += `[WEB] ${d}`));

  try {
    await waitFor(`http://127.0.0.1:${API_PORT}/api/v1/health`);
    await waitFor(`http://127.0.0.1:${WEB_PORT}/`);
    console.log('API + Web healthy — launching Playwright full authenticated browser suite...');

    await runCmd(
      'pnpm',
      ['exec', 'playwright', 'test', 'tests/e2e/full-authenticated.spec.ts', '--project=chromium-desktop'],
      {
        ...commonEnv,
        E2E_FULL_STACK: '1',
        E2E_BASE_URL: `http://127.0.0.1:${WEB_PORT}`,
        E2E_API_BASE: `http://127.0.0.1:${API_PORT}/api/v1`,
        E2E_DATABASE_URL: E2E_DB_URL,
        E2E_STAFF_PW: STAFF_PW,
      },
      root,
    );
  } catch (err) {
    console.error(logs.slice(-4000));
    throw err;
  } finally {
    const killTree = (p) => {
      if (!p?.pid) return;
      if (process.platform === 'win32') {
        spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        p.kill('SIGTERM');
      }
    };
    killTree(api);
    killTree(web);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
