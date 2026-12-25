# Stage 1: Build frontend (React + Vite)
FROM node:24-bookworm-slim AS client-builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY client/package.json ./client/
RUN npm install --workspace=client

COPY client ./client
RUN npm run build --workspace=client

# Stage 2: Build & publish backend (.NET 10)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api-builder
WORKDIR /src

COPY backend/Directory.Build.props backend/Directory.Packages.props backend/Financeiro.slnx ./
COPY backend/src/Financeiro.Domain/Financeiro.Domain.csproj src/Financeiro.Domain/
COPY backend/src/Financeiro.Application/Financeiro.Application.csproj src/Financeiro.Application/
COPY backend/src/Financeiro.Infrastructure/Financeiro.Infrastructure.csproj src/Financeiro.Infrastructure/
COPY backend/src/Financeiro.Api/Financeiro.Api.csproj src/Financeiro.Api/

RUN dotnet restore src/Financeiro.Api/Financeiro.Api.csproj

COPY backend/src ./src
RUN dotnet publish src/Financeiro.Api/Financeiro.Api.csproj -c Release -o /app/publish --no-restore

# Stage 3: Single container runtime (ASP.NET Core 10)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runner
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production
ENV PORT=3000
ENV DATABASE_PATH=/app/data/financeiro.db
ENV CLIENT_DIST_PATH=/app/wwwroot

COPY --from=api-builder /app/publish ./
COPY --from=client-builder /app/client/dist ./wwwroot

RUN mkdir -p /app/data

EXPOSE 3000

CMD ["dotnet", "Financeiro.Api.dll"]
