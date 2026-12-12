# Pipelines CI/CD: qué son y cómo implementarlas correctamente

Una pipeline CI/CD es **el camino automatizado que recorre cada cambio de código desde que lo subes hasta que llega a producción**. Cada paso del camino es una comprobación, y si alguna falla, el cambio no avanza.

---

## 1. Las piezas de una pipeline

- **Disparadores (triggers):** qué la pone en marcha. Por ejemplo, abrir o actualizar un pull request, hacer merge a `main`, crear un tag de versión, una hora programada o un botón manual.
- **Stages, jobs y steps:** la pipeline se divide en etapas (calidad, tests, build, despliegue). Cada etapa tiene *jobs*, que pueden ir en paralelo, y cada job una lista de *steps*, que son comandos.
- **Runners:** las máquinas (normalmente contenedores o VMs desechables) donde se ejecutan los jobs.
- **Artefactos:** lo que produce la pipeline y se pasa de un job a otro, como el build compilado, una imagen Docker o los informes de cobertura.
- **Entornos (environments):** destinos de despliegue (staging, producción), cada uno con sus propios secretos, protecciones y aprobaciones.
- **Pipeline as code:** todo lo anterior se define en archivos YAML dentro del repo, versionados y revisados como cualquier otro código.

### CI vs CD

- **CI (Integración Continua):** cada push o PR se descarga y se valida automáticamente (formato, lint, tipos, tests, build).
- **CD:**
  - *Continuous Delivery*: el código queda siempre listo para desplegar, pero una persona pulsa el botón.
  - *Continuous Deployment*: si todo pasa, se despliega a producción automáticamente.

---

## 2. Principios de una buena pipeline

1. **Feedback rápido.** Lo barato y rápido va primero (formatter, linter, tipos) y lo lento al final (tests e2e). Un PR debería tener respuesta en menos de 10 minutos; si tarda más, la gente deja de esperar y hace merge igualmente.
2. **Fallar pronto y con claridad.** Si el lint falla, no tiene sentido gastar 8 minutos en tests. Y el error tiene que verse en el PR, no enterrado en 3000 líneas de log.
3. **Reproducible.** Versiones fijadas (lockfile, versión de Node en `.nvmrc` o `packageManager`) e instalación con `--frozen-lockfile`. El CI tiene que dar el mismo resultado hoy que dentro de un mes.
4. **Compilar una vez y desplegar ese mismo artefacto en todas partes.** Lo que se prueba en staging debe ser *exactamente* lo que llega a producción, no un build nuevo.
5. **La pipeline es la única puerta a producción.** Nadie despliega desde su portátil. Si hay que saltarse la pipeline, la pipeline está mal.
6. **Despliegues seguros y reversibles.** Primero staging, luego smoke tests, luego producción, con un rollback que sea un botón y no una emergencia.
7. **Seguridad de mínimo privilegio.** La pipeline tiene acceso a tu código y a tu infraestructura, así que es un objetivo de ataque de primer nivel (ver sección 5).

---

## 3. Diseño típico

```
 PR abierto / actualizado                     Merge a main
 ─────────────────────────                    ──────────────────────────────────────────
 ┌──────────┐  ┌──────┐  ┌───────┐  ┌──────┐   ┌───────┐  ┌─────────┐  ┌───────┐  ┌────────────┐
 │ format + │→ │ tipos│→ │ tests │→ │ build│   │ build │→ │ staging │→ │ smoke │→ │ producción │
 │   lint   │  │      │  │       │  │      │   │ (1 vez)│ │         │  │ tests │  │ (aprobación)│
 └──────────┘  └──────┘  └───────┘  └──────┘   └───────┘  └─────────┘  └───────┘  └────────────┘
        └──── CI: "¿se puede hacer merge?" ───┘    └────────── CD: "llevarlo a producción" ─────────┘
```

Lo más práctico es separarlo en dos workflows: uno de **CI** para PRs y otro de **CD** para `main`.

---

## 4. Implementación con GitHub Actions

El ejemplo usa un proyecto TypeScript con pnpm, pero la estructura es la misma en GitLab CI, Jenkins o cualquier otra plataforma.

### Paso previo: centralizar los comandos en `package.json`

La pipeline solo debería llamar a scripts, nunca contener lógica. Así puedes ejecutar exactamente lo mismo en local, y si algún día cambias de plataforma de CI, solo cambias el YAML.

```json
"scripts": {
  "format:check": "prettier --check .",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "build": "tsc -p tsconfig.build.json"
}
```

### Workflow de CI (`.github/workflows/ci.yml`)

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

# Si subes otro commit al mismo PR, cancela la ejecución anterior
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

# Mínimo privilegio: solo lectura por defecto
permissions:
  contents: read

jobs:
  quality:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7          # ⚠ fija a SHA en tu repo (ver sección 5)
      - uses: pnpm/action-setup@v6         # sin "version": usa el campo packageManager
      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: pnpm

      - run: pnpm install --frozen-lockfile
      - run: pnpm format:check
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm test -- --coverage
      - run: pnpm build
```

Un solo job secuencial es lo más simple y suele bastar en proyectos pequeños. Cuando crezca, puedes separar `lint`, `test` y `build` en jobs paralelos (cada uno reinstala dependencias, pero la caché lo hace rápido). En un monorepo, sustituye los comandos por `turbo run lint test build --affected` para ejecutar solo lo que ha cambiado.

### Workflow de CD (`.github/workflows/deploy.yml`)

Este ejemplo usa una imagen Docker como artefacto: se construye una vez, se etiqueta con el SHA del commit y se despliega esa misma imagen en cada entorno.

```yaml
name: Deploy

on:
  push:
    branches: [main]

