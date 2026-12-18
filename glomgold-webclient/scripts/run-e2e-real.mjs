#!/usr/bin/env node
/**
 * One-command orchestration for the real-backend Playwright suite.
 *
 * 1. Starts a disposable PostgreSQL container via Testcontainers (fresh database + deterministic dev seed).
 * 2. Lets Playwright start the Micronaut backend with the `dev` profile and Vite.
 * 3. Stops and removes the database container when the run ends.
 */
import { spawn } from "node:child_process";
import net from "node:net";
import process from "node:process";

import { PostgreSqlContainer } from "@testcontainers/postgresql";

const DB_IMAGE = process.env.E2E_POSTGRES_IMAGE ?? "postgres:16-alpine";
const DB_NAME = "glomgold_e2e";
const DB_USER = "postgres";
const DB_PASSWORD = "postgres";
const GRADLEW = process.platform === "win32" ? "..\\gradlew.bat" : "../gradlew";

const isPortFree = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => resolve(typeof address === "object" && address ? address.port : 0));
    });
  });

const pickBackendPort = async () => {
  const requested = process.env.E2E_BACKEND_PORT;
  if (requested) return Number(requested);
  for (let port = 8080; port < 8130; port++) {
    if (await isPortFree(port)) return port;
  }
  return getFreePort();
};

const startPostgres = async () => {
  try {
    return await new PostgreSqlContainer(DB_IMAGE)
      .withDatabase(DB_NAME)
      .withUsername(DB_USER)
      .withPassword(DB_PASSWORD)
      .withStartupTimeout(60_000)
      .start();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not start disposable PostgreSQL (${DB_IMAGE}). Docker is required for \`npm run e2e:real\`: ${message}`
    );
  }
};

const runPlaywright = (env, args) =>
  new Promise((resolve) => {
    const command = process.platform === "win32" ? "npx.cmd" : "npx";
    const child = spawn(command, ["playwright", "test", ...args], {
      cwd: process.cwd(),
      env,
      stdio: "inherit",
    });
    const forward = (signal) => () => child.kill(signal);
    const onSigint = forward("SIGINT");
    const onSigterm = forward("SIGTERM");
    process.once("SIGINT", onSigint);
    process.once("SIGTERM", onSigterm);
    child.once("error", (error) => {
      console.error(error);
      resolve(1);
    });
    child.once("exit", (code, signal) => {
      process.removeListener("SIGINT", onSigint);
      process.removeListener("SIGTERM", onSigterm);
      resolve(code ?? (signal ? 1 : 0));
    });
  });

const buildNativeBackend = () =>
  new Promise((resolve) => {
    if (process.env.E2E_NATIVE_BACKEND_PREBUILT === "true") {
      console.log("[e2e:real] native backend already built by Gradle");
      resolve(0);
      return;
    }

    console.log("[e2e:real] building native backend with GraalVM...");
    const child = spawn(GRADLEW, ["-p", "..", ":glomgold-webserver:nativeCompile", "--console=plain"], {
      cwd: process.cwd(),
      env: process.env,
      stdio: "inherit",
    });
    const forward = (signal) => () => child.kill(signal);
    const onSigint = forward("SIGINT");
    const onSigterm = forward("SIGTERM");
    process.once("SIGINT", onSigint);
    process.once("SIGTERM", onSigterm);
    child.once("error", (error) => {
      console.error(error);
      resolve(1);
    });
    child.once("exit", (code, signal) => {
      process.removeListener("SIGINT", onSigint);
      process.removeListener("SIGTERM", onSigterm);
      resolve(code ?? (signal ? 1 : 0));
    });
  });

const main = async () => {
  const startedAt = Date.now();
  let container;
  let exitCode = 0;
  try {
    const nativeBuildExitCode = await buildNativeBackend();
    if (nativeBuildExitCode !== 0) {
      throw new Error(`native backend build failed with exit code ${nativeBuildExitCode}`);
    }

    console.log(`[e2e:real] starting disposable PostgreSQL (${DB_IMAGE}) via Testcontainers...`);
    container = await startPostgres();
    const pgHost = container.getHost();
    const pgPort = container.getPort();
    const backendPort = await pickBackendPort();
    console.log(
      `[e2e:real] PostgreSQL ready on ${pgHost}:${pgPort} (db ${container.getDatabase()}); backend will listen on :${backendPort}`
    );

    const env = {
      ...process.env,
      DB_HOST: pgHost,
      DB_PORT: String(pgPort),
      DB_NAME: container.getDatabase(),
      DB_USERNAME: container.getUsername(),
      DB_PASSWORD: container.getPassword(),
      E2E_BACKEND_PORT: String(backendPort),
      VITE_API_PROXY_TARGET: `http://localhost:${backendPort}/`,
    };

    exitCode = await runPlaywright(env, process.argv.slice(2));
  } catch (error) {
    console.error(`[e2e:real] ${error instanceof Error ? error.message : String(error)}`);
    exitCode = 1;
  } finally {
    if (container) {
      try {
        await container.stop({ remove: true, removeVolumes: true });
      } catch (error) {
        console.error(
          `[e2e:real] failed to remove disposable PostgreSQL: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
    console.log(`[e2e:real] finished in ${Math.round((Date.now() - startedAt) / 1000)}s`);
  }
  process.exit(exitCode);
};

await main();
