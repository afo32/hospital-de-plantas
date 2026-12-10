# Pagos: Hospital de Plantas+ y paquetes de revisiones

Cómo queda:

| | Gratis | Premium (suscripción) | Paquete (pago único) |
|---|---|---|---|
| Riegos, luz, avisos, fichas, Crianza, identificar… | ✅ | ✅ | ✅ |
| Revisiones de salud con IA | 3 al mes | hasta 5 al día | +10 que no caducan |
| Precio orientativo | 0 € | 2,99 €/mes o 19,99 €/año | 1,99 € |

- Google Play cobra; **RevenueCat** comprueba quién ha pagado; el servidor decide.
- Orden de gasto: Premium → las 3 gratis del mes → las compradas → pantalla de pago.
- Interruptor general: `BILLING_ENABLED` en Railway. Con `false` todo sigue como antes (3 revisiones al día gratis).
- `BILLING_TEST_EMAILS`: tus correos de prueba ven los pagos aunque el interruptor esté apagado.

> ⚠️ Cobrar dinero tiene implicaciones fiscales (IVA, IRPF, alta de actividad). Consúltalo con una gestoría antes de activar los pagos para todo el mundo.

---

## 1. Perfil de pagos en Play Console (una vez)

1. Play Console → menú de la izquierda (a nivel de cuenta, no de la app) → **Configuración → Perfil de pagos** (o "Configurar perfil de comerciante").
2. Rellena datos fiscales y cuenta bancaria. Google tarda unos días en verificarlo.

## 2. Subir una build con la librería de pagos

Google no deja crear productos hasta que hay una versión que incluya el permiso de facturación (lo añade la librería `react-native-purchases`).

```powershell
cd C:\Users\juanc\Desktop\program\portfolio\hospital-de-plantas-fase1\hospital-de-plantas
npm install
cd apps/mobile
eas build --profile production --platform android
```

Súbela a **Prueba interna** (aún no hace falta la clave de RevenueCat: sin ella la app simplemente no muestra compras).

## 3. Crear los productos en Play Console

Tu app → **Monetizar con Play → Productos**.

**Suscripción**
1. **Suscripciones → Crear suscripción**. ID del producto: `plus` · Nombre: `Hospital de Plantas+`.
2. Dentro, **Añadir plan básico**:
   - ID `mensual`, renovación automática, periodo **1 mes**, precio **2,99 €** (pulsa "Establecer precios" y deja que Google lo convierta a los demás países). **Activar**.
   - ID `anual`, renovación automática, periodo **1 año**, precio **19,99 €**. **Activar**.
3. Ventajas (texto que ve la gente): "Hasta 5 revisiones de salud con IA al día".

**Paquete de revisiones**
1. **Productos de compra única** (o "Productos integrados en la aplicación") → **Crear producto**.
2. ID: `revisiones_10` · Nombre: `10 revisiones de salud` · Descripción: `Diez revisiones de salud con IA que no caducan.` · Precio **1,99 €**. **Activar**.

> Los ID no se pueden cambiar después. Si usas otros, cambia también `BILLING_PACKS` (paso 6).

## 4. RevenueCat

1. Crea una cuenta gratis en **revenuecat.com** (gratis hasta 2.500 $ de ingresos al mes).
2. **Create project** → nombre `Hospital de Plantas`.
3. **Apps → + New → Google Play Store**: nombre de paquete `com.hospitaldeplantas.app`.
4. **Credenciales de Google Play** (para que RevenueCat pueda comprobar las compras): sigue la guía de RevenueCat *"Creating Play Service Credentials"* (enlace en esa misma pantalla). Resumen:
   - Google Cloud (el mismo proyecto de Firebase) → activa **Google Play Android Developer API** y **Google Play Developer Reporting API**.
   - Crea una **cuenta de servicio**, descarga su clave JSON y súbela a RevenueCat. **No la subas a GitHub.**
   - Play Console → **Usuarios y permisos → Invitar usuario** → el email de la cuenta de servicio, con permisos de **ver información financiera** y **gestionar pedidos y suscripciones**.
   - Puede tardar hasta 36 h en validarse. Mientras, sigue con lo demás.
