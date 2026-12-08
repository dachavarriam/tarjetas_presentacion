// i18n liviano, sin dependencias.
//
// El diccionario está indexado por el TEXTO ORIGINAL EN INGLÉS:
//   t('Save Contact')                      -> 'Guardar contacto'
//   t('Delete {name}?', { name: 'Ana' })   -> '¿Eliminar Ana?'
// Si un texto no está en el diccionario se muestra tal cual (en inglés), así que
// una cadena nueva que llegue desde upstream nunca rompe nada: solo sale en inglés
// hasta que se agregue a es.js.
//
// Idioma: REACT_APP_LANG (build del frontend) o APP_LANG (servidor). Por defecto 'es'.
// Este archivo es CommonJS a propósito para que lo usen tanto React (CRA) como server.js.
const es = require('./es');
const en = require('./en');

const DICTIONARIES = { es, en };

const rawLang =
  (typeof process !== 'undefined' && process.env && (process.env.REACT_APP_LANG || process.env.APP_LANG)) || 'es';
const LANG = DICTIONARIES[String(rawLang).toLowerCase().slice(0, 2)] ? String(rawLang).toLowerCase().slice(0, 2) : 'es';
const dictionary = DICTIONARIES[LANG];

// Locale para fechas y números (es-HN por defecto; en-US si el idioma es inglés)
const LOCALE = LANG === 'es' ? 'es-HN' : 'en-US';

function t(text, params) {
  let out = Object.prototype.hasOwnProperty.call(dictionary, text) ? dictionary[text] : text;
  if (params) {
    out = out.replace(/\{(\w+)\}/g, (match, key) =>
      Object.prototype.hasOwnProperty.call(params, key) && params[key] !== undefined && params[key] !== null
        ? String(params[key])
        : match
    );
  }
  return out;
}

module.exports = { t, LANG, LOCALE };
