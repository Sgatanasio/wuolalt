# Diseño de despliegue en Kubernetes — Plataforma de apuntes universitarios

Documento de referencia con la arquitectura de despliegue de la aplicación (backend + PostgreSQL) en Kubernetes y las consideraciones a tener en cuenta durante la implementación.

---

## 1. Resumen de decisiones

| Decisión | Elección | Motivo |
|---|---|---|
| Base de datos | PostgreSQL | Dominio muy relacional (universidades, asignaturas, usuarios, descargas, pagos), integridad referencial, transacciones, JSONB para metadatos variables, búsqueda de texto en español |
| Orquestación | Kubernetes | Escalado del backend, despliegues controlados, entornos reproducibles |
| Empaquetado | Docker (una imagen por componente) | Backend y base de datos separados e independientes |
| Topología inicial | Backend y PostgreSQL en el mismo clúster, en pods separados | Sencillo para desarrollo y primeros despliegues |
| Ficheros (PDFs) | Almacenamiento de objetos (S3, R2, MinIO) | Nunca en la base de datos ni en volúmenes del clúster |
| Evolución prevista | CloudNativePG dentro del clúster o base de datos gestionada fuera | Alta disponibilidad, failover y backups continuos |

---

## 2. Arquitectura

```
                    Internet
                       │
                ┌──────▼──────┐
                │   Ingress   │  (TLS, dominio, rutas)
                └──────┬──────┘
                       │
             ┌─────────▼─────────┐
             │ Service: backend  │  (ClusterIP)
             └─────────┬─────────┘
                       │
        ┌──────────────▼──────────────┐
        │ Deployment: backend         │
        │  ├─ Pod backend (réplica 1) │
        │  └─ Pod backend (réplica N) │
        └──────────────┬──────────────┘
                       │  (solo tráfico interno, NetworkPolicy)
             ┌─────────▼─────────┐
             │ Service: postgres │  (ClusterIP / headless)
             └─────────┬─────────┘
                       │
        ┌──────────────▼──────────────┐
        │ StatefulSet: postgres (x1)  │
        │  └─ Pod postgres-0          │
        │      └─ PVC: datos          │
        └─────────────────────────────┘

  Fuera del clúster:
   • Almacenamiento de objetos (PDFs)
   • Destino de backups (bucket S3 o similar)
```

### Principios

- **Dos pods distintos, nunca dos contenedores en el mismo pod.** Cada componente escala, se reinicia y se actualiza por separado.
- **El backend es stateless.** Se puede escalar y mover entre nodos sin perder nada; toda la información persistente está en PostgreSQL o en el almacenamiento de objetos.
- **La base de datos no se expone fuera del clúster.** Solo el backend puede conectarse a ella.
- **El backend solo conoce una cadena de conexión** (en un Secret). Cambiar dónde vive la base de datos no requiere tocar código.

---

## 3. Recursos de Kubernetes

### 3.1 Namespaces

Un namespace por entorno:

- `apuntes-dev`
- `apuntes-staging`
- `apuntes-prod`

Permite aislar recursos, aplicar cuotas (`ResourceQuota`) y políticas de red por entorno.

### 3.2 Backend