5. **Product catalog → Products → Import**: importa `plus:mensual`, `plus:anual` y `revisiones_10`.
6. **Entitlements → + New**: identificador `plus`. Adjúntale `plus:mensual` y `plus:anual` (el paquete NO).
7. **Offerings → + New**: identificador `default`, márcalo como **Current**. Añade paquetes:
   - **Monthly** → `plus:mensual`
   - **Annual** → `plus:anual`
   - **Custom**, identificador `revisiones_10` → `revisiones_10`
8. **Project settings → API keys**:
   - Copia la **clave pública de Android** (empieza por `goog_`). Va en la app (es pública, se puede subir a GitHub).
   - **+ New secret API key**, versión **V1**, nombre `servidor`. Empieza por `sk_`. **Es secreta: solo en Railway.**
9. **Integrations → Webhooks → + New**:
   - URL: `https://api-production-ba2d29f3.up.railway.app/v1/billing/revenuecat`
   - Authorization header: inventa una frase larga y aleatoria (por ejemplo, genera una con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
   - Environment: **Both** (producción y sandbox).
   - Guarda y pulsa **Send test event**: debe salir 200.

## 5. La clave pública en la app

En `apps/mobile/eas.json`, en los perfiles `preview` y `production`, añade esta línea dentro de `env` (con la clave de verdad: EAS no acepta valores vacíos):

```json
"EXPO_PUBLIC_REVENUECAT_ANDROID_KEY": "goog_xxxxxxxxxxxxxxxx"
```

Haz commit y una build nueva (`eas build --profile production --platform android`) → Prueba interna.

## 6. Variables en Railway

Servicio de la API → **Variables**:

| Variable | Valor |
|---|---|
| `REVENUECAT_SECRET_KEY` | la clave `sk_…` |
| `REVENUECAT_WEBHOOK_AUTH` | la misma frase del webhook |
| `BILLING_TEST_EMAILS` | tu Gmail (y el de quien te ayude a probar), separados por comas |
| `BILLING_ENABLED` | `false` de momento |

Opcionales (tienen valor por defecto): `FREE_DIAGNOSES_PER_MONTH=3`, `PREMIUM_DIAGNOSE_DAILY_LIMIT=5`, `BILLING_PACKS=revisiones_10:10`, `REVENUECAT_ENTITLEMENT=plus`.

## 7. Probar sin pagar de verdad

1. Play Console (a nivel de cuenta) → **Configuración → Pruebas de licencias** → añade tu Gmail → Guardar. Con esa cuenta las compras salen como "pedido de prueba" y no se cobran (las suscripciones de prueba se renuevan cada pocos minutos).
2. Instala la build de Prueba interna con esa cuenta.
3. Perfil → **Hospital de Plantas+** → prueba:
   - Comprar el paquete → "Tienes 10 revisiones compradas".
   - Suscribirte → "Eres Premium hasta…".
   - **Restaurar compras**.
4. En RevenueCat → **Customers** busca tu id de usuario: deben aparecer las compras (marcadas como sandbox).

## 8. Activar para todo el mundo

1. Play Console → **Seguridad de los datos** → añade **Información financiera → Historial de compras**: recogido, no compartido (RevenueCat actúa como proveedor), obligatorio para comprar, finalidad "Funcionalidad de la aplicación".
2. Promociona la build a **Producción**.
3. Railway → `BILLING_ENABLED=true`. Desde ese momento: 3 revisiones gratis al mes y opciones de pago.

Para volver atrás en cualquier momento: `BILLING_ENABLED=false` (Premium y paquetes comprados se conservan).

## Problemas frecuentes

- **La pantalla dice "Las compras solo están disponibles en la app de Android"**: falta `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` en `eas.json` o la build es anterior.
- **"Los planes aún no están disponibles"**: el offering `default` no es *Current*, los productos no están activos en Play Console o las credenciales de Google Play aún no se han validado.
- **Compré y no se activa**: pulsa *Restaurar compras*. Mira en Railway los logs (`RevenueCat respondió 401` = clave secreta mal copiada o de versión V2).
- **El webhook da 401**: el texto del Authorization header no coincide con `REVENUECAT_WEBHOOK_AUTH`.
- **Borrar la cuenta no cancela la suscripción**: eso se hace en Google Play → Pagos y suscripciones (la app lo avisa).