concurrency:
  group: deploy-production
  cancel-in-progress: false   # nunca cortar un despliegue a medias

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write          # solo este job puede publicar imágenes
    outputs:
      image: ${{ steps.meta.outputs.image }}
    steps:
      - uses: actions/checkout@v7
      - id: meta
        run: echo "image=ghcr.io/${{ github.repository }}:${{ github.sha }}" >> "$GITHUB_OUTPUT"
      - name: Build & push
        env:
          IMAGE: ${{ steps.meta.outputs.image }}
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        run: |
          echo "$GH_TOKEN" | docker login ghcr.io -u "${{ github.actor }}" --password-stdin
          docker build -t "$IMAGE" .
          docker push "$IMAGE"

  staging:
    needs: build
    runs-on: ubuntu-latest
    environment: staging
    permissions:
      contents: read
      id-token: write          # para autenticarse en la nube con OIDC, sin claves guardadas
    steps:
      - uses: actions/checkout@v7
      # Autenticación OIDC con tu proveedor (p. ej. aws-actions/configure-aws-credentials)
      - run: ./scripts/deploy.sh staging "${{ needs.build.outputs.image }}"
      - run: ./scripts/smoke-test.sh https://staging.miapp.com

  production:
    needs: [build, staging]
    runs-on: ubuntu-latest
    environment: production    # configura "required reviewers" → aprobación manual
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/checkout@v7
      - run: ./scripts/deploy.sh production "${{ needs.build.outputs.image }}"
      - run: ./scripts/smoke-test.sh https://miapp.com
```

### Configuración en GitHub (sin esto, la pipeline es decorativa)

- **Protección de rama en `main`:** obligar a usar PR, exigir que el job `CI / quality` pase (*required status check*) y prohibir los push directos.
- **Environments:** en `production`, añade revisores obligatorios y limita el despliegue a la rama `main`. Cada environment tiene sus propios secretos.
- **Dependabot** para el ecosistema `github-actions`, además del de npm.

---

## 5. Seguridad

No es un punto opcional. En 2025 y 2026 ha habido ataques reales a la cadena de suministro a través de GitHub Actions: en marzo se reescribieron casi todos los tags de versión del repo de trivy-action, y en mayo de 2026 el repositorio TanStack/router fue comprometido a través de su pipeline de CI.

- **Fijar las actions a un SHA, no a un tag.** Según la documentación de GitHub, es la única forma de usar una action como versión inmutable: un tag puede moverse y se resuelve de nuevo en cada ejecución. En la práctica:
  ```yaml
  uses: actions/checkout@<sha-completo> # v7.0.1
  ```
  Esto incluye las actions oficiales de GitHub. Como los SHA no se actualizan solos, configura Dependabot para `github-actions`; si no, nunca recibirás parches.
- **Permisos mínimos.** Declara `permissions: contents: read` arriba del todo y amplía solo en el job que lo necesite.
- **OIDC en lugar de claves guardadas.** El proveedor cloud emite credenciales temporales para cada ejecución, así que no hay claves de larga duración que robar.
- **Cuidado con la inyección.** No interpoles datos controlables por terceros (título del PR, nombre de la rama) directamente dentro de `run:`. Pásalos por `env:` y úsalos como variables.
- **Evitar `pull_request_target`** salvo que sepas exactamente lo que haces: ejecuta código de forks con acceso a tus secretos.
- **Analizar los workflows** con `zizmor` o `actionlint`, que también se pueden lanzar en el propio CI.

---

## 6. Errores comunes

- **Una pipeline lenta** que nadie optimiza. Usa caché, `concurrency` para cancelar ejecuciones viejas, paralelismo y, en monorepos, ejecutar solo lo afectado.
- **Tests inestables (flaky)** que se relanzan "hasta que pasan". Destruyen la confianza en el CI. Ponlos en cuarentena y arréglalos.
- **Lógica dentro del YAML** en lugar de scripts que se puedan ejecutar en local.
- **Compilar de nuevo para producción** en vez de promocionar el artefacto ya probado.
- **Secretos en logs:** el enmascarado automático no es infalible, así que evita imprimir variables sensibles.
- **No tener rollback.** Desplegar por SHA o tag inmutable hace que volver atrás sea redesplegar el artefacto anterior.

---

## 7. Por dónde empezar

1. Scripts en `package.json` y el workflow de CI con format, lint, tipos, tests y build.
2. Protección de rama con el check obligatorio.
3. Fijar actions a SHA, añadir Dependabot y `permissions` mínimos.
4. El workflow de CD con staging, cuando tengas un sitio donde desplegar.
5. Producción con aprobación manual y smoke tests, y más adelante despliegues progresivos (canary, blue/green) si el proyecto lo pide.

---

## Fuentes

- [GitHub Docs: Secure use reference (GitHub Actions)](https://docs.github.com/en/actions/reference/security/secure-use)
- [GitHub Well-Architected: Securing GitHub Actions Workflows](https://wellarchitected.github.com/library/application-security/recommendations/actions-security/)
- [Socket: GitHub Actions Security](https://socket.dev/glossary/github-actions-security)
- [Lazy SRE's guide to secure systems, part 2: the actions you didn't pin](https://dev.to/sachincool/lazy-sres-guide-to-secure-systems-part-2-the-actions-you-didnt-pin-428g)
- [Security Hardening GitHub Workflows at Scale (Medium)](https://medium.com/@jordanritter/security-hardening-github-workflows-at-scale-d291a33774e1)
- [OWASP: GitHub Actions Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/GitHub_Actions_Security_Cheat_Sheet.html)
- [actions/setup-node: Advanced usage](https://github.com/actions/setup-node/blob/main/docs/advanced-usage.md)
- [pnpm/action-setup](https://github.com/pnpm/action-setup)
