# Empresa360 API — Hugging Face Space (Docker)
# Clona o repositório público e builda o backend Spring Boot.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
RUN git clone --depth 1 https://github.com/euowender/empresa360.git repo
WORKDIR /build/repo/backend
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S empresa360 && adduser -S empresa360 -G empresa360
COPY --from=build /build/repo/backend/target/*.jar app.jar
USER empresa360
ENV SPRING_PROFILES_ACTIVE=prod
ENV PORT=7860
EXPOSE 7860
ENTRYPOINT ["java", "-jar", "app.jar"]
