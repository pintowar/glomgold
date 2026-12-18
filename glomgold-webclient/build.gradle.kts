import com.github.gradle.node.npm.task.NpmTask

plugins {
    id("com.github.node-gradle.node")
    id("org.sonarqube")
}

description = "Glomgold Web Client"

project.layout.buildDirectory.set(file("dist"))

// Playwright resolves this path on its own when it is not provided; Gradle stays the source of truth.
val nativeBackendBinary =
    rootProject.layout.projectDirectory.file(
        "glomgold-webserver/build/native/nativeCompile/glomgold-webserver" +
            if (System.getProperty("os.name").startsWith("Windows")) ".exe" else ""
    )

node {
    version.set("24.22.2")
    download.set(true)
}

tasks {
    register<NpmTask>("run") {
        dependsOn(npmInstall)
        group = "application"
        description = "Run the client app"
        args.set(listOf("run", "dev"))
    }

    register<NpmTask>("build") {
        dependsOn(npmInstall)
        group = "build"
        description = "Build the client bundle"
        args.set(listOf("run", "build"))
    }

    register<NpmTask>("playwrightInstall") {
        dependsOn(npmInstall)
        group = "test"
        description = "Install Playwright chromium browser and system deps"
        args.set(listOf("exec", "playwright", "install", "--with-deps", "chromium"))
    }

    register<NpmTask>("test") {
        dependsOn(npmInstall)
        group = "test"
        description = "Unit and component tests (Vitest)"
        args.set(listOf("run", "test"))
    }

    register<NpmTask>("lint") {
        dependsOn(npmInstall)
        group = "verification"
        description = "Lint client sources and e2e specs (Biome)"
        args.set(listOf("run", "lint"))
    }

    register<NpmTask>("typecheck") {
        dependsOn(npmInstall)
        group = "verification"
        description = "Type-check client sources (tsc --noEmit)"
        args.set(listOf("run", "typecheck"))
    }

    register<NpmTask>("e2e") {
        dependsOn("playwrightInstall", ":glomgold-webserver:nativeCompile")
        group = "test"
        description = "Real-backend e2e tests (native backend + disposable PostgreSQL)"
        args.set(listOf("run", "e2e:real"))
        environment.put("E2E_NATIVE_BACKEND_PREBUILT", "true")
        environment.put("E2E_BACKEND_COMMAND", nativeBackendBinary.asFile.absolutePath)
    }

    register<Delete>("clean") {
        delete(project.layout.buildDirectory)
        delete("${project.projectDir}/coverage")
    }

    register<NpmTask>("coverageReport") {
        dependsOn(npmInstall)
        group = "test"
        description = "Unit test coverage report (Vitest)"
        args.set(listOf("run", "test:coverage"))
        doLast {
            logger.quiet("Finishing Coverage Report!!")
        }
    }
}

sonarqube {
    properties {
        val lcovReportPath = layout.projectDirectory.file("coverage/lcov.info").asFile.absolutePath
        property("sonar.sources", "src")
        property("sonar.tests", "src")
        property("sonar.test.inclusions", "src/**/*.test.ts,src/**/*.test.tsx")
        property(
            "sonar.exclusions",
            "src/**/*.test.ts,src/**/*.test.tsx,src/test/**"
        )
        property("sonar.javascript.lcov.reportPaths", lcovReportPath)
    }
}