| Recurso | Uso |
|---|---|
| `Deployment` | Pods del backend; empieza con 1–2 réplicas |
| `Service` (ClusterIP) | Punto de acceso interno estable |
| `Ingress` | Exposición pública, TLS (cert-manager + Let's Encrypt) |
| `ConfigMap` | Configuración no sensible (nivel de logs, URLs públicas, flags) |
| `Secret` | Credenciales de la base de datos, claves de S3, secretos JWT |
| `HorizontalPodAutoscaler` | (Más adelante) escalado según CPU/peticiones |
| `PodDisruptionBudget` | (Con ≥2 réplicas) garantizar disponibilidad durante mantenimientos |

Esqueleto orientativo:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend
  namespace: apuntes-dev
spec:
  replicas: 2
  selector:
    matchLabels: { app: backend }
  template:
    metadata:
      labels: { app: backend }
    spec:
      containers:
        - name: backend
          image: registry.example.com/apuntes-backend:1.0.0   # versión fija, nunca latest
          ports:
            - containerPort: 8080
          envFrom:
            - configMapRef: { name: backend-config }
            - secretRef:    { name: backend-secrets }       # incluye DATABASE_URL
          resources:
            requests: { cpu: "100m", memory: "256Mi" }
            limits:   { memory: "512Mi" }
          readinessProbe:
            httpGet: { path: /health/ready, port: 8080 }
            periodSeconds: 5
          livenessProbe:
            httpGet: { path: /health/live, port: 8080 }
            initialDelaySeconds: 15
            periodSeconds: 10
```

### 3.3 PostgreSQL

| Recurso | Uso |
|---|---|
| `StatefulSet` (1 réplica) | Identidad estable del pod (`postgres-0`) y volumen asociado |
| `PersistentVolumeClaim` | Datos de la base de datos (vía `volumeClaimTemplates`) |
| `Service` (headless/ClusterIP) | DNS interno: `postgres.apuntes-dev.svc.cluster.local` |
| `Secret` | Usuario, contraseña y nombre de la base de datos |
| `NetworkPolicy` | Solo los pods con `app: backend` pueden conectar al puerto 5432 |
| `CronJob` | Backups periódicos con `pg_dump` hacia almacenamiento externo |

Esqueleto orientativo:

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgres
  namespace: apuntes-dev
spec:
  serviceName: postgres
  replicas: 1                       # NUNCA subir réplicas así: corrompe datos
  selector:
    matchLabels: { app: postgres }
  template:
    metadata:
      labels: { app: postgres }
    spec:
      containers:
        - name: postgres
          image: postgres:17        # versión mayor fija
          ports:
            - containerPort: 5432
          envFrom:
            - secretRef: { name: postgres-secrets }
          env:
            - name: PGDATA
              value: /var/lib/postgresql/data/pgdata
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data
          resources:
            requests: { cpu: "250m", memory: "512Mi" }
            limits:   { memory: "1Gi" }
          readinessProbe:
            exec:
              command: ["sh", "-c", "pg_isready -U \"$POSTGRES_USER\""]
            periodSeconds: 5
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        storageClassName: standard-retain   # StorageClass con reclaimPolicy: Retain
        resources:
          requests:
            storage: 10Gi
```

NetworkPolicy de ejemplo:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: postgres-solo-backend
  namespace: apuntes-dev
spec:
  podSelector:
    matchLabels: { app: postgres }
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - podSelector:
            matchLabels: { app: backend }
      ports:
        - protocol: TCP
          port: 5432
```

> Las NetworkPolicies solo se aplican si el plugin de red del clúster las soporta (Calico, Cilium…).

### 3.4 Migraciones de esquema

- Ejecutarlas como un **`Job`** previo al despliegue (o un hook de Helm `pre-upgrade`), no al arrancar cada réplica del backend: con varias réplicas, varias intentarían migrar a la vez.
- Las migraciones deben ser **compatibles hacia atrás** durante un despliegue progresivo: la versión antigua y la nueva del backend conviven unos segundos.
  - Patrón *expand/contract*: primero añadir columnas/tablas, desplegar el código nuevo, y eliminar lo antiguo en una versión posterior.
- Herramientas habituales: Flyway, Liquibase, Prisma Migrate, Alembic, Knex, TypeORM… según el stack.

---

## 4. Errores a evitar

| Error | Consecuencia | Solución |
|---|---|---|
| Postgres como `Deployment` con varias réplicas | Varias instancias escriben sobre el mismo volumen → corrupción | `StatefulSet` con 1 réplica; para réplicas reales, un operator |
| Datos en `emptyDir` o sin volumen | Se pierde la base de datos al reiniciar el pod | `PersistentVolumeClaim` |
| `reclaimPolicy: Delete` en el almacenamiento de la BD | Borrar el PVC borra los datos | StorageClass con `Retain` |
| Imagen `postgres:latest` | Salto de versión mayor inesperado; Postgres no arranca con datos antiguos | Fijar versión (`postgres:17`) |
| Confundir volumen persistente con backup | Un fallo de disco o un borrado lo pierde todo | Backups externos y pruebas de restauración |
| Credenciales en la imagen o en YAML del repositorio | Filtración de secretos | `Secret` + Sealed Secrets / External Secrets / SOPS |
| Exponer Postgres con `NodePort`/`LoadBalancer` | Base de datos accesible desde fuera | `ClusterIP` + NetworkPolicy |
| Sin `requests`/`limits` | Un pod puede dejar sin memoria a Postgres; OOMKills | Definir recursos en todos los pods |
| Migraciones al arrancar cada réplica | Carreras y bloqueos entre réplicas | `Job` de migración único |
| Guardar PDFs en volúmenes del clúster | Difícil de escalar, respaldar y servir | Almacenamiento de objetos + URLs firmadas |

---

## 5. Consideraciones de implementación

### 5.1 Conexiones a PostgreSQL

- PostgreSQL crea **un proceso por conexión**; cada una consume memoria.
- Con varias réplicas del backend, las conexiones se multiplican: `réplicas × tamaño del pool`.
  - Ejemplo: 10 pods × 20 conexiones = 200 conexiones abiertas.
- Medidas:
  - Pools pequeños en el backend (5–10 conexiones por réplica para empezar).
  - Añadir **PgBouncer** (modo *transaction pooling*) entre backend y Postgres cuando se escale.
  - Ajustar `max_connections` de Postgres de forma coherente.

### 5.2 Backups y recuperación

- **Fase inicial:** `CronJob` diario (o cada pocas horas) con `pg_dump` comprimido subido a un bucket externo.
  - Retención: p. ej. 7 diarios + 4 semanales.
  - Cifrado del bucket y credenciales en Secret.
- **Probar la restauración** periódicamente en un namespace aparte. Un backup no probado no es un backup.
- **Fase posterior (CloudNativePG):** backups continuos (WAL archiving) con recuperación a un punto en el tiempo (PITR).

### 5.3 Gestión de secretos

- Nunca subir secretos en claro al repositorio.
- Opciones:
  - **Sealed Secrets:** secretos cifrados que sí se pueden versionar.
  - **External Secrets Operator:** sincroniza desde un gestor externo (AWS Secrets Manager, Vault, GCP Secret Manager…).
  - **SOPS:** cifrado de ficheros YAML con claves KMS/age.

### 5.4 Health checks del backend

- `/health/live`: el proceso está vivo (no comprueba dependencias, para evitar reinicios en cascada si cae la BD).
- `/health/ready`: el backend puede atender peticiones (incluye comprobar la conexión a la BD).
- Gestionar **apagado ordenado** (`SIGTERM`): dejar de aceptar peticiones, terminar las en curso y cerrar el pool de conexiones.

### 5.5 Almacenamiento de ficheros

- PDFs en almacenamiento de objetos; en la base de datos solo metadatos y la clave del objeto.
- Subidas y descargas mediante **URLs prefirmadas** para que el tráfico pesado no pase por el backend.
- En desarrollo local puede usarse **MinIO** dentro del clúster como sustituto compatible con S3.

### 5.6 Gestión de manifiestos y entornos

- **Helm** o **Kustomize** para no duplicar YAML entre `dev`, `staging` y `prod`.
  - Kustomize: una base común + *overlays* por entorno (réplicas, recursos, dominios).
- Considerar **GitOps** (Argo CD o Flux) cuando haya varios entornos: el estado del clúster se sincroniza desde el repositorio.

### 5.7 CI/CD

Flujo orientativo:

1. Push / pull request → tests + lint.
2. Build de la imagen Docker con etiqueta inmutable (hash del commit o versión semántica).
3. Escaneo de vulnerabilidades de la imagen (Trivy, Grype).
4. Push al registro de contenedores.
5. Ejecución del `Job` de migraciones.
6. Despliegue progresivo (`RollingUpdate`) del backend.
7. Verificación (readiness, smoke tests) y rollback automático si falla.

### 5.8 Imágenes Docker

- Builds **multi-stage**: imagen final pequeña, sin herramientas de compilación.
- Ejecutar como **usuario no root** (`securityContext.runAsNonRoot: true`).
- Imágenes base mínimas (`-slim`, `alpine` o *distroless*, según el lenguaje).
- Etiquetas inmutables; nunca desplegar `latest`.

### 5.9 Observabilidad

- **Logs:** a stdout en formato JSON; agregación con Loki, ELK o el servicio del proveedor cloud.
- **Métricas:** Prometheus + Grafana.
  - Backend: latencia, tasa de errores, peticiones por segundo.
  - Postgres: `postgres_exporter` (conexiones, consultas lentas, tamaño, bloqueos).
- **Alertas mínimas:** pod en `CrashLoopBackOff`, disco de la BD > 80 %, fallo del CronJob de backups, tasa de errores 5xx elevada.

### 5.10 Seguridad

- TLS en el Ingress (cert-manager).
- NetworkPolicies: denegar por defecto y permitir solo lo necesario.
- RBAC: cuentas de servicio con los permisos mínimos.
- `securityContext` restrictivo: sin root, sistema de ficheros de solo lectura donde sea posible, sin escalado de privilegios.
- Rate limiting en el Ingress para endpoints de subida, login y descarga.

---

## 6. Limitaciones del diseño inicial

- **Punto único de fallo:** una sola instancia de Postgres. Si cae su nodo, la aplicación queda sin servicio hasta que el pod se reprograma y el volumen se vuelve a montar.
- **Volúmenes ligados a zona/nodo:** con almacenamiento local (`local-path`), el pod de Postgres queda atado a un nodo concreto.
- **Recuperación limitada:** con `pg_dump` periódico, en caso de desastre se pierden los datos posteriores al último backup.

Son asumibles para desarrollo, staging y un lanzamiento inicial con pocos usuarios, siempre que haya backups automáticos y probados.

---

## 7. Hoja de ruta de evolución

| Fase | Base de datos | Backend | Objetivo |
|---|---|---|---|
| **1. Desarrollo / MVP** | StatefulSet 1 réplica + CronJob `pg_dump` | Deployment 1–2 réplicas | Funcionar y aprender |
| **2. Usuarios reales** | CloudNativePG (primario + réplica, failover, backups continuos) **o** BD gestionada (RDS, Cloud SQL…) | Deployment ≥2 réplicas + PDB + PgBouncer | Alta disponibilidad |
| **3. Crecimiento** | Réplicas de lectura para consultas pesadas (rankings, estadísticas), vistas materializadas | HPA, caché (Redis) para listados populares | Rendimiento |

Gracias a que el backend solo depende de la cadena de conexión del Secret, el paso de la fase 1 a la 2 no requiere cambios en el código.

---

## 8. Checklist antes de producción

- [ ] Backend y Postgres en pods separados; Postgres en `StatefulSet`
- [ ] Volumen persistente con `reclaimPolicy: Retain`
- [ ] Versiones de imagen fijas (backend y Postgres)
- [ ] Credenciales en Secrets gestionados de forma segura (no en claro en el repo)
- [ ] Postgres accesible solo desde el backend (ClusterIP + NetworkPolicy)
- [ ] `requests`/`limits` definidos en todos los pods
- [ ] Readiness y liveness probes configuradas
- [ ] Migraciones ejecutadas como Job único y compatibles hacia atrás
- [ ] Backups automáticos fuera del clúster **y restauración probada**
- [ ] PDFs en almacenamiento de objetos con URLs prefirmadas
- [ ] TLS en el Ingress
- [ ] Logs centralizados, métricas y alertas básicas
- [ ] Pool de conexiones dimensionado (y PgBouncer si se escala el backend)
- [ ] Apagado ordenado del backend ante `SIGTERM`
- [ ] Plan de evolución a alta disponibilidad definido
