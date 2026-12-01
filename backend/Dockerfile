FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY EmployeeManagement.slnx ./
COPY EmployeeManagement.Domain/*.csproj EmployeeManagement.Domain/
COPY EmployeeManagement.Application/*.csproj EmployeeManagement.Application/
COPY EmployeeManagement.Infrastructure/*.csproj EmployeeManagement.Infrastructure/
COPY EmployeeManagement.Api/*.csproj EmployeeManagement.Api/
RUN dotnet restore EmployeeManagement.Api/EmployeeManagement.Api.csproj
COPY . .
RUN dotnet publish EmployeeManagement.Api/EmployeeManagement.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app .
RUN mkdir -p /app/uploads /app/logs && chown -R $APP_UID /app/uploads /app/logs
USER $APP_UID
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "EmployeeManagement.Api.dll"]
