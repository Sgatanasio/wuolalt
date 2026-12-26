<svelte:head>
	<title>Aviso de privacidad · Heylenn</title>
	<meta
		name="description"
		content="Qué datos guarda Heylenn, quién más los trata y cuándo se borran."
	/>
</svelte:head>

<main class="narrow prose">
	<h1>Aviso de privacidad</h1>

	<p>
		<!-- PENDIENTE (operador): nombre del responsable del tratamiento y dirección de contacto. -->
		<strong>Responsable:</strong> [PENDIENTE: nombre del responsable]. <strong>Contacto:</strong>
		[PENDIENTE: dirección de contacto].
	</p>

	<h2>Qué guardamos</h2>
	<p>Para ver y descargar documentos no hace falta cuenta, y no te pedimos ningún dato.</p>
	<p>Si abres una cuenta, guardamos:</p>
	<ul>
		<li>
			Tu dirección de correo <code>@uco.es</code>, que solo usamos para enviarte códigos y avisos.
		</li>
		<li>Tu nombre público, que se muestra junto a los documentos que publicas.</li>
		<li>
			Tu sesión, que dura 30 días en tu dispositivo. Los códigos de acceso caducan a los 10 minutos,
			de ellos solo guardamos una huella (hash) que no permite recuperarlos, y se borran en cuanto
			se usan.
		</li>
	</ul>
	<p>
		Cuando pides un código de acceso, guardamos durante una hora una huella (hash) de tu dirección
		de correo y otra de tu dirección IP, para limitar cuántos códigos se piden por hora. Pasada la
		hora se borran.
	</p>
	<p>
		De cada documento que publicas guardamos el PDF y los datos que escribes: título, descripción,
		asignatura, curso académico y tipo de documento. Antes de publicarlo quitamos del PDF los campos
		de autor y creador.
	</p>
	<p>
		Los registros técnicos del servidor nunca contienen títulos, descripciones ni direcciones de
		correo.
	</p>

	<h2>Quién más trata tus datos</h2>

	<h3>Cloudflare</h3>
	<p>
		Todas las visitas llegan a Heylenn a través de Cloudflare, que descifra cada petición. Por eso
		ve tu dirección IP y lo que envías y recibes, incluidos tu correo y los PDF que subes. No guarda
		copia de las páginas ni de los PDF: su caché está desactivada para todo el sitio. Lo que
		registre de cada petición sigue su propia política. Cloudflare no es una empresa de la UE; el
		tratamiento está cubierto por las cláusulas contractuales tipo de la UE. Cloudflare Turnstile
		protege también la petición de códigos de acceso.
	</p>

	<h3>Brevo</h3>
	<p>
		Brevo envía nuestros correos: los códigos de acceso y los avisos cuando un administrador corrige
		o retira uno de tus documentos. Le pedimos que no guarde el contenido de los mensajes y que
		conserve sus registros de envío (que incluyen tu dirección) el menor tiempo que permite. Cuando
		cierras tu cuenta, le pedimos que borre los registros de tu dirección; Brevo puede tardar hasta
		72 horas en terminar.
	</p>
	<p>
		Un aviso que no se puede entregar se descarta y se borra de Heylenn en un plazo máximo de 24
		horas.
	</p>

	<h3>Scaleway</h3>
	<p>
		Los PDF se guardan en un almacenamiento de Scaleway en la UE, sin versiones anteriores. Allí
		guardamos también copias de seguridad de la base de datos, una cada hora; cada copia se borra
		antes de cumplir 23 horas. Además, un pequeño registro con solo los identificadores de lo
		retirado y de las cuentas cerradas se conserva 25 horas, para que restaurar una copia nunca
		devuelva nada borrado.
	</p>

	<h2>Cuándo se borra</h2>
	<p>
		<strong>Si retiras un documento</strong>, sus datos se borran al momento y el PDF deja de
		servirse al momento. El PDF guardado se borra en unos minutos. Todo, copias de seguridad
		incluidas, se borra en un plazo máximo de 24 horas. La retirada es definitiva: el documento no
		se puede recuperar.
	</p>
	<p>
		<strong>Si cierras tu cuenta</strong>, tu cuenta y tu nombre público se borran al momento y tu
		nombre público queda libre. Tus documentos siguen publicados sin autor, y ya no podrás
		retirarlos: retira antes los que quieras. Todo lo que te relaciona con ellos se borra en un
		plazo máximo de 24 horas, copias de seguridad incluidas. Los registros de Brevo siguen su propio
		plazo de hasta 72 horas. Al cerrar la cuenta, tu correo se guarda aparte durante un máximo de 24
		horas, solo para pedir a Brevo que borre sus registros de tu dirección: lo borramos en cuanto
		Brevo atiende la petición, y si no la atiende la repetimos hasta que se cumplen las 24 horas y
		entonces lo borramos igualmente.
	</p>
</main>
