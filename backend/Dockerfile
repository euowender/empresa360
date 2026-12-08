# ===== Build =====
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests

# ===== Runtime =====
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S empresa360 && adduser -S empresa360 -G empresa360
COPY --from=build /build/target/*.jar app.jar
USER empresa360
EXPOSE 8080
ENV SPRING_PROFILES_ACTIVE=prod
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://localhost:8080/actuator/health || exit 1
ENTRYPOINT ["java", "-jar", "app.jar"]
