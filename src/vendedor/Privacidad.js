import React, { useState, useEffect } from 'react';

const { t } = require('../i18n');

// Aviso de privacidad público (/privacidad). El texto viene de docs/aviso-privacidad.md (sección 2,
// borrador de Lyra) sin las etiquetas "(A CONFIRMAR)". Los datos variables se configuran en el
// servidor con PRIVACY_CONTACT_EMAIL, PRIVACY_ADDRESS y PRIVACY_UPDATED (ver .env.example).
// Si cambias el texto, actualiza PRIVACY_VERSION en vendedor.js.
// El aviso está solo en español (documento legal; no pasa por t()).

const FALLBACK_CONTACT = 'el área de privacidad de TAS (a través de tas-seguridad.com)';
const FALLBACK_ADDRESS = 'Disponible a solicitud mediante el contacto de privacidad';
const FALLBACK_UPDATED = 'consulte la fecha de esta página';

const H = ({ children }) => (
  <h2 className="text-lg font-bold mt-8 mb-2 text-text-primary dark:text-text-primary-dark">{children}</h2>
);
const P = ({ children }) => (
  <p className="mb-3 leading-relaxed text-text-secondary dark:text-text-secondary-dark">{children}</p>
);
const UL = ({ items }) => (
  <ul className="list-disc pl-6 mb-3 space-y-1 leading-relaxed text-text-secondary dark:text-text-secondary-dark">
    {items.map((it, i) => <li key={i}>{it}</li>)}
  </ul>
);

export function PrivacyPage() {
  const [info, setInfo] = useState({});

  useEffect(() => {
    document.title = t('Privacy notice');
    fetch('/api/privacy-info').then(r => (r.ok ? r.json() : {})).then(setInfo).catch(() => {});
  }, []);

  const email = info.contactEmail || '';
  const contact = email
    ? <a className="underline text-action dark:text-action-dark" href={`mailto:${email}`}>{email}</a>
    : FALLBACK_CONTACT;
  const address = info.address || FALLBACK_ADDRESS;
  const updated = info.updated || FALLBACK_UPDATED;

  return (
    <div className="min-h-screen bg-card dark:bg-card-dark">
      <main className="max-w-2xl mx-auto px-5 py-10 text-base">
        <h1 className="text-2xl font-bold mb-1 text-text-primary dark:text-text-primary-dark">Aviso de privacidad</h1>
        <p className="text-sm mb-6 text-text-muted dark:text-text-muted-dark">Última actualización: {updated}</p>

        <H>1. Responsable</H>
        <P>TAS S. A. de C. V. (Tecnología, Acceso y Seguridad), en adelante "TAS", es la responsable del tratamiento de los datos que usted ingrese en el formulario "Déjame tus datos" de las tarjetas digitales de nuestros vendedores.</P>
        <P>Dirección: {address}</P>
        <P>Contacto para asuntos de privacidad: {contact}</P>
        <P>Sitio web: <a className="underline text-action dark:text-action-dark" href="https://tas-seguridad.com" target="_blank" rel="noopener noreferrer">tas-seguridad.com</a></P>

        <H>2. Datos que recopilamos</H>
        <UL items={[
          'Nombre (obligatorio).',
          'Empresa, teléfono y correo electrónico (opcionales).',
          'Lo que le interesa (texto libre que usted escriba).',
          'Datos de uso de la tarjeta: número de visitas y acciones sobre la tarjeta. No guardamos su dirección IP; solo se usa un código irreversible (hash) que cambia cada día, únicamente para no contar dos veces la misma visita.'
        ]} />
        <P>Le pedimos no incluir datos sensibles (salud, creencias, datos financieros, etc.) en el campo de texto libre.</P>

        <H>3. Para qué usamos sus datos</H>
        <P>Para que TAS, por medio del vendedor cuya tarjeta usted visitó, le contacte sobre los productos y servicios de seguridad electrónica que usted solicitó, y para dar seguimiento comercial a esa solicitud. No usamos sus datos para otros fines incompatibles con este, ni los vendemos, ni los compartimos con terceros para fines publicitarios.</P>

        <H>4. Base de la autorización</H>
        <P>Usted nos entrega sus datos de manera voluntaria y los trata TAS con su autorización, que usted otorga al marcar la casilla del formulario. Puede retirarla en cualquier momento (ver punto 7).</P>

        <H>5. Dónde se guardan y con quién se comparten</H>
        <UL items={[
          'Sus datos se guardan en la base de datos de la aplicación, alojada en servidores propios de TAS.',
          'Se registran también en el sistema de gestión de clientes (CRM) de TAS, como contacto asignado al vendedor correspondiente. Si el vendedor deja la empresa, su contacto permanece en TAS y se reasigna a otro responsable.',
          'Pueden tener acceso, estrictamente para operar el servicio, proveedores técnicos que prestan infraestructura o mantenimiento a TAS, obligados a la confidencialidad.',
          'No vendemos sus datos ni los entregamos a terceros para publicidad. Solo los divulgaremos si una autoridad competente lo exige conforme a la ley.'
        ]} />

        <H>6. Cuánto tiempo los conservamos</H>
        <P>Conservamos sus datos mientras exista una relación comercial con TAS o una gestión en curso. Si pasan 24 meses sin relación comercial ni contacto, los eliminaremos o anonimizaremos.</P>
        <P>Podemos conservar información mínima por más tiempo solo si una obligación legal o contable lo requiere.</P>

        <H>7. Sus derechos y cómo ejercerlos</H>
        <P>Usted puede solicitar en cualquier momento:</P>
        <UL items={[
          'Acceso: saber qué datos suyos tenemos.',
          'Corrección: actualizar datos inexactos o incompletos.',
          'Eliminación: que borremos sus datos cuando ya no sean necesarios o usted lo solicite.',
          'Retiro de la autorización y oposición: dejar de recibir contacto de TAS.'
        ]} />
        <P>Para ejercerlos, escriba a {contact} indicando su nombre y el teléfono o correo que dejó en el formulario, para poder ubicar su registro. Responderemos en un plazo de 15 días hábiles. Si lo solicita, eliminaremos sus datos de la base de la aplicación y del CRM.</P>

        <H>8. Seguridad</H>
        <P>Aplicamos medidas técnicas y organizativas razonables para proteger sus datos contra acceso no autorizado, pérdida o alteración. Ningún sistema es totalmente infalible, pero nos comprometemos a atender con diligencia cualquier incidente.</P>

        <H>9. Cambios a este aviso</H>
        <P>Podemos actualizar este aviso. La versión vigente siempre estará en esta página, con su fecha de actualización.</P>
      </main>
    </div>
  );
}
