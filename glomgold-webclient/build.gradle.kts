import com.github.gradle.node.npm.task.NpmTask

plugins {
    id("com.github.node-gradle.node")
    id("org.sonarqube")
}

description = "Glomgold Web Client"

project.layout.buildDirectory.set(file("dist"))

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
        description = "e2e test (mock suite; real-backend suite runs in the dedicated e2e workflow)"
        args.set(listOf("run", "e2e:mock"))
    }

    register<NpmTask>("e2e") {
        dependsOn("playwrightInstall")
        group = "test"
        description = "e2e test against the real backend and PostgreSQL (E2E_MODE=real)"
        args.set(listOf("run", "e2e:real"))
        description = "Unit and component tests (Vitest)"
        args.set(listOf("run", "test"))
    }

    register<Delete>("clean") {
        delete(project.layout.buildDirectory)
        delete("${project.projectDir}/coverage")
        delete("${project.projectDir}/.nyc_output")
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
