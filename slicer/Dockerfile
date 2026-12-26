# The slicer's container: OrcaSlicer (command line only) and server.py.
#
# OrcaSlicer comes from linuxserver.io's build of the official release. Only
# the program, the libraries it links to and a few resources are copied out, so
# the image is a fraction of theirs and starts quickly.
FROM docker.io/linuxserver/orcaslicer:v2.5.4-ls60 AS orca
SHELL ["/bin/bash", "-euo", "pipefail", "-c"]
RUN mkdir -p /out/libs /out/orcaslicer/bin /out/orcaslicer/resources; \
    cd /opt/orcaslicer; \
    cp bin/orca-slicer /out/orcaslicer/bin/; \
    cp -r resources/info resources/shaders resources/printers /out/orcaslicer/resources/ 2>/dev/null || true; \
    export LD_LIBRARY_PATH=/opt/orcaslicer/lib/orca-runtime:/opt/orcaslicer/bin:/opt/orcaslicer/lib; \
    ldd bin/orca-slicer | awk '/=> \//{print $3}' | grep -vE '/(libc|libm|libdl|libpthread|librt|libresolv)\.so' | xargs -I{} cp -L {} /out/libs/; \
    ls -S /out/libs | awk '{print (NR - 1) % 4, $0}' | while read -r n f; do mkdir -p "/out/libs$n"; mv "/out/libs/$f" "/out/libs$n/"; done

FROM docker.io/library/python:3.13-slim-trixie
# In four layers: pushing one of 285 MB to Cloudflare timed out twice.
COPY --from=orca /out/libs0 /opt/libs
COPY --from=orca /out/libs1 /opt/libs
COPY --from=orca /out/libs2 /opt/libs
COPY --from=orca /out/libs3 /opt/libs
COPY --from=orca /out/orcaslicer /opt/orcaslicer
COPY server.py /app/server.py
COPY profiles /app/profiles
# Its own library folder, for the slicer alone: Python keeps the system's.
RUN printf '#!/bin/sh\nLD_LIBRARY_PATH=/opt/libs exec /opt/orcaslicer/bin/orca-slicer "$@"\n' > /usr/local/bin/orca && chmod +x /usr/local/bin/orca \
    && useradd --create-home slicer
USER slicer
ENV ORCA=/usr/local/bin/orca PORT=8080 PYTHONUNBUFFERED=1
EXPOSE 8080
CMD ["python3", "/app/server.py"]
