plugins {
    `kotlin-dsl`
    `kotlin-dsl-precompiled-script-plugins`
}

repositories {
    mavenCentral()
    maven {
        url = uri("https://plugins.gradle.org/m2/")
    }
}

dependencies {
    implementation(libs.gradleplugin.kotlin)
    implementation(libs.gradleplugin.kotlin.allopen)
    implementation(libs.gradleplugin.ksp.gradle)

    implementation(libs.gradleplugin.micronaut)
    implementation(libs.gradleplugin.micronaut.aot)
    implementation(libs.gradleplugin.shadow)
    implementation(libs.gradleplugin.git.properties)
    implementation(libs.gradleplugin.liquibase)
    implementation(libs.liquibase.core)
    implementation(libs.gradleplugin.yaml)

    implementation(libs.gradleplugin.node)
    implementation(libs.gradleplugin.release)
    implementation(libs.gradleplugin.ktlint)
    implementation(libs.gradleplugin.sonarqube)
    implementation(libs.gradleplugin.mokkery)
    implementation(libs.gradleplugin.kover)
}
