# Glomgold

| Service       | Master                                                                                                                                                                | Develop                                                                                                                                                                                             |
|---------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| CI Status     | ![master status](https://github.com/pintowar/glomgold/actions/workflows/gradle_master.yml/badge.svg?branch=master)                                                    | ![develop status](https://github.com/pintowar/glomgold/actions/workflows/gradle_develop.yml/badge.svg?branch=develop)                                                                               |
| Test Coverage | [![Sonar Coverage](https://sonarcloud.io/api/project_badges/measure?project=pintowar_glomgold&metric=coverage)](https://sonarcloud.io/dashboard?id=pintowar_glomgold) | [![Sonar Coverage](https://sonarcloud.io/api/project_badges/measure?project=pintowar_glomgold&metric=coverage&branch=develop)](https://sonarcloud.io/dashboard?id=pintowar_glomgold&branch=develop) |

![GitHub release (latest)](https://img.shields.io/github/v/release/pintowar/glomgold?logo=github)
![Docker release (latest)](https://img.shields.io/docker/v/pintowar/glomgold?sort=semver&logo=docker)
![GitHub license](https://img.shields.io/github/license/pintowar/glomgold)

Simple Micronaut + React application to manage personal finance.

## Project Info

This project is a small, but functional project to help manage/track personal finance expenses.. 

This is a multi user application, so every user needs credentials to access it and have access to their personal info. User can have only 2 different roles:

* **admin** (ROLE_ADMIN): can access the admin panel and manage general data;
* **user** (ROLE_USER): only have access to their control and report panel.

This is a non-blocking IO Micronaut (with Kotlin + Coroutines + r2dbc) application on **server side** and a React (with Refine + antd) application on the **client side**.

The application also only supports **postgres** as database.

This project also make use of GraalVM to build a final native application.

### Project Modules

The project was broken into the following modules:

* glomgold-webclient: Web client UI using React js + Typescript + Refine + Antd;
* glomgold-webserver: Webserver using Micronaut framework + Kotlin.

### Frontend checks

The client tests use Vitest, jsdom and Testing Library. Run these from `glomgold-webclient/`:

```bash
npm test              # unit/component tests
npm run test:coverage # coverage report (text, lcov, html in coverage/) with enforced thresholds
npm run lint          # Biome lint (includes tests)
npm run typecheck     # TypeScript type check (tsc --noEmit)
npm run build         # TypeScript check + Vite build
```

`npm run test:watch` starts Vitest in watch mode. CI and Sonar consume
`glomgold-webclient/coverage/lcov.info` produced by the unit tests. The current
monthly control panel files are excluded from coverage until the #20 remodel.

### Real-backend end-to-end tests

The Playwright suite in `glomgold-webclient/e2e/` drives the real SPA against
a real Micronaut backend and a disposable PostgreSQL database. No API routes are
stubbed, so contract breaks fail the suite.

Prerequisites: a running Docker daemon, Node 24 and Java 25 (GraalVM CE 25 is used
by the project Gradle build), plus the native-image C toolchain. Run from
`glomgold-webclient/`:

```bash
npm run e2e:real   # builds the native backend, then disposable DB + Vite + Playwright
npm run e2e:ui     # same orchestration, opens the Playwright UI
```

`npm run e2e:real` (via `scripts/run-e2e-real.mjs`) builds the Micronaut backend
as a GraalVM native image (`:glomgold-webserver:nativeCompile`) unless it was
already prebuilt by `./gradlew :glomgold-webclient:e2e`, uses Testcontainers
(`@testcontainers/postgresql`) to start a disposable `postgres:16-alpine`
container on an ephemeral local port with a fresh `glomgold_e2e` database, then
Playwright starts the native binary with `MICRONAUT_ENVIRONMENTS=dev` (health
check `/api/management/health`) and Vite on `:3000` proxying `/api` to it. The
dev seed runs on the fresh database on every run; Testcontainers removes the
container when the suite finishes. Set `E2E_POSTGRES_IMAGE`
or `E2E_BACKEND_PORT` to override the defaults; without an explicit backend port
the script picks the first free port starting at `8080`. If Java 25 is not the
default JDK in your shell, export `JAVA_HOME` pointing to it before running.

Seeded users: `admin/admin` (ROLE_ADMIN), `scrooge/123123` and `donald/123123`
(common users).

The real suite runs in CI on pull requests targeting `master` and `develop`,
on pushes to `release/**` (called by the develop workflow, where it also gates
the `snapshot` Docker image), and as a pre-release job in the `master` workflow
(`.github/workflows/e2e.yml`), uploading the Playwright HTML report and
failure traces/recordings when the job fails. It runs against the GraalVM
native backend, not the JVM dev server. Feature branches get the same suite
once a pull request is opened; frontend coverage comes from Vitest.

## Building Project

To build the fat jar client version of the app, run the following command:

gradle -Pprod clean assembleWebApp

The `-Pprod` param tells gradle to add the minified client generated on sudoscan-glomgold sub-module into the main jar. This command will generate a jar file in the `build` folder.

## Running Project

To run the generated JAR, it's necessary to inform some additional ENVs, they are:

| ENV                            | Description          | Default value                    |
|--------------------------------|----------------------|----------------------------------|
| DB_HOST                        | Database host        | localhost                        |
| DB_PORT                        | Databas port         | 5432                             |
| DB_NAME                        | Database name        | glomgold                         |
| DB_USERNAME                    | Database username    | postgres                         |
| DB_PASSWORD                    | Database password    | postgres                         |
| JWT_GENERATOR_SIGNATURE_SECRET | JWT Generator Secret | pleaseChangeThisSecretForANewOne |
| MICRONAUT_ENVIRONMENTS         | Default environments |                                  |

The following command will run the generated jar in development mode (env):

`MICRONAUT_ENVIRONMENTS=dev java -jar glomgold.jar`

It's not necessary to inform all ENVs for development (only MICRONAUT_ENVIRONMENTS ie necessary), all others will use their default value.

For production all ENVs need to be informed (and MICRONAUT_ENVIRONMENTS must be set to `prod`).

### Running with Docker-Compose

For a quick view of the application in action, you can download the `docker-compose.yml` file and run `docker-compose up`. 

The compose file will download a **postgres** and **glomgold** image and run it in production ENV. It will also populate the database with an initial sample.

After the application is running, it can be accessed using the browser at `http://localhost:8080`.

### Initial Sample

The initial sample will create 3 users (1 ROLE_ADMIN and 2 ROLE_USERS) with some random data.

The initial users (and their passwords) are:

1. admin / admin
2. scrooge / 123123
3. donald / 123123