# Backend: se compila dentro de Docker y se ejecuta con un JRE 21 sin privilegios.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY taan-backend/pom.xml .
RUN mvn -q -B dependency:go-offline || true
COPY taan-backend/src ./src
RUN mvn -q -B -DskipTests package

FROM eclipse-temurin:21-jre
RUN useradd --system --create-home taan && mkdir -p /datos/archivos && chown -R taan /datos
USER taan
WORKDIR /app
COPY --from=build /app/target/taan-backend-*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-Xmx1g", "-jar", "app.jar"]
