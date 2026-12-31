import kotlinx.kover.gradle.plugin.dsl.CoverageUnit
import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jlleitschuh.gradle.ktlint.reporter.ReporterType

plugins {
    kotlin("jvm")
    kotlin("plugin.allopen")
    id("dev.mokkery")
    id("com.google.devtools.ksp")
    id("com.gradleup.shadow")
    id("io.micronaut.application")
    id("io.micronaut.aot")
    id("com.gorylenko.gradle-git-properties")
    id("glomgold.kotlin-liquibase")
    id("org.jlleitschuh.gradle.ktlint")
    id("org.sonarqube")
    id("org.jetbrains.kotlinx.kover")
}

description = "Glomgold Web Server"

repositories {
    mavenLocal()
    mavenCentral()
}

val defaultJavaLang = JavaLanguageVersion.of(25)
val defaultJavaVendor = JvmVendorSpec.matching("GraalVM Community")
val defaultJvmArgs =
    listOf(
        "-Dmicronaut.environments=dev",
        "-Duser.timezone=UTC",
        "-Duser.language=en",
        "-Duser.region=US",
        "-Djava.security.egd=file:/dev/./urandom"
    )

java {
    toolchain {
        languageVersion.set(defaultJavaLang)
        vendor.set(defaultJavaVendor)
    }
}

dependencies {
    ksp(libs.bundles.micronaut.ksp)

    implementation(libs.bundles.kotlin)
    implementation(libs.bundles.kotlin.coroutines)
    implementation(libs.bundles.micronaut)
    implementation(libs.kotlin.stats)
    implementation(libs.jbcrypt)
    implementation(libs.jackson.module.kotlin)

    runtimeOnly(libs.logback.classic)
    runtimeOnly(libs.bundles.postgresql)

    testImplementation(libs.bundles.testcontainers)
    testImplementation(libs.bundles.ktest)

    aotPlugins(platform(libs.micronaut.platform.aot))
    aotPlugins(libs.bundles.micronaut.aot)

    // Should be declared in glomgold.kotlin-liquibase, but is not working
    liquibaseRuntime(libs.bundles.liquibase)
    liquibaseRuntime(sourceSets.main.get().output)
}

gitProperties {
    dateFormat = "yyyy-MM-dd'T'HH:mmZ"
    dateFormatTimeZone = "GMT"
}

application {
    mainClass.set("io.github.pintowar.glomgold.ApplicationKt")
    applicationDefaultJvmArgs = defaultJvmArgs
}

val useNative = project.hasProperty("native")

// Single source of truth for the Kover report locations (also consumed by Sonar).
val koverXmlReport = layout.buildDirectory.file("reports/kover/report.xml")
val koverHtmlReport = layout.buildDirectory.dir("reports/kover/html")

// Coverage floors enforced by koverVerify (part of `check`, so it gates the Docker publish).
val minLineCoverage = 80
val minBranchCoverage = 55

tasks.test {
    jvmArgs = defaultJvmArgs.filterNot { it.contains("micronaut.environments") }
    useJUnitPlatform()
}

kover {
    reports {
        total {
            xml {
                xmlFile.set(koverXmlReport)
            }
            html {
                htmlDir.set(koverHtmlReport)
            }
            verify {
                rule("Line coverage") {
                    minBound(minLineCoverage)
                }
                rule("Branch coverage") {
                    minBound(minBranchCoverage, CoverageUnit.BRANCH)
                }
            }
        }
    }
}

tasks {

    compileKotlin {
        compilerOptions {
            jvmTarget.set(JvmTarget.JVM_25)
        }
    }
    compileTestKotlin {
        compilerOptions {
            jvmTarget.set(JvmTarget.JVM_25)
        }
    }

    val publishSnapshot = providers.gradleProperty("snapshot").isPresent
    val imagesTags =
        if (publishSnapshot) {
            listOf("pintowar/glomgold:snapshot")
        } else {
            listOf(
                "pintowar/glomgold:$version",
                "pintowar/glomgold:latest"
            )
        }

    optimizedDockerfileNative {
        val isProd = project.hasProperty("prod")
        val commands =
            defaultJvmArgs
                .filterNot {
                    isProd && it.contains("micronaut.environments")
                }.toTypedArray()
        defaultCommand(*commands)
    }

    optimizedDockerBuildNative {
        images.set(imagesTags)
    }

    optimizedDockerPushNative {
        dependsOn("check")
        images.set(imagesTags)
        registryCredentials {
            username.set(project.findProperty("docker.user")?.toString() ?: System.getenv("DOCKER_USER"))
            password.set(project.findProperty("docker.pass")?.toString() ?: System.getenv("DOCKER_PASS"))
        }
    }

    if (project.hasProperty("prod")) {
        processResources {
            val webCli = ":glomgold-webclient"
            dependsOn("$webCli:build")

            doLast {
                val origin = project(webCli).layout.buildDirectory
                val dest = layout.buildDirectory.dir("resources/main/public")
                copy {
                    from(origin)
                    into(dest)
                }
                logger.quiet("Cli Resources: move from $origin to $dest")
            }
        }
    }

    register("coverageReport") {
        dependsOn("koverXmlReport", "koverHtmlReport", "koverVerify")
        if (useNative) {
            dependsOn("nativeTest")
        }
        doLast {
            logger.quiet("Finishing Coverage Report!!")
        }
    }

    // Gradle 9 validates implicit task dependencies: the Micronaut classpath
    // inspector scans the git-properties output, so declare the dependency.
    named("inspectRuntimeClasspath") {
        dependsOn("generateGitProperties")
    }
}

graalvmNative {
    toolchainDetection.set(false)
    binaries {
        listOf("main", "optimized", "test").forEach { type ->
            named(type) {
                verbose.set(true)
                richOutput.set(false)
                javaLauncher.set(
                    javaToolchains.launcherFor {
                        languageVersion.set(defaultJavaLang)
                        vendor.set(defaultJavaVendor)
                    }
                )
            }
        }
    }
}

// ktlint forces multiline chains with 4+ operators, so keep the AOT version as a provider.
val microAotVersion = libs.versions.micro.aot

micronaut {
    version(libs.versions.micronaut.get())
    runtime("netty")
    testRuntime("kotest5")
    processing {
        incremental(true)
        annotations("io.github.pintowar.glomgold.*")
    }
    aot {
        // Please review carefully the optimizations enabled below
        // Check https://micronaut-projects.github.io/micronaut-aot/latest/guide/ for more details
        version.set(microAotVersion.get())
        optimizeServiceLoading.set(false)
        convertYamlToJava.set(false)
        precomputeOperations.set(true)
        cacheEnvironment.set(true)
        optimizeClassLoading.set(true)
        deduceEnvironment.set(true)
        optimizeNetty.set(true)
        configurationProperties.put("micronaut.security.jwks.enabled", "false")
    }
}

ktlint {
    version.set(libs.versions.ktlint.get())
    verbose.set(true)
    outputToConsole.set(true)
    coloredOutput.set(true)
    reporters {
        reporter(ReporterType.CHECKSTYLE)
        reporter(ReporterType.JSON)
        reporter(ReporterType.HTML)
    }
}

sonarqube {
    properties {
        val koverReportPath = koverXmlReport.get().asFile.absolutePath
        property("sonar.sources", "src/main/kotlin")
        property("sonar.tests", "src/test/kotlin")
        property("sonar.exclusions", "src/**/Application.kt,src/**/SeedInitializer.kt")
        // Kover emits JaCoCo-compatible XML that Sonar imports through this property.
        property("sonar.coverage.jacoco.xmlReportPaths", koverReportPath)
    }
}