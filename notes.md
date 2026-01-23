# Misc Notes about this codebase/repo

## Azure Devops
Pipeline has been added which produces the angular-dist

This can be downloaded, unzipped, deployed and run using a static server e.g. like http-server - or there is also the option perhaps of deploting to Azure App Service or Azure Static Web Apps

## Docker
Dockerfile added. To build :

<code>
docker build -t ngrt-ws-viewer .
</code>

<code>
docker run -d -p 8080:80 ngrt-ws-viewer
</code>