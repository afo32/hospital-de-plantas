/** Páginas públicas que pide Google Play: política de privacidad y cómo borrar la cuenta (en español o inglés). */

import { currentLang } from '@hdp/shared';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Enlace para ver la misma página en el otro idioma. */
function switcher(): string {
  return currentLang() === 'en'
    ? '<p class="muted" style="margin-top:40px"><a href="?lang=es">Leer en español</a></p>'
    : '<p class="muted" style="margin-top:40px"><a href="?lang=en">Read in English</a></p>';
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="${currentLang()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Hospital de Plantas</title>
<style>
  body{margin:0;background:#F4ECD8;color:#4A3A2C;font:16px/1.6 Georgia,'Times New Roman',serif}
  main{max-width:720px;margin:0 auto;padding:32px 20px 64px}
  h1{color:#34472A;font-size:2em;line-height:1.15;margin:0 0 4px}
  h2{color:#34472A;font-size:1.3em;margin:28px 0 6px;border-bottom:1px solid #CDBB94;padding-bottom:4px}
  .muted{color:#7A6552;font-style:italic} a{color:#4F6B3A}
  li{margin:4px 0} .card{background:#FBF6EA;border:1px solid #CDBB94;border-radius:14px;padding:16px 18px;margin:16px 0}
</style></head><body><main>${body}${switcher()}</main></body></html>`;
}

const contact = (email: string | undefined) =>
  email
    ? `escribe a <a href="mailto:${esc(email)}">${esc(email)}</a>`
    : 'escribe al correo de contacto que aparece en la ficha de la app en Google Play';

function privacyPageEs(email: string | undefined, updated: string): string {
  return page(
    'Política de privacidad',
    `<h1>Política de privacidad</h1>
<p class="muted">Hospital de Plantas · actualizada el ${esc(updated)}</p>
<p>Hospital de Plantas es una app para cuidar plantas. Esta página explica qué datos guarda, para qué y cómo borrarlos.</p>

<h2>Qué datos guardamos</h2>
<ul>
<li><b>Cuenta:</b> tu email, tu nombre y, si entras con Google, el identificador de tu cuenta de Google. La contraseña se guarda cifrada (nunca en claro).</li>
<li><b>Tus plantas y cuidados:</b> las plantas que añades, sus macetas y ubicación en casa, los riegos, abonados y trasplantes, las notas y los diagnósticos de salud.</li>
<li><b>Fotos:</b> las que subes de tus plantas, de tus notas y de las revisiones de salud.</li>
<li><b>Ubicación aproximada:</b> solo si la activas, redondeada a unos 1 km, para saber el tiempo de tu zona. No guardamos tu ubicación exacta ni la seguimos en segundo plano.</li>
<li><b>Avisos:</b> un identificador de tu móvil para enviarte notificaciones, si las permites.</li>
<li><b>Compras:</b> si te haces Premium o compras revisiones, qué has comprado y hasta cuándo dura. El pago lo hace Google Play: nunca vemos tu tarjeta.</li>
<li><b>Sugerencias:</b> si nos envías una desde Perfil, el mensaje, la versión de la app y el sistema de tu móvil, y tu email solo si nos das permiso para escribirte.</li>
</ul>

<h2>Para qué los usamos</h2>
<p>Solo para que la app funcione: calcular el riego y los cuidados, avisarte, mostrar el clima, identificar plantas y diagnosticar problemas. <b>No vendemos tus datos, no mostramos publicidad y no los usamos para perfiles comerciales.</b></p>

<h2>Con quién se comparten</h2>
<p>Con los servicios que hacen funcionar la app, solo con lo necesario para cada tarea:</p>
<ul>
<li><b>Railway</b> (servidor y base de datos) y <b>Cloudflare R2</b> (almacenamiento de fotos).</li>
<li><b>Anthropic (Claude):</b> las fotos y los datos de la planta de una revisión de salud, y el nombre de las especies para escribir sus fichas. Se envían para generar la respuesta, no para entrenar modelos.</li>
<li><b>Pl@ntNet:</b> las fotos que usas para identificar una planta.</li>
<li><b>Google Play y RevenueCat:</b> si compras algo, para cobrarlo y comprobar tu suscripción. RevenueCat solo recibe tu identificador interno de usuario y tus compras.</li>
<li><b>Open-Meteo:</b> tus coordenadas aproximadas, para el tiempo.</li>
<li><b>Google:</b> si entras con Google. <b>Expo y Firebase Cloud Messaging:</b> para entregar las notificaciones.</li>
<li><b>Las personas de tus jardines compartidos</b> ven tu nombre, las plantas de ese jardín y lo que haces en él.</li>
</ul>

<h2>Cuánto tiempo los guardamos</h2>
<p>Mientras tengas la cuenta. Si borras una planta se borran sus fotos, notas y diagnósticos. Si borras la cuenta se borra todo (mira abajo).</p>

<h2>Tus derechos</h2>
<p>Puedes ver y cambiar tus datos en la app, y borrarlos en cualquier momento. Para acceder, corregir, exportar o borrar tus datos, o para cualquier duda, ${contact(email)}.</p>

<h2>Borrar tu cuenta</h2>
<p>En la app: <b>Perfil → Borrar mi cuenta</b>. Más detalles en <a href="borrar-cuenta">cómo borrar tu cuenta</a>.</p>

<h2>Menores</h2>
<p>La app no está dirigida a menores de 13 años.</p>`,
  );
}

/** Página puente: los enlaces https se pueden pulsar en WhatsApp; desde aquí se abre la app. */
function invitePageEs(code: string): string {
  const safe = esc(code);
  const app = `hospitaldeplantas://unirse/${encodeURIComponent(code)}`;
  return page(
    'Invitación a un jardín',
    `<h1>Te han invitado a un jardín 🌿</h1>
<p>Para unirte necesitas la app <b>Hospital de Plantas</b> instalada en el móvil.</p>
<div class="card" style="text-align:center">
<p><a href="${app}" style="display:inline-block;background:#4F6B3A;color:#FBF6EA;padding:14px 26px;border-radius:999px;text-decoration:none;font-weight:bold">Abrir la invitación en la app</a></p>
<p class="muted">Si no se abre, entra en la app → <b>Perfil → Unirme con un código</b> y escribe:</p>
<p style="font-size:2em;letter-spacing:4px;color:#34472A;margin:6px 0"><b>${safe}</b></p>
</div>
<p class="muted">La invitación sirve para una persona y caduca a los 7 días.</p>
<script>setTimeout(function(){location.href=${JSON.stringify(app)}},400)</script>`,
  );
}

function deleteAccountPageEs(email: string | undefined): string {
  return page(
    'Borrar tu cuenta',
    `<h1>Borrar tu cuenta de Hospital de Plantas</h1>
<div class="card">
<p><b>Desde la app</b> (lo más rápido):</p>
<ol><li>Abre Hospital de Plantas e inicia sesión.</li><li>Ve a la pestaña <b>Perfil</b>.</li><li>Baja del todo y pulsa <b>Borrar mi cuenta</b>.</li><li>Confirma. Se borra al momento.</li></ol>
</div>
<div class="card">
<p><b>Sin la app:</b> ${contact(email)} desde el email de tu cuenta con el asunto «Borrar mi cuenta». La borramos en un máximo de 30 días y te confirmamos por email.</p>
</div>
<h2>Qué se borra</h2>
<ul>
<li>Tu cuenta: email, nombre, contraseña, ubicación, ajustes y sesiones abiertas.</li>
<li>Los jardines en los que eres la única persona, con todas sus plantas, cuidados, notas, diagnósticos y fotos.</li>
<li>Tus notas y sus fotos en jardines compartidos.</li>
<li>Las sugerencias que nos hayas enviado.</li>
</ul>
<h2>Qué se conserva</h2>
<ul>
<li>En jardines compartidos con otras personas, los riegos que hiciste se quedan <b>sin tu nombre</b>, para no estropear el calendario de los demás. Si eras el dueño, el jardín pasa a la persona que lleva más tiempo en él.</li>
</ul>
<p><a href="privacidad">Política de privacidad</a></p>`,
  );
}

/* ---------- English ---------- */

const contactEn = (email: string | undefined) =>
  email
    ? `email <a href="mailto:${esc(email)}">${esc(email)}</a>`
    : 'email the contact address shown on the app’s Google Play listing';

function privacyPageEn(email: string | undefined, updated: string): string {
  return page(
    'Privacy policy',
    `<h1>Privacy policy</h1>
<p class="muted">Hospital de Plantas · updated ${esc(updated)}</p>
<p>Hospital de Plantas is a plant-care app. This page explains what data it stores, why, and how to delete it.</p>

<h2>What we store</h2>
<ul>
<li><b>Account:</b> your email, your name and, if you sign in with Google, your Google account identifier. Passwords are stored hashed (never in plain text).</li>
<li><b>Your plants and care:</b> the plants you add, their pots and spot at home, waterings, feedings and repottings, notes and health checks.</li>
<li><b>Photos:</b> the ones you upload of your plants, your notes and your health checks.</li>
<li><b>Approximate location:</b> only if you turn it on, rounded to about 1 km, to know the weather where you live. We do not store your exact location or track you in the background.</li>
<li><b>Notifications:</b> an identifier for your phone so we can send you notifications, if you allow them.</li>
<li><b>Purchases:</b> if you go Premium or buy health checks, what you bought and until when it lasts. Payment is handled by Google Play: we never see your card.</li>
<li><b>Suggestions:</b> if you send us one from Profile, the message, the app version and your phone’s system, and your email only if you allow us to write to you.</li>
</ul>

<h2>What we use it for</h2>
<p>Only to make the app work: work out watering and care, remind you, show the weather, identify plants and diagnose problems. <b>We do not sell your data, show ads, or use it for marketing profiles.</b></p>

<h2>Who it is shared with</h2>
<p>With the services that run the app, and only what each task needs:</p>
<ul>
<li><b>Railway</b> (server and database) and <b>Cloudflare R2</b> (photo storage).</li>
<li><b>Anthropic (Claude):</b> the photos and plant details of a health check, and species names to write their profiles. They are sent to generate the answer, not to train models.</li>
<li><b>Pl@ntNet:</b> the photos you use to identify a plant.</li>
<li><b>Google Play and RevenueCat:</b> if you buy something, to charge it and check your subscription. RevenueCat only receives your internal user ID and your purchases.</li>
<li><b>Open-Meteo:</b> your approximate coordinates, for the weather.</li>
<li><b>Google:</b> if you sign in with Google. <b>Expo and Firebase Cloud Messaging:</b> to deliver notifications.</li>
<li><b>People in your shared gardens</b> see your name, the plants in that garden and what you do in it.</li>
</ul>

<h2>How long we keep it</h2>
<p>For as long as you have an account. Deleting a plant deletes its photos, notes and health checks. Deleting your account deletes everything (see below).</p>

<h2>Your rights</h2>
<p>You can see and change your data in the app, and delete it at any time. To access, correct, export or delete your data, or for any question, ${contactEn(email)}.</p>

<h2>Deleting your account</h2>
<p>In the app: <b>Profile → Delete my account</b>. More details in <a href="borrar-cuenta?lang=en">how to delete your account</a>.</p>

<h2>Children</h2>
<p>The app is not aimed at children under 13.</p>`,
  );
}

function invitePageEn(code: string): string {
  const safe = esc(code);
  const app = `hospitaldeplantas://unirse/${encodeURIComponent(code)}`;
  return page(
    'Garden invitation',
    `<h1>You’ve been invited to a garden 🌿</h1>
<p>To join, you need the <b>Hospital de Plantas</b> app installed on your phone.</p>
<div class="card" style="text-align:center">
<p><a href="${app}" style="display:inline-block;background:#4F6B3A;color:#FBF6EA;padding:14px 26px;border-radius:999px;text-decoration:none;font-weight:bold">Open the invitation in the app</a></p>
<p class="muted">If it doesn’t open, go to the app → <b>Profile → Join with a code</b> and type:</p>
<p style="font-size:2em;letter-spacing:4px;color:#34472A;margin:6px 0"><b>${safe}</b></p>
</div>
<p class="muted">The invitation works for one person and expires after 7 days.</p>
<script>setTimeout(function(){location.href=${JSON.stringify(app)}},400)</script>`,
  );
}

function deleteAccountPageEn(email: string | undefined): string {
  return page(
    'Delete your account',
    `<h1>Delete your Hospital de Plantas account</h1>
<div class="card">
<p><b>From the app</b> (quickest):</p>
<ol><li>Open Hospital de Plantas and sign in.</li><li>Go to the <b>Profile</b> tab.</li><li>Scroll to the bottom and tap <b>Delete my account</b>.</li><li>Confirm. It is deleted straight away.</li></ol>
</div>
<div class="card">
<p><b>Without the app:</b> ${contactEn(email)} from your account’s email address with the subject “Delete my account”. We delete it within 30 days and confirm by email.</p>
</div>
<h2>What is deleted</h2>
<ul>
<li>Your account: email, name, password, location, settings and open sessions.</li>
<li>Gardens where you are the only person, with all their plants, care history, notes, health checks and photos.</li>
<li>Your notes and their photos in shared gardens.</li>
<li>Any suggestions you have sent us.</li>
</ul>
<h2>What is kept</h2>
<ul>
<li>In gardens shared with other people, the waterings you logged stay <b>without your name</b>, so as not to break everyone else’s calendar. If you were the owner, the garden passes to the person who has been in it longest.</li>
</ul>
<p><a href="privacidad?lang=en">Privacy policy</a></p>`,
  );
}

/* ---------- En el idioma de la petición (?lang=en o el idioma del navegador) ---------- */

export function privacyPage(email: string | undefined, updated: string): string {
  return currentLang() === 'en' ? privacyPageEn(email, updated) : privacyPageEs(email, updated);
}

export function invitePage(code: string): string {
  return currentLang() === 'en' ? invitePageEn(code) : invitePageEs(code);
}

export function deleteAccountPage(email: string | undefined): string {
  return currentLang() === 'en' ? deleteAccountPageEn(email) : deleteAccountPageEs(email);
}
